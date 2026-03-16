/**
 * Auth API Service
 * Handles all authentication-related API calls
 * 
 * Backend Routes: /api/v1/auth
 */

import { apiClient, getErrorMessage } from './index';
import type { ApiResponse } from '@/types';

// Types based on backend response structure
export interface User {
  id: string;
  email: string;
  username?: string;
  firstName: string;
  lastName: string;
  isActive?: boolean;
  roles?: string[];
  tenantId?: string;
  isTenantOwner?: boolean;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  email: string;
  password: string;
  confirmPassword: string;
  firstName: string;
  lastName: string;
  username?: string;
  tenantId?: string;
  isTenantOwner?: boolean;
}

export interface UpdateProfileData {
  firstName?: string;
  lastName?: string;
  username?: string;
}

export interface ChangePasswordData {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface LoginResponse {
  user: User;
  token: string;
}

export interface RegisterResponse {
  user: User;
}

export interface ProfileResponse {
  user: User;
}

export interface RolesResponse {
  roles: string[];
}

/**
 * Auth API Service
 */
export const authApi = {
  /**
   * Register a new user
   * POST /api/v1/auth/register
   */
  register: async (data: RegisterData): Promise<ApiResponse<RegisterResponse>> => {
    return apiClient.post<RegisterResponse>('/api/v1/auth/register', {
      email: data.email,
      password: data.password,
      firstName: data.firstName,
      lastName: data.lastName,
      username: data.username,
    });
  },

  /**
   * Login user
   * POST /api/v1/auth/login
   */
  login: async (credentials: LoginCredentials): Promise<ApiResponse<LoginResponse>> => {
    const response = await apiClient.post<LoginResponse>('/api/v1/auth/login', credentials);
    
    // Store token on successful login
    if (response.status === 'success' && response.data?.token) {
      apiClient.setAuthToken(response.data.token);
    }
    
    return response;
  },

  /**
   * Get current user profile
   * GET /api/v1/auth/profile
   */
  getProfile: async (): Promise<ApiResponse<ProfileResponse>> => {
    return apiClient.get<ProfileResponse>('/api/v1/auth/profile');
  },

  /**
   * Update user profile
   * PUT /api/v1/auth/profile
   */
  updateProfile: async (data: UpdateProfileData): Promise<ApiResponse<ProfileResponse>> => {
    return apiClient.put<ProfileResponse>('/api/v1/auth/profile', data);
  },

  /**
   * Change password
   * POST /api/v1/auth/change-password
   */
  changePassword: async (data: ChangePasswordData): Promise<ApiResponse<void>> => {
    return apiClient.post<void>('/api/v1/auth/change-password', {
      currentPassword: data.currentPassword,
      newPassword: data.newPassword,
    });
  },

  /**
   * Logout user
   * POST /api/v1/auth/logout
   */
  logout: async (): Promise<ApiResponse<void>> => {
    try {
      const response = await apiClient.post<void>('/api/v1/auth/logout');
      apiClient.removeAuthToken();
      return response;
    } catch (error) {
      // Always clear tokens even if API call fails
      apiClient.removeAuthToken();
      throw error;
    }
  },

  /**
   * Get user roles
   * GET /api/v1/auth/roles
   */
  getRoles: async (): Promise<ApiResponse<RolesResponse>> => {
    return apiClient.get<RolesResponse>('/api/v1/auth/roles');
  },

  /**
   * Check if user is authenticated
   */
  isAuthenticated: (): boolean => {
    if (typeof window === 'undefined') return false;
    return !!localStorage.getItem('accessToken');
  },

  /**
   * Get stored token
   */
  getToken: (): string | null => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('accessToken');
  },

  /**
   * Clear authentication
   */
  clearAuth: (): void => {
    apiClient.removeAuthToken();
  },
};

