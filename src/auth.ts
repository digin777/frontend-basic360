import NextAuth, { CredentialsSignin } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { authConfig } from './auth.config';
import { revokeRefreshToken } from '@/lib/authRefresh';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4200';

class TwoFactorRequired extends CredentialsSignin {
  code = 'two_factor_required';
}

class InvalidCredentials extends CredentialsSignin {
  code = 'invalid_credentials';
  constructor(message?: string) {
    super(message);
    if (message) this.message = message;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  events: {
    // Signing out (or the session ending) also ends it on the API, so the refresh token cannot be used again.
    async signOut(message) {
      await revokeRefreshToken('token' in message ? message.token : null);
    },
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
        twoFactorCode: { label: '2FA Code', type: 'text' },
        tenantSlug: { label: 'Tenant', type: 'text' },
      },
      async authorize(credentials) {
        const { email, password, twoFactorCode, tenantSlug } = credentials as {
          email: string;
          password: string;
          twoFactorCode?: string;
          tenantSlug?: string;
        };
        if (!email || !password) return null;

        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (tenantSlug) {
          headers['X-Tenant-Slug'] = tenantSlug;
        }

        // `refresh`: ask for a short-lived access token plus a refresh token, which stays in the encrypted session cookie.
        const loginBody: Record<string, string | boolean> = { email, password, refresh: true };
        if (twoFactorCode && twoFactorCode.trim().length === 6) {
          loginBody.twoFactorCode = twoFactorCode.trim();
        }

        const loginResponse = await fetch(`${API_BASE_URL}/api/v1/auth/login`, {
          method: 'POST',
          headers,
          body: JSON.stringify(loginBody),
        });
        if (!loginResponse.ok) {
          const errorData = await loginResponse.json().catch(() => null);
          const message = errorData?.message || 'Invalid credentials';

          if (
            message.toLowerCase().includes('2fa') ||
            message.toLowerCase().includes('two-factor')
          ) {
            throw new TwoFactorRequired();
          }

          throw new InvalidCredentials(message);
        }

        const loginData = await loginResponse.json();
        const user = loginData.data?.user || loginData.user;
        const token = loginData.data?.token || loginData.token;
        const expiresIn: number | undefined = loginData.data?.expiresIn;
        const refreshToken: string | undefined = loginData.data?.refreshToken;
        const refreshExpiresAt: string | undefined = loginData.data?.refreshExpiresAt;

        if (!user || !token) return null;

        let roles: string[] = [];
        try {
          const rolesHeaders: Record<string, string> = {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          };
          if (tenantSlug) {
            rolesHeaders['X-Tenant-Slug'] = tenantSlug;
          }

          const rolesResponse = await fetch(`${API_BASE_URL}/api/v1/auth/roles`, {
            method: 'GET',
            headers: rolesHeaders,
          });

          if (rolesResponse.ok) {
            const rolesData = await rolesResponse.json();
            const rawRoles = rolesData.data?.roles || rolesData.roles || [];
            roles = rawRoles.map((r: { arn: string } | string) =>
              typeof r === 'string' ? r : r.arn
            );
          }
        } catch {
          // Roles fetch failed — continue with empty roles
        }

        return {
          id: user.id,
          email: user.email,
          username: user.username,
          firstName: user.firstName,
          lastName: user.lastName,
          isActive: user.isActive,
          isEmailVerified: user.isEmailVerified,
          isTwoFactorEnabled: user.isTwoFactorEnabled,
          tenantId: user.tenantId,
          isTenantOwner: user.isTenantOwner,
          avatarUrl: user.avatarUrl ?? null,
          accessToken: token,
          expiresIn,
          refreshToken,
          refreshExpiresAt,
          tenantSlug: tenantSlug || undefined,
          roles,
        };
      },
    }),
  ],
});
