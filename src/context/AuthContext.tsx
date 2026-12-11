'use client';

import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useSession, signIn, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import type { User } from '@/types';
import { apiClient } from '@/lib/api/index';
import * as authHelpers from '@/lib/auth';
import { liveFrom, peekSession, postSessionRefresh, refreshJitterMs, refreshLeadMs, type LiveAuth } from '@/lib/sessionRefresh';

const MAX_BACKOFF_MS = 60_000;

/** What the API returns after a password change: a whole new sign-in. */
export interface NewSessionTokens {
  token: string;
  expiresIn?: number;
  refreshToken?: string;
  refreshExpiresAt?: string;
}

export type RegisterData = {
  email: string;
  username: string;
  password: string;
  firstName: string;
  lastName: string;
};

interface AuthContextValue {
  user: User | null;
  roles: string[];
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string, twoFactorCode?: string) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  /** Swap in a new sign-in token (e.g. after a password change revoked the old one) without signing the person out. */
  replaceAccessToken: (tokens: string | NewSessionTokens) => Promise<void>;
  /** Show a new (or removed) profile picture right away, without signing in again. */
  setAvatarUrl: (url: string | null) => Promise<void>;
  hasRole: (roleArn: string) => boolean;
  hasAnyRole: (roleArns: string[]) => boolean;
  isSuperAdmin: boolean;
  isPlatformAdmin: boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const { data: session, status, update } = useSession();
  const router = useRouter();

  // Kept apart from the SessionProvider: its update() flips the whole app into "loading", which a background refresh must not do.
  const [live, setLive] = useState<LiveAuth | null>(null);
  useLayoutEffect(() => {
    setLive(session?.user ? liveFrom(session) : null);
  }, [session]);

  const isLoading = status === 'loading';
  const sessionEnded = live?.error === 'RefreshAccessTokenError';
  const isAuthenticated = status === 'authenticated' && !!session?.user && !sessionEnded;

  const user: User | null = session?.user
    ? {
        id: session.user.id,
        email: session.user.email,
        username: session.user.username,
        firstName: session.user.firstName,
        lastName: session.user.lastName,
        isActive: session.user.isActive,
        isEmailVerified: session.user.isEmailVerified,
        isTwoFactorEnabled: session.user.isTwoFactorEnabled,
        tenantId: session.user.tenantId,
        isTenantOwner: session.user.isTenantOwner,
        avatarUrl: session.user.avatarUrl ?? null,
        createdAt: '',
        updatedAt: '',
      }
    : null;

  const roles = session?.roles ?? [];
  const isSuperAdmin = authHelpers.isSuperAdmin(roles);
  const isPlatformAdmin = authHelpers.isPlatformAdmin(roles);

  // A layout effect, not a passive one: child components fetch in their own effects as soon as the user is signed in,
  // and those run before this provider's passive effects, so the very first requests would go out without a token.
  useLayoutEffect(() => {
    if (session?.accessToken) {
      apiClient.setAuthToken(session.accessToken);
    } else {
      apiClient.removeAuthToken();
    }
  }, [session?.accessToken]);

  const login = useCallback(
    async (email: string, password: string, twoFactorCode?: string) => {
      const result = await signIn('credentials', {
        email,
        password,
        twoFactorCode: twoFactorCode || '',
        redirect: false,
      });

      if (result?.error) {
        throw new Error(result.error);
      }

      router.push('/dashboard');
    },
    [router]
  );

  const register = useCallback(
    async (data: RegisterData) => {
      const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4200';

      const response = await fetch(`${API_BASE_URL}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(errorData?.message || 'Registration failed');
      }

      const result = await signIn('credentials', {
        email: data.email,
        password: data.password,
        redirect: false,
      });

      if (result?.error) {
        throw new Error(result.error);
      }

      router.push('/dashboard');
    },
    [router]
  );

  // ------------------------------------------------------------------------------------------------ token refresh
  const loggingOut = useRef(false);
  const inflight = useRef<Promise<string | null> | null>(null);
  const failures = useRef(0);
  const liveRef = useRef<LiveAuth | null>(null);
  liveRef.current = live;
  const [retryTick, setRetryTick] = useState(0);

  const adopt = useCallback((next: LiveAuth) => {
    liveRef.current = next;
    setLive(next);
    if (next.accessToken && !next.error) apiClient.setAuthToken(next.accessToken);
  }, []);

  /**
   * Gets a working access token: resolves to it, or null when that is not possible right now (offline, server down) or
   * ever again (the session ended, which signs the person out). One at a time per tab, and one at a time across tabs
   * (Web Locks), so a rotation is never raced; the second caller finds the first one's result already in the shared cookie.
   */
  const refreshNow = useCallback(
    (rejectedToken?: string): Promise<string | null> => {
      if (loggingOut.current) return Promise.resolve(null);
      if (inflight.current) return inflight.current;

      const exec = async (): Promise<string | null> => {
        const before = rejectedToken ?? liveRef.current?.accessToken;
        const peek = await peekSession();
        if (peek?.error) {
          adopt(liveFrom(peek));
          return null;
        }
        if (peek && peek.refreshable) {
          const fresh = liveFrom(peek);
          if (peek.accessToken !== before && fresh.expiresAtLocal - Date.now() > refreshLeadMs(fresh.lifetimeMs) + 2_000) {
            adopt(fresh); // someone else already refreshed
            return fresh.accessToken;
          }
        }

        const result = await postSessionRefresh(rejectedToken !== undefined);
        if (loggingOut.current || result === null) return null; // unreachable: nothing changed, the caller retries
        if (result === 'signed-out') {
          adopt({ accessToken: '', expiresAtLocal: 0, refreshable: false, error: 'RefreshAccessTokenError' });
          return null;
        }
        const next = liveFrom(result);
        adopt(next);
        if (next.error || next.accessToken === before) return null; // refused for good / the server could not refresh this time
        return next.accessToken;
      };

      const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
      const run = (): Promise<string | null> => (locks ? (locks.request('basic360-session-refresh', exec) as unknown as Promise<string | null>) : exec());
      const p = Promise.resolve()
        .then(run)
        .catch(() => null)
        .finally(() => {
          inflight.current = null;
        });
      inflight.current = p;
      return p;
    },
    [adopt],
  );

  // A new token (ours or another tab's) clears the failure streak.
  useEffect(() => {
    failures.current = 0;
  }, [live?.accessToken]);

  // Refresh a little before the access token expires; back off (3s, 6s ... 60s) while the API cannot be reached.
  useEffect(() => {
    if (!live || !live.refreshable || live.error) return;
    const delay =
      failures.current > 0
        ? Math.min(MAX_BACKOFF_MS, 3_000 * 2 ** (failures.current - 1))
        : Math.max(0, live.expiresAtLocal - Date.now() - refreshLeadMs(live.lifetimeMs) - Math.random() * refreshJitterMs(live.lifetimeMs));
    const id = window.setTimeout(async () => {
      if (await refreshNow()) failures.current = 0;
      else {
        failures.current += 1;
        setRetryTick((n) => n + 1);
      }
    }, delay);
    return () => window.clearTimeout(id);
  }, [live, retryTick, refreshNow]);

  // Timers pause while a laptop sleeps or a tab is in the background, and nothing can refresh while offline: check again on return.
  useEffect(() => {
    const check = () => {
      const l = liveRef.current;
      if (!l || !l.refreshable || l.error || document.visibilityState === 'hidden') return;
      if (l.expiresAtLocal - Date.now() > refreshLeadMs(l.lifetimeMs)) return;
      failures.current = 0;
      void refreshNow().then((t) => {
        if (!t) {
          failures.current += 1;
          setRetryTick((n) => n + 1);
        }
      });
    };
    window.addEventListener('online', check);
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.removeEventListener('online', check);
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [refreshNow]);

  // A request answered 401 (the token expired between two timer ticks, or the server revoked it): refresh once and repeat it.
  useLayoutEffect(() => {
    if (!live?.refreshable) {
      apiClient.setUnauthorizedHandler(null);
      return;
    }
    apiClient.setUnauthorizedHandler(async (rejected) => {
      const current = apiClient.getAuthToken();
      if (current && current !== rejected) return current; // already replaced since that request went out
      return refreshNow(rejected);
    });
    return () => apiClient.setUnauthorizedHandler(null);
  }, [live?.refreshable, refreshNow]);

  // The server says this sign-in is over (revoked, expired, account deactivated): sign out here too and explain on the login page.
  useEffect(() => {
    if (!sessionEnded || loggingOut.current) return;
    loggingOut.current = true;
    apiClient.removeAuthToken();
    void signOut({ redirect: false }).finally(() => router.replace('/login?reason=session-expired'));
  }, [sessionEnded, router]);

  // Signing in again (without a page reload) re-enables refreshing.
  useEffect(() => {
    if (isAuthenticated) loggingOut.current = false;
  }, [isAuthenticated]);

  const logout = useCallback(async () => {
    loggingOut.current = true; // no refresh may start (or be applied) once the person has chosen to leave
    try {
      const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4200';
      await fetch(`${API_BASE_URL}/api/v1/auth/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...((liveRef.current?.accessToken ?? session?.accessToken)
            ? { Authorization: `Bearer ${liveRef.current?.accessToken ?? session?.accessToken}` }
            : {}),
        },
      }).catch(() => {});
    } finally {
      apiClient.removeAuthToken();
      await signOut({ redirect: false });
      router.push('/login');
    }
  }, [router, session?.accessToken]);

  const refreshUser = useCallback(async () => {
    if (!isAuthenticated) return;
    await update();
  }, [isAuthenticated, update]);

  const replaceAccessToken = useCallback(
    async (tokens: string | NewSessionTokens) => {
      const t = typeof tokens === 'string' ? { token: tokens } : tokens;
      apiClient.setAuthToken(t.token);
      // A refresh-capable sign-in hands over the whole new session (its refresh token goes straight into the encrypted cookie).
      await update({ accessToken: t.token, expiresIn: t.expiresIn, refreshToken: t.refreshToken, refreshExpiresAt: t.refreshExpiresAt });
    },
    [update],
  );

  const setAvatarUrl = useCallback(
    async (url: string | null) => {
      await update({ avatarUrl: url });
    },
    [update],
  );

  const hasRole = useCallback(
    (roleArn: string) => authHelpers.hasRole(roles, roleArn),
    [roles]
  );

  const hasAnyRole = useCallback(
    (roleArns: string[]) => authHelpers.hasAnyRole(roles, roleArns),
    [roles]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        roles,
        isLoading,
        isAuthenticated,
        login,
        register,
        logout,
        refreshUser,
        replaceAccessToken,
        setAvatarUrl,
        hasRole,
        hasAnyRole,
        isSuperAdmin,
        isPlatformAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
