/**
 * User API Service
 * Handles user management API calls
 * 
 * Backend Routes: /api/v1/users
 */

import { apiClient } from './index';
import type { ApiResponse } from '@/types';

// Types based on backend schema
export interface User {
  id: string;
  email: string;
  username?: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  tenantId?: string;
  isTenantOwner?: boolean;
  lastActiveAt?: string;
  preferences?: Record<string, unknown>;
  timezone?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUserData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  username?: string;
  tenantId?: string;
  isTenantOwner?: boolean;
}

export interface UpdateUserData {
  email?: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  isActive?: boolean;
  preferences?: Record<string, unknown>;
  timezone?: string;
}

export interface UsersListResponse {
  users: User[];
  pagination?: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export interface UserQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
}

/**
 * User API Service
 */
export const userApi = {
  /**
   * Get all users
   * GET /api/v1/users
   * Requires authentication
   */
  getAll: async (params?: UserQueryParams): Promise<ApiResponse<UsersListResponse>> => {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.set('page', params.page.toString());
    if (params?.limit) queryParams.set('limit', params.limit.toString());
    if (params?.search) queryParams.set('search', params.search);
    if (params?.isActive !== undefined) queryParams.set('isActive', params.isActive.toString());
    
    const queryString = queryParams.toString();
    const endpoint = queryString ? `/api/v1/users?${queryString}` : '/api/v1/users';
    
    return apiClient.get<UsersListResponse>(endpoint);
  },

  /**
   * Get user by ID
   * GET /api/v1/users/:userId
   * Requires authentication
   */
  getById: async (userId: string): Promise<ApiResponse<{ user: User }>> => {
    return apiClient.get<{ user: User }>(`/api/v1/users/${userId}`);
  },

  /**
   * Create new user
   * POST /api/v1/users
   * Requires authentication
   */
  create: async (data: CreateUserData): Promise<ApiResponse<{ user: User }>> => {
    return apiClient.post<{ user: User }>('/api/v1/users', data);
  },

  /**
   * Update user
   * PUT /api/v1/users/:userId
   * Requires authentication
   */
  update: async (userId: string, data: UpdateUserData): Promise<ApiResponse<{ user: User }>> => {
    return apiClient.put<{ user: User }>(`/api/v1/users/${userId}`, data);
  },

  /**
   * Delete user
   * DELETE /api/v1/users/:userId
   * Requires authentication
   */
  delete: async (userId: string): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/api/v1/users/${userId}`);
  },
};




