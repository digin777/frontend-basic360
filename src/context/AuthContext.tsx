'use client';

import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useLayoutEffect,
  type ReactNode,
} from 'react';
import { useSession, signIn, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import type { User } from '@/types';
import { apiClient } from '@/lib/api/index';
import * as authHelpers from '@/lib/auth';

export type RegisterData = {
  email: string;
  username: string;
  password: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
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
  replaceAccessToken: (token: string) => Promise<void>;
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

  const isLoading = status === 'loading';
  const isAuthenticated = status === 'authenticated' && !!session?.user;

  const user: User | null = session?.user
    ? {
        id: session.user.id,
        email: session.user.email,
        username: session.user.username,
        firstName: session.user.firstName,
        lastName: session.user.lastName,
        phoneNumber: session.user.phoneNumber,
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

  const logout = useCallback(async () => {
    try {
      const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4200';
      await fetch(`${API_BASE_URL}/api/v1/auth/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.accessToken
            ? { Authorization: `Bearer ${session.accessToken}` }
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
    async (token: string) => {
      apiClient.setAuthToken(token);
      await update({ accessToken: token });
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
