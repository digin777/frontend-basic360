/**
 * Role API Service
 * Handles role management API calls
 * 
 * Backend Routes: /api/v1/roles
 */

import { apiClient } from './index';
import type { ApiResponse } from '@/types';

// Types based on backend schema
export interface Role {
  id: string;
  name: string;
  displayName: string;
  description?: string;
  arn: string;
  tenantId?: string;
  isSystem: boolean;
  isActive: boolean;
  isGlobal?: boolean;
  isPlatformRole?: boolean;
  parentRoleId?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface Permission {
  id: string;
  name: string;
  displayName: string;
  description?: string;
  resource: string;
  action: string;
  arn: string;
  tenantId?: string;
  isSystem: boolean;
  isGlobal?: boolean;
  conditions?: Record<string, unknown>;
  attributes?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface CreateRoleData {
  name: string;
  displayName: string;
  description?: string;
  arn: string;
  tenantId?: string;
  isGlobal?: boolean;
  parentRoleId?: string;
  metadata?: Record<string, unknown>;
}

export interface UpdateRoleData {
  displayName?: string;
  description?: string;
  isActive?: boolean;
  parentRoleId?: string;
  metadata?: Record<string, unknown>;
}

export interface AssignRoleData {
  userId: string;
  roleArn: string;
}

export interface BulkAssignRoleData {
  userId: string;
  roleArns: string[];
}

export interface CloneRoleData {
  name: string;
  arn: string;
}

export interface RoleQueryParams {
  page?: number;
  limit?: number;
  search?: string;
}

export interface RolesListResponse {
  roles: Role[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export interface RoleStatsResponse {
  stats: {
    total: number;
    active: number;
    inactive: number;
    system: number;
    custom: number;
  };
}

export interface RoleHierarchy {
  role: Role;
  children: RoleHierarchy[];
}

export interface BulkOperationResult {
  successful: { roleArn: string; status: string }[];
  failed: { roleArn: string; error: string }[];
}

/**
 * Role API Service
 */
export const roleApi = {
  /**
   * Get all roles
   * GET /api/v1/roles
   * Requires authentication
   */
  getAll: async (params?: RoleQueryParams): Promise<ApiResponse<RolesListResponse>> => {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.set('page', params.page.toString());
    if (params?.limit) queryParams.set('limit', params.limit.toString());
    if (params?.search) queryParams.set('search', params.search);
    
    const queryString = queryParams.toString();
    const endpoint = queryString ? `/api/v1/roles?${queryString}` : '/api/v1/roles';
    
    return apiClient.get<RolesListResponse>(endpoint);
  },

  /**
   * Get role by ID
   * GET /api/v1/roles/:roleId
   * Requires authentication
   */
  getById: async (roleId: string): Promise<ApiResponse<{ role: Role; permissions: Permission[]; hierarchy: RoleHierarchy; assignedUsers: any[] }>> => {
    return apiClient.get<{ role: Role; permissions: Permission[]; hierarchy: RoleHierarchy; assignedUsers: any[] }>(`/api/v1/roles/${roleId}`);
  },

  /**
   * Create new role
   * POST /api/v1/roles
   * Requires authentication
   */
  create: async (data: CreateRoleData): Promise<ApiResponse<{ role: Role }>> => {
    return apiClient.post<{ role: Role }>('/api/v1/roles', data);
  },

  /**
   * Update role
   * PUT /api/v1/roles/:roleId
   * Requires authentication
   */
  update: async (roleId: string, data: UpdateRoleData): Promise<ApiResponse<{ role: Role }>> => {
    return apiClient.put<{ role: Role }>(`/api/v1/roles/${roleId}`, data);
  },

  /**
   * Delete role (soft delete)
   * DELETE /api/v1/roles/:roleId
   * Requires authentication
   */
  delete: async (roleId: string): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/api/v1/roles/${roleId}`);
  },

  /**
   * Hard delete role (SuperAdmin only)
   * DELETE /api/v1/roles/:roleId/hard
   * Requires authentication
   */
  hardDelete: async (roleId: string): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/api/v1/roles/${roleId}/hard`);
  },

  /**
   * Assign role to user
   * POST /api/v1/roles/assign
   * Requires authentication
   */
  assignToUser: async (data: AssignRoleData): Promise<ApiResponse<void>> => {
    return apiClient.post<void>('/api/v1/roles/assign', data);
  },

  /**
   * Remove role from user
   * POST /api/v1/roles/remove
   * Requires authentication
   */
  removeFromUser: async (data: AssignRoleData): Promise<ApiResponse<void>> => {
    return apiClient.post<void>('/api/v1/roles/remove', data);
  },

  /**
   * Get role permissions
   * GET /api/v1/roles/:roleId/permissions
   * Requires authentication
   */
  getPermissions: async (roleId: string): Promise<ApiResponse<{ permissions: Permission[] }>> => {
    return apiClient.get<{ permissions: Permission[] }>(`/api/v1/roles/${roleId}/permissions`);
  },

  /**
   * Assign permission to role
   * POST /api/v1/roles/:roleId/permissions
   * Requires authentication
   */
  assignPermission: async (roleId: string, permissionId: string): Promise<ApiResponse<void>> => {
    return apiClient.post<void>(`/api/v1/roles/${roleId}/permissions`, { permissionId });
  },

  /**
   * Remove permission from role
   * DELETE /api/v1/roles/:roleId/permissions/:permissionId
   * Requires authentication
   */
  removePermission: async (roleId: string, permissionId: string): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/api/v1/roles/${roleId}/permissions/${permissionId}`);
  },

  /**
   * Get role hierarchy
   * GET /api/v1/roles/:roleId/hierarchy
   * Requires authentication
   */
  getHierarchy: async (roleId: string): Promise<ApiResponse<{ hierarchy: RoleHierarchy }>> => {
    return apiClient.get<{ hierarchy: RoleHierarchy }>(`/api/v1/roles/${roleId}/hierarchy`);
  },

  /**
   * Get users assigned to role
   * GET /api/v1/roles/:roleId/users
   * Requires authentication
   */
  getUsers: async (roleId: string): Promise<ApiResponse<{ users: any[] }>> => {
    return apiClient.get<{ users: any[] }>(`/api/v1/roles/${roleId}/users`);
  },

  /**
   * Clone role
   * POST /api/v1/roles/:roleId/clone
   * Requires authentication
   */
  clone: async (roleId: string, data: CloneRoleData): Promise<ApiResponse<{ role: Role }>> => {
    return apiClient.post<{ role: Role }>(`/api/v1/roles/${roleId}/clone`, data);
  },

  /**
   * Get role by ARN
   * GET /api/v1/roles/arn/:arn
   * Requires authentication
   */
  getByArn: async (arn: string): Promise<ApiResponse<{ role: Role }>> => {
    return apiClient.get<{ role: Role }>(`/api/v1/roles/arn/${encodeURIComponent(arn)}`);
  },

  /**
   * Bulk assign roles to user
   * POST /api/v1/roles/bulk/assign
   * Requires authentication
   */
  bulkAssign: async (data: BulkAssignRoleData): Promise<ApiResponse<BulkOperationResult>> => {
    return apiClient.post<BulkOperationResult>('/api/v1/roles/bulk/assign', data);
  },

  /**
   * Bulk remove roles from user
   * POST /api/v1/roles/bulk/remove
   * Requires authentication
   */
  bulkRemove: async (data: BulkAssignRoleData): Promise<ApiResponse<BulkOperationResult>> => {
    return apiClient.post<BulkOperationResult>('/api/v1/roles/bulk/remove', data);
  },

  /**
   * Get role statistics
   * GET /api/v1/roles/stats/overview
   * Requires authentication
   */
  getStats: async (): Promise<ApiResponse<RoleStatsResponse>> => {
    return apiClient.get<RoleStatsResponse>('/api/v1/roles/stats/overview');
  },
};




