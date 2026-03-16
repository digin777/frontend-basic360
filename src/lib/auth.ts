import { apiClient, isApiError, getErrorMessage } from './api/index';
import type {
  User,
  LoginCredentials,
  RegisterData as RegisterDataType,
  UpdateProfileData,
  ChangePasswordData,
  ApiResponse,
  Role,
} from '@/types';

// Re-export types
export type RegisterData = RegisterDataType;

// ============================================
// Auth Service Functions
// ============================================

/**
 * Register a new user
 * POST /api/v1/auth/register
 */
export const register = async (data: RegisterData): Promise<{ user: User; accessToken: string }> => {
  const response = await apiClient.post<{ user: User; token: string }>('/api/v1/auth/register', data);
  
  if (response.data?.token) {
    apiClient.setAuthToken(response.data.token);
  }
  
  return {
    user: response.data!.user,
    accessToken: response.data!.token,
  };
};

/**
 * Login user
 * POST /api/v1/auth/login
 */
export const login = async (credentials: LoginCredentials): Promise<{ user: User; accessToken: string }> => {
  const response = await apiClient.post<{ user: User; token: string }>('/api/v1/auth/login', credentials);
  
  if (response.data?.token) {
    apiClient.setAuthToken(response.data.token);
  }
  
  return {
    user: response.data!.user,
    accessToken: response.data!.token,
  };
};

/**
 * Logout user
 * POST /api/v1/auth/logout
 */
export const logout = async (): Promise<void> => {
  try {
    await apiClient.post('/api/v1/auth/logout');
  } finally {
    apiClient.removeAuthToken();
  }
};

/**
 * Get current user profile
 * GET /api/v1/auth/profile
 */
export const getProfile = async (): Promise<User> => {
  const response = await apiClient.get<{ user: User }>('/api/v1/auth/profile');
  return response.data!.user;
};

/**
 * Update user profile
 * PUT /api/v1/auth/profile
 */
export const updateProfile = async (data: UpdateProfileData): Promise<User> => {
  const response = await apiClient.put<{ user: User }>('/api/v1/auth/profile', data);
  return response.data!.user;
};

/**
 * Change password
 * POST /api/v1/auth/change-password
 */
export const changePassword = async (data: ChangePasswordData): Promise<void> => {
  await apiClient.post('/api/v1/auth/change-password', data);
};

/**
 * Get user roles
 * GET /api/v1/auth/roles
 */
export const getUserRoles = async (): Promise<Role[]> => {
  const response = await apiClient.get<{ roles: Role[] }>('/api/v1/auth/roles');
  return response.data!.roles;
};

/**
 * Check if user is authenticated
 */
export const isAuthenticated = (): boolean => {
  if (typeof window === 'undefined') return false;
  return !!localStorage.getItem('accessToken');
};

/**
 * Get stored user from localStorage (for SSR hydration)
 */
export const getStoredUser = (): User | null => {
  if (typeof window === 'undefined') return null;
  const userData = localStorage.getItem('user');
  if (!userData) return null;
  
  try {
    return JSON.parse(userData);
  } catch {
    return null;
  }
};

/**
 * Store user in localStorage
 */
export const storeUser = (user: User): void => {
  if (typeof window === 'undefined') return;
  localStorage.setItem('user', JSON.stringify(user));
};

/**
 * Clear stored user
 */
export const clearStoredUser = (): void => {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('user');
};

// ============================================
// Auth Context Helpers
// ============================================

export interface AuthState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  roles: string[];
}

export const initialAuthState: AuthState = {
  user: null,
  isLoading: true,
  isAuthenticated: false,
  roles: [],
};

// ============================================
// Permission Helpers
// ============================================

/**
 * Check if user has a specific role
 */
export const hasRole = (roles: string[], roleArn: string): boolean => {
  return roles.includes(roleArn);
};

/**
 * Check if user has any of the specified roles
 */
export const hasAnyRole = (roles: string[], requiredRoles: string[]): boolean => {
  return requiredRoles.some(role => roles.includes(role));
};

/**
 * Check if user has all of the specified roles
 */
export const hasAllRoles = (roles: string[], requiredRoles: string[]): boolean => {
  return requiredRoles.every(role => roles.includes(role));
};

/**
 * Check if user is super admin
 */
export const isSuperAdmin = (roles: string[]): boolean => {
  return roles.includes('arn:basic360:iam::system:role/SuperAdmin');
};

/**
 * Check if user is platform admin
 */
export const isPlatformAdmin = (roles: string[]): boolean => {
  return roles.some(role => 
    role.includes('role/PlatformAdmin') || 
    role.includes('role/SuperAdmin')
  );
};

/**
 * Check if user is tenant admin
 */
export const isTenantAdmin = (roles: string[], tenantId?: string): boolean => {
  if (!tenantId) return false;
  return roles.includes(`arn:basic360:iam::${tenantId}:role/Admin`);
};

// Re-export error utilities
export { isApiError, getErrorMessage };
