import type { DefaultSession, DefaultUser } from 'next-auth';
import type { DefaultJWT } from 'next-auth/jwt';

declare module 'next-auth' {
  interface User extends DefaultUser {
    id: string;
    email: string;
    username: string;
    firstName: string;
    lastName: string;
    isActive: boolean;
    isEmailVerified: boolean;
    isTwoFactorEnabled: boolean;
    tenantId?: string;
    isTenantOwner?: boolean;
    avatarUrl?: string | null;
    accessToken: string;
    roles: string[];
    /** Refresh-capable sign-ins only. Lives in the encrypted cookie; never copied into the browser-visible session. */
    refreshToken?: string;
    /** Seconds the access token lives, as reported by the API at sign-in. */
    expiresIn?: number;
    refreshExpiresAt?: string;
    tenantSlug?: string;
  }

  interface Session extends DefaultSession {
    accessToken: string;
    user: User;
    roles: string[];
    /** How long the access token has left, measured by the server when it built this session (so browser clock skew is irrelevant). */
    accessTokenExpiresInMs?: number;
    /** Total lifetime of an access token for this sign-in; the browser refreshes a fraction of it before expiry. */
    accessTokenLifetimeMs?: number;
    /** Whether this sign-in can refresh itself. */
    refreshable?: boolean;
    /** Set when refreshing was refused for good (session revoked or expired): the person must sign in again. */
    error?: 'RefreshAccessTokenError';
  }
}

declare module 'next-auth/jwt' {
  interface JWT extends DefaultJWT {
    accessToken: string;
    refreshToken?: string;
    /** Epoch ms (server clock) when the access token expires. */
    accessTokenExpires?: number;
    accessTokenLifetimeMs?: number;
    refreshTokenExpires?: number;
    tenantSlug?: string;
    error?: 'RefreshAccessTokenError';
    roles: string[];
    id: string;
    email: string;
    username: string;
    firstName: string;
    lastName: string;
    isActive: boolean;
    isEmailVerified: boolean;
    isTwoFactorEnabled: boolean;
    tenantId?: string;
    isTenantOwner?: boolean;
    avatarUrl?: string | null;
  }
}
