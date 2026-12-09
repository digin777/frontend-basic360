/**
 * Tenant API Service
 * Handles all tenant-related API calls
 * 
 * Backend Routes: /api/v1/tenants
 */

import { apiClient } from './index';
import type { ApiResponse } from '@/types';
import type { User } from './auth';

// Types based on backend schema
export interface Tenant {
  id: string;
  name: string;
  slug: string;
  subdomain?: string;
  domain?: string;
  logoUrl?: string;
  primaryColor?: string;
  subscriptionStatus: 'trial' | 'active' | 'suspended' | 'cancelled';
  subscriptionStartDate?: string;
  subscriptionEndDate?: string;
  trialEndsAt?: string;
  planId?: string;
  settings?: Record<string, unknown>;
  /** Company base currency: product list prices and costs are in it. */
  baseCurrency?: string;
  contactEmail?: string;
  contactPhone?: string;
  address?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TenantSignupData {
  name: string;
  slug: string;
  ownerEmail: string;
  ownerName: string;
  ownerPassword: string;
  baseCurrency?: string;
  planId?: string;
  subdomain?: string;
  domain?: string;
  settings?: Record<string, unknown>;
}

export interface TenantUpdateData {
  name?: string;
  baseCurrency?: string;
  logoUrl?: string;
  primaryColor?: string;
  settings?: Record<string, unknown>;
  contactEmail?: string;
  contactPhone?: string;
  address?: string;
}

export interface TenantUsage {
  userCount: number;
  storageUsed: number;
  apiCallsCount: number;
}

export interface InviteUserData {
  email: string;
  roleArns?: string[];
  message?: string;
}

export interface TenantInvitation {
  id: string;
  email: string;
  tenantId: string;
  roleArns: string[];
  invitedBy: string;
  expiresAt: string;
  acceptedAt?: string;
  rejectedAt?: string;
  createdAt: string;
}

export interface SignupResponse {
  tenant: {
    id: string;
    name: string;
    slug: string;
    subdomain?: string;
    subscriptionStatus: string;
    trialEndsAt?: string;
  };
  owner: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
  };
}

export interface SlugCheckResponse {
  available: boolean;
  message: string;
  validFormat: boolean;
}

/**
 * Tenant API Service
 */
export const tenantApi = {
  /**
   * Check if slug is available
   * GET /api/v1/tenants/check-slug/:slug
   * Public endpoint
   */
  checkSlug: async (slug: string): Promise<ApiResponse<SlugCheckResponse>> => {
    return apiClient.get<SlugCheckResponse>(`/api/v1/tenants/check-slug/${encodeURIComponent(slug)}`);
  },

  /**
   * Create new tenant (public signup)
   * POST /api/v1/tenants/signup
   */
  signup: async (data: TenantSignupData): Promise<ApiResponse<SignupResponse>> => {
    return apiClient.post<SignupResponse>('/api/v1/tenants/signup', data);
  },

  /**
   * Get tenant profile
   * GET /api/v1/tenants/profile
   * Requires authentication
   */
  getProfile: async (): Promise<ApiResponse<{ tenant: Tenant }>> => {
    return apiClient.get<{ tenant: Tenant }>('/api/v1/tenants/profile');
  },

  /**
   * Update tenant profile
   * PUT /api/v1/tenants/profile
   * Requires authentication
   */
  updateProfile: async (data: TenantUpdateData): Promise<ApiResponse<{ tenant: Tenant }>> => {
    return apiClient.put<{ tenant: Tenant }>('/api/v1/tenants/profile', data);
  },

  /**
   * Get tenant usage statistics
   * GET /api/v1/tenants/usage
   * Requires authentication
   */
  getUsage: async (): Promise<ApiResponse<{ usage: TenantUsage }>> => {
    return apiClient.get<{ usage: TenantUsage }>('/api/v1/tenants/usage');
  },

  /**
   * Invite user to tenant
   * POST /api/v1/tenants/invitations
   * Requires authentication
   */
  inviteUser: async (data: InviteUserData): Promise<ApiResponse<{ invitation: { id: string; email: string } }>> => {
    return apiClient.post<{ invitation: { id: string; email: string } }>('/api/v1/tenants/invitations', data);
  },

  /**
   * Get tenant invitations
   * GET /api/v1/tenants/invitations
   * Requires authentication
   */
  getInvitations: async (): Promise<ApiResponse<{ invitations: TenantInvitation[] }>> => {
    return apiClient.get<{ invitations: TenantInvitation[] }>('/api/v1/tenants/invitations');
  },

  /**
   * Cancel invitation
   * DELETE /api/v1/tenants/invitations/:invitationId
   * Requires authentication
   */
  cancelInvitation: async (invitationId: string): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/api/v1/tenants/invitations/${invitationId}`);
  },
};

