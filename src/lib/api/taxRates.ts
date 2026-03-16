import { apiClient } from './index';
import type { ApiResponse, TaxRateListItem, TaxRate, CreateTaxRateData, UpdateTaxRateData } from '@/types';

export interface TaxRatesListResponse {
  data: TaxRateListItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface TaxRateQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  taxType?: string;
  taxCategory?: string;
  country?: string;
  isActive?: boolean;
}

export const taxRateApi = {
  getAll: async (params?: TaxRateQueryParams): Promise<ApiResponse<TaxRatesListResponse>> => {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.set('page', params.page.toString());
    if (params?.limit) queryParams.set('limit', params.limit.toString());
    if (params?.search) queryParams.set('search', params.search);
    if (params?.taxType) queryParams.set('taxType', params.taxType);
    if (params?.taxCategory) queryParams.set('taxCategory', params.taxCategory);
    if (params?.country) queryParams.set('country', params.country);
    if (params?.isActive !== undefined) queryParams.set('isActive', params.isActive.toString());

    const queryString = queryParams.toString();
    const endpoint = queryString ? `/api/v1/tax-rates?${queryString}` : '/api/v1/tax-rates';

    return apiClient.get<TaxRatesListResponse>(endpoint);
  },

  getById: async (id: string): Promise<ApiResponse<{ taxRate: TaxRate }>> => {
    return apiClient.get<{ taxRate: TaxRate }>(`/api/v1/tax-rates/${id}`);
  },

  getDefault: async (): Promise<ApiResponse<{ taxRate: TaxRate }>> => {
    return apiClient.get<{ taxRate: TaxRate }>('/api/v1/tax-rates/default');
  },

  create: async (data: CreateTaxRateData): Promise<ApiResponse<{ taxRate: TaxRate }>> => {
    return apiClient.post<{ taxRate: TaxRate }>('/api/v1/tax-rates', data);
  },

  update: async (id: string, data: UpdateTaxRateData): Promise<ApiResponse<{ taxRate: TaxRate }>> => {
    return apiClient.put<{ taxRate: TaxRate }>(`/api/v1/tax-rates/${id}`, data);
  },

  setDefault: async (id: string): Promise<ApiResponse<{ taxRate: TaxRate }>> => {
    return apiClient.patch<{ taxRate: TaxRate }>(`/api/v1/tax-rates/${id}/set-default`);
  },

  delete: async (id: string): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/api/v1/tax-rates/${id}`);
  },
};
