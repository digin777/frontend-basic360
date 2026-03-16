import { apiClient } from './index';
import type { ApiResponse, StoreListItem, Store, CreateStoreData, UpdateStoreData } from '@/types';

export interface StoresListResponse {
  data: StoreListItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface StoreQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  storeType?: string;
  isActive?: boolean;
  city?: string;
  country?: string;
}

export const storeApi = {
  getAll: async (params?: StoreQueryParams): Promise<ApiResponse<StoresListResponse>> => {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.set('page', params.page.toString());
    if (params?.limit) queryParams.set('limit', params.limit.toString());
    if (params?.search) queryParams.set('search', params.search);
    if (params?.storeType) queryParams.set('storeType', params.storeType);
    if (params?.isActive !== undefined) queryParams.set('isActive', params.isActive.toString());
    if (params?.city) queryParams.set('city', params.city);
    if (params?.country) queryParams.set('country', params.country);

    const queryString = queryParams.toString();
    const endpoint = queryString ? `/api/v1/stores?${queryString}` : '/api/v1/stores';

    return apiClient.get<StoresListResponse>(endpoint);
  },

  getById: async (id: string): Promise<ApiResponse<{ store: Store }>> => {
    return apiClient.get<{ store: Store }>(`/api/v1/stores/${id}`);
  },

  getByCode: async (code: string): Promise<ApiResponse<{ store: Store }>> => {
    return apiClient.get<{ store: Store }>(`/api/v1/stores/code/${code}`);
  },

  getDefault: async (): Promise<ApiResponse<{ store: Store }>> => {
    return apiClient.get<{ store: Store }>('/api/v1/stores/default');
  },

  create: async (data: CreateStoreData): Promise<ApiResponse<{ store: Store }>> => {
    return apiClient.post<{ store: Store }>('/api/v1/stores', data);
  },

  update: async (id: string, data: UpdateStoreData): Promise<ApiResponse<{ store: Store }>> => {
    return apiClient.put<{ store: Store }>(`/api/v1/stores/${id}`, data);
  },

  setDefault: async (id: string): Promise<ApiResponse<{ store: Store }>> => {
    return apiClient.patch<{ store: Store }>(`/api/v1/stores/${id}/set-default`);
  },

  assignTaxRate: async (storeId: string, taxRateId: string): Promise<ApiResponse<{ store: Store }>> => {
    return apiClient.patch<{ store: Store }>(`/api/v1/stores/${storeId}/assign-tax-rate`, { taxRateId });
  },

  delete: async (id: string): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/api/v1/stores/${id}`);
  },
};
