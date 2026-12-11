import { apiClient, isApiError, getErrorMessage } from './api/index';
import type {
  User,
  UserProfileDetails,
  UpdateProfileData,
  ChangePasswordData,
  ApiResponse,
  Role,
} from '@/types';

export const getProfile = async (): Promise<UserProfileDetails> => {
  const response = await apiClient.get<{ user: UserProfileDetails }>('/api/v1/auth/profile');
  return response.data!.user;
};

export const updateProfile = async (data: UpdateProfileData): Promise<User> => {
  const response = await apiClient.put<{ user: User }>('/api/v1/auth/profile', data);
  return response.data!.user;
};

/** Returns the fresh sign-in token (changing the password revokes every older token, including this session's). */
/** The new sign-in the API hands back after a password change (it ends every other session). */
export interface ChangedPasswordSession {
  token: string;
  expiresIn?: number;
  refreshToken?: string;
  refreshExpiresAt?: string;
}

export const changePassword = async (data: ChangePasswordData): Promise<ChangedPasswordSession | undefined> => {
  const response = await apiClient.post<Partial<ChangedPasswordSession>>('/api/v1/auth/change-password', data);
  return response.data?.token ? (response.data as ChangedPasswordSession) : undefined;
};

export const getUserRoles = async (): Promise<Role[]> => {
  const response = await apiClient.get<{ roles: Role[] }>('/api/v1/auth/roles');
  return response.data!.roles;
};

export const hasRole = (roles: string[], roleArn: string): boolean => {
  return roles.includes(roleArn);
};

export const hasAnyRole = (roles: string[], requiredRoles: string[]): boolean => {
  return requiredRoles.some(role => roles.includes(role));
};

export const hasAllRoles = (roles: string[], requiredRoles: string[]): boolean => {
  return requiredRoles.every(role => roles.includes(role));
};

export const isSuperAdmin = (roles: string[]): boolean => {
  return roles.includes('arn:basic360:iam::system:role/SuperAdmin');
};

export const isPlatformAdmin = (roles: string[]): boolean => {
  return roles.some(role =>
    role.includes('role/PlatformAdmin') ||
    role.includes('role/SuperAdmin')
  );
};

export const isTenantAdmin = (roles: string[], tenantId?: string): boolean => {
  if (!tenantId) return false;
  return roles.includes(`arn:basic360:iam::${tenantId}:role/Admin`);
};

export { isApiError, getErrorMessage };
