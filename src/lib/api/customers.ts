import { apiClient } from './index';
import { buildQuery, type PaginatedList } from './pagination';
import type { ApiResponse, CustomerListItem, Customer, CreateCustomerData, UpdateCustomerData } from '@/types';

export interface CustomerQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  storeId?: string;
  customerType?: string;
  loyaltyTier?: string;
  isActive?: boolean;
  isBlocked?: boolean;
}

export const customerApi = {
  getAll: (params?: CustomerQueryParams): Promise<ApiResponse<PaginatedList<CustomerListItem>>> =>
    apiClient.get(`/api/v1/customers${buildQuery({ ...params })}`),

  /** POS picker search (>= 2 chars). */
  search: (q: string, limit = 10): Promise<ApiResponse<{ customers: CustomerListItem[] }>> =>
    apiClient.get(`/api/v1/customers/search${buildQuery({ q, limit })}`),

  getById: (id: string): Promise<ApiResponse<{ customer: Customer }>> =>
    apiClient.get(`/api/v1/customers/${id}`),

  create: (data: CreateCustomerData): Promise<ApiResponse<{ customer: Customer }>> =>
    apiClient.post('/api/v1/customers', data),

  update: (id: string, data: UpdateCustomerData): Promise<ApiResponse<{ customer: Customer }>> =>
    apiClient.put(`/api/v1/customers/${id}`, data),

  setBlocked: (id: string, blocked: boolean, reason?: string): Promise<ApiResponse<{ customer: Customer }>> =>
    apiClient.patch(`/api/v1/customers/${id}/block`, { blocked, reason }),

  adjustLoyaltyPoints: (id: string, points: number, reason: string): Promise<ApiResponse<{ customer: Customer }>> =>
    apiClient.post(`/api/v1/customers/${id}/loyalty-adjustments`, { points, reason }),

  delete: (id: string): Promise<ApiResponse<void>> => apiClient.delete(`/api/v1/customers/${id}`),
};
