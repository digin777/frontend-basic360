/**
 * Invitation API Service
 * Handles public invitation-related API calls
 * 
 * Backend Routes: /api/v1/invitations
 */

import { apiClient } from './index';
import type { ApiResponse } from '@/types';
import type { User } from './auth';

// Types based on backend response structure
export interface InvitationDetails {
  id: string;
  email: string;
  tenantName?: string;
  roleArns: string[];
  expiresAt: string;
}

export interface AcceptInvitationData {
  email: string;
  username: string;
  password: string;
  confirmPassword: string;
  firstName: string;
  lastName: string;
}

export interface AcceptInvitationResponse {
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    tenantId: string;
  };
}

/**
 * Invitation API Service
 */
export const invitationApi = {
  /**
   * Get invitation details by token (public)
   * GET /api/v1/invitations/:token
   */
  getInvitation: async (token: string): Promise<ApiResponse<{ invitation: InvitationDetails }>> => {
    return apiClient.get<{ invitation: InvitationDetails }>(`/api/v1/invitations/${token}`);
  },

  /**
   * Accept invitation (public)
   * POST /api/v1/invitations/:token/accept
   */
  acceptInvitation: async (token: string, data: AcceptInvitationData): Promise<ApiResponse<AcceptInvitationResponse>> => {
    return apiClient.post<AcceptInvitationResponse>(`/api/v1/invitations/${token}/accept`, {
      email: data.email,
      username: data.username,
      password: data.password,
      firstName: data.firstName,
      lastName: data.lastName,
    });
  },

  /**
   * Reject invitation (public)
   * POST /api/v1/invitations/:token/reject
   */
  rejectInvitation: async (token: string): Promise<ApiResponse<void>> => {
    return apiClient.post<void>(`/api/v1/invitations/${token}/reject`);
  },
};




