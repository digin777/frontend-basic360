/**
 * System API Service
 * Handles system-level API calls (health, readiness)
 * 
 * Backend Routes: /api
 */

import { apiClient } from './index';
import type { ApiResponse } from '@/types';

// Types for system responses
export interface HealthResponse {
  status: string;
  timestamp: string;
  uptime?: number;
}

export interface ReadinessResponse {
  status: string;
  checks?: {
    database?: boolean;
    redis?: boolean;
    casbin?: boolean;
  };
}

/**
 * System API Service
 */
export const systemApi = {
  /**
   * Health check endpoint
   * GET /api/health
   */
  health: async (): Promise<ApiResponse<HealthResponse>> => {
    return apiClient.get<HealthResponse>('/api/health');
  },

  /**
   * Readiness check endpoint
   * GET /api/ready
   */
  ready: async (): Promise<ApiResponse<ReadinessResponse>> => {
    return apiClient.get<ReadinessResponse>('/api/ready');
  },
};




