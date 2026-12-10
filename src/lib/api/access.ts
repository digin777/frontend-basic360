import { apiClient } from './index';
import { buildQuery, type PaginationMeta } from './pagination';
import type { ApiResponse } from '@/types';

export interface PermissionDef {
  key: string;
  label: string;
  description: string;
  implies: string[];
}
export interface PermissionModule {
  module: string;
  permissions: PermissionDef[];
}

export interface AccessRole {
  id: string;
  name: string;
  arn: string;
  description: string | null;
  isSystem: boolean;
  editable: boolean;
  customized: boolean;
  permissions: string[];
  userCount: number;
  createdAt: string;
}

export interface AccessUser {
  id: string;
  email: string;
  username: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  isEmailVerified: boolean;
  isTenantOwner: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  roles: Array<{ id: string; name: string; arn: string; isSystem: boolean }>;
}

export interface MyAccess {
  isOwner: boolean;
  all: boolean;
  permissions: string[];
}

export interface UserList {
  data: AccessUser[];
  pagination: PaginationMeta;
}

const base = '/api/v1/access';

export const accessApi = {
  me: (): Promise<ApiResponse<MyAccess>> => apiClient.get(`${base}/me`),
  catalog: (): Promise<ApiResponse<{ modules: PermissionModule[] }>> => apiClient.get(`${base}/permissions`),

  listRoles: (): Promise<ApiResponse<{ roles: AccessRole[] }>> => apiClient.get(`${base}/roles`),
  createRole: (body: { name: string; description?: string; permissions: string[] }): Promise<ApiResponse<{ role: AccessRole }>> =>
    apiClient.post(`${base}/roles`, body),
  updateRole: (id: string, body: { name?: string; description?: string | null; permissions?: string[] }): Promise<ApiResponse<{ role: AccessRole }>> =>
    apiClient.put(`${base}/roles/${id}`, body),
  cloneRole: (id: string, name: string): Promise<ApiResponse<{ role: AccessRole }>> => apiClient.post(`${base}/roles/${id}/clone`, { name }),
  resetRole: (id: string): Promise<ApiResponse<{ role: AccessRole }>> => apiClient.post(`${base}/roles/${id}/reset`, {}),
  deleteRole: (id: string): Promise<ApiResponse<unknown>> => apiClient.delete(`${base}/roles/${id}`),

  listUsers: (params?: { page?: number; limit?: number; search?: string; status?: string }): Promise<ApiResponse<UserList>> =>
    apiClient.get(`${base}/users${buildQuery({ ...params })}`),
  /** With `sendInvite` the person is emailed instructions to choose their own password and no `password` is needed. */
  createUser: (body: { email: string; firstName: string; lastName?: string; password?: string; sendInvite?: boolean; roleIds: string[] }): Promise<ApiResponse<{ user: AccessUser; invitation?: { requested: boolean; sent: boolean } }>> =>
    apiClient.post(`${base}/users`, body),
  updateUser: (id: string, body: { firstName?: string; lastName?: string; isActive?: boolean }): Promise<ApiResponse<{ user: AccessUser }>> =>
    apiClient.put(`${base}/users/${id}`, body),
  setUserRoles: (id: string, roleIds: string[]): Promise<ApiResponse<{ user: AccessUser }>> =>
    apiClient.put(`${base}/users/${id}/roles`, { roleIds }),
  resetPassword: (id: string, password: string): Promise<ApiResponse<unknown>> =>
    apiClient.post(`${base}/users/${id}/reset-password`, { password }),
};
