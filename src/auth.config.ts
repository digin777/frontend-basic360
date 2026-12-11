import type { NextAuthConfig } from 'next-auth';
import { refreshAccessToken } from '@/lib/authRefresh';

/** The server refuses a refresh when the access token still has more than this left (unless the browser says it was rejected). */
const REFRESH_WINDOW_MS = 120_000;
/** The cookie must outlive the API's absolute session limit (30d by default); the API is the authority on when a session really ends. */
const COOKIE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

export const authConfig = {
  trustHost: true,
  pages: {
    signIn: '/login',
  },
  session: {
    strategy: 'jwt',
    maxAge: COOKIE_MAX_AGE_SECONDS,
  },
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const isOnDashboard = nextUrl.pathname.startsWith('/t/');

      if (isOnDashboard && !isLoggedIn) {
        return false;
      }

      return true;
    },

    async jwt({ token, user, trigger, session }) {
      // After the person changes their password the server hands back a fresh token (all older ones stop working).
      if (trigger === 'update' && session) {
        const patch = session as {
          accessToken?: unknown; avatarUrl?: unknown; refresh?: unknown; force?: unknown;
          expiresIn?: unknown; refreshToken?: unknown; refreshExpiresAt?: unknown;
        };
        if (typeof patch.accessToken === 'string') {
          // A whole new sign-in handed back by the API (after a password change): replace everything about the session.
          token.accessToken = patch.accessToken;
          token.accessTokenExpires = typeof patch.expiresIn === 'number' ? Date.now() + patch.expiresIn * 1000 : undefined;
          token.accessTokenLifetimeMs = typeof patch.expiresIn === 'number' ? patch.expiresIn * 1000 : undefined;
          token.refreshToken = typeof patch.refreshToken === 'string' ? patch.refreshToken : undefined;
          token.refreshTokenExpires = typeof patch.refreshExpiresAt === 'string' ? Date.parse(patch.refreshExpiresAt) : undefined;
          token.error = undefined;
        }
        // The browser asks for a refresh (its timer fired, it came back online, or the API rejected the access token).
        // Only here, never on a plain read: a server component cannot save the rotated cookie, which would strand the session.
        if (patch.refresh === true && token.refreshToken && !token.error) {
          const remaining = (token.accessTokenExpires ?? 0) - Date.now();
          if (patch.force === true || remaining <= REFRESH_WINDOW_MS) token = await refreshAccessToken(token);
        }
        // The profile picture changed (set, replaced or removed): reflect it everywhere without signing in again.
        if (typeof patch.avatarUrl === 'string' || patch.avatarUrl === null) token.avatarUrl = patch.avatarUrl;
      }
      if (user) {
        token.accessToken = user.accessToken;
        token.accessTokenExpires = typeof user.expiresIn === 'number' ? Date.now() + user.expiresIn * 1000 : undefined;
        token.accessTokenLifetimeMs = typeof user.expiresIn === 'number' ? user.expiresIn * 1000 : undefined;
        token.refreshToken = user.refreshToken;
        token.refreshTokenExpires = user.refreshExpiresAt ? Date.parse(user.refreshExpiresAt) : undefined;
        token.tenantSlug = user.tenantSlug;
        token.error = undefined;
        token.roles = user.roles;
        token.id = user.id;
        token.email = user.email!;
        token.username = user.username;
        token.firstName = user.firstName;
        token.lastName = user.lastName;
        token.isActive = user.isActive;
        token.isEmailVerified = user.isEmailVerified;
        token.isTwoFactorEnabled = user.isTwoFactorEnabled;
        token.tenantId = user.tenantId;
        token.isTenantOwner = user.isTenantOwner;
        token.avatarUrl = user.avatarUrl ?? null;
      }
      return token;
    },

    async session({ session, token }) {
      session.accessToken = token.accessToken;
      session.roles = token.roles;
      // Measured here, on the server, so the browser needs no trustworthy clock. The refresh token is deliberately NOT exposed.
      session.accessTokenExpiresInMs = token.accessTokenExpires ? Math.max(0, token.accessTokenExpires - Date.now()) : undefined;
      session.accessTokenLifetimeMs = token.accessTokenLifetimeMs;
      session.refreshable = !!token.refreshToken && !token.error;
      session.error = token.error;
      session.user = {
        ...session.user,
        id: token.id,
        email: token.email,
        username: token.username,
        firstName: token.firstName,
        lastName: token.lastName,
        isActive: token.isActive,
        isEmailVerified: token.isEmailVerified,
        isTwoFactorEnabled: token.isTwoFactorEnabled,
        tenantId: token.tenantId,
        isTenantOwner: token.isTenantOwner,
        avatarUrl: token.avatarUrl ?? null,
        accessToken: token.accessToken,
        roles: token.roles,
      };
      return session;
    },
  },
  providers: [],
} satisfies NextAuthConfig;
