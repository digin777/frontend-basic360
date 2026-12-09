import { apiClient } from './index';
import { buildQuery, type PaginatedList } from './pagination';
import type { ApiResponse, SupplierListItem, Supplier, CreateSupplierData, UpdateSupplierData } from '@/types';

export interface SupplierQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  country?: string;
  isActive?: boolean;
  isPreferred?: boolean;
}

export const supplierApi = {
  getAll: (params?: SupplierQueryParams): Promise<ApiResponse<PaginatedList<SupplierListItem>>> =>
    apiClient.get(`/api/v1/suppliers${buildQuery({ ...params })}`),

  getById: (id: string): Promise<ApiResponse<{ supplier: Supplier }>> =>
    apiClient.get(`/api/v1/suppliers/${id}`),

  create: (data: CreateSupplierData): Promise<ApiResponse<{ supplier: Supplier }>> =>
    apiClient.post('/api/v1/suppliers', data),

  update: (id: string, data: UpdateSupplierData): Promise<ApiResponse<{ supplier: Supplier }>> =>
    apiClient.put(`/api/v1/suppliers/${id}`, data),

  delete: (id: string): Promise<ApiResponse<void>> => apiClient.delete(`/api/v1/suppliers/${id}`),
};
