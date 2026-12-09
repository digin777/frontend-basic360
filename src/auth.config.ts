import type { NextAuthConfig } from 'next-auth';

export const authConfig = {
  trustHost: true,
  pages: {
    signIn: '/login',
  },
  session: {
    strategy: 'jwt',
    maxAge: 24 * 60 * 60, // 24 hours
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
        const patch = session as { accessToken?: unknown; avatarUrl?: unknown };
        if (typeof patch.accessToken === 'string') token.accessToken = patch.accessToken;
        // The profile picture changed (set, replaced or removed): reflect it everywhere without signing in again.
        if (typeof patch.avatarUrl === 'string' || patch.avatarUrl === null) token.avatarUrl = patch.avatarUrl;
      }
      if (user) {
        token.accessToken = user.accessToken;
        token.roles = user.roles;
        token.id = user.id;
        token.email = user.email!;
        token.username = user.username;
        token.firstName = user.firstName;
        token.lastName = user.lastName;
        token.phoneNumber = user.phoneNumber;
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
      session.user = {
        ...session.user,
        id: token.id,
        email: token.email,
        username: token.username,
        firstName: token.firstName,
        lastName: token.lastName,
        phoneNumber: token.phoneNumber,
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
