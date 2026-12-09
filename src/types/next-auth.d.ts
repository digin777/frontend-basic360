import type { DefaultSession, DefaultUser } from 'next-auth';
import type { DefaultJWT } from 'next-auth/jwt';

declare module 'next-auth' {
  interface User extends DefaultUser {
    id: string;
    email: string;
    username: string;
    firstName: string;
    lastName: string;
    phoneNumber?: string;
    isActive: boolean;
    isEmailVerified: boolean;
    isTwoFactorEnabled: boolean;
    tenantId?: string;
    isTenantOwner?: boolean;
    avatarUrl?: string | null;
    accessToken: string;
    roles: string[];
  }

  interface Session extends DefaultSession {
    accessToken: string;
    user: User;
    roles: string[];
  }
}

declare module 'next-auth/jwt' {
  interface JWT extends DefaultJWT {
    accessToken: string;
    roles: string[];
    id: string;
    email: string;
    username: string;
    firstName: string;
    lastName: string;
    phoneNumber?: string;
    isActive: boolean;
    isEmailVerified: boolean;
    isTwoFactorEnabled: boolean;
    tenantId?: string;
    isTenantOwner?: boolean;
    avatarUrl?: string | null;
  }
}
