import { apiClient } from './index';
import type { ApiResponse, ProductListItem, Product, CreateProductData, UpdateProductData } from '@/types';

export interface ProductsListResponse {
  data: ProductListItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface ProductQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  productType?: string;
  isActive?: boolean;
  categoryId?: string;
  supplierId?: string;
  brand?: string;
  currency?: string;
}

export const productApi = {
  getAll: async (params?: ProductQueryParams): Promise<ApiResponse<ProductsListResponse>> => {
    const queryParams = new URLSearchParams();
    if (params?.page) queryParams.set('page', params.page.toString());
    if (params?.limit) queryParams.set('limit', params.limit.toString());
    if (params?.search) queryParams.set('search', params.search);
    if (params?.productType) queryParams.set('productType', params.productType);
    if (params?.isActive !== undefined) queryParams.set('isActive', params.isActive.toString());
    if (params?.categoryId) queryParams.set('categoryId', params.categoryId);
    if (params?.supplierId) queryParams.set('supplierId', params.supplierId);
    if (params?.brand) queryParams.set('brand', params.brand);
    if (params?.currency) queryParams.set('currency', params.currency);

    const queryString = queryParams.toString();
    const endpoint = queryString ? `/api/v1/products?${queryString}` : '/api/v1/products';
    return apiClient.get<ProductsListResponse>(endpoint);
  },

  getById: async (id: string): Promise<ApiResponse<{ product: Product }>> => {
    return apiClient.get<{ product: Product }>(`/api/v1/products/${id}`);
  },

  create: async (data: CreateProductData): Promise<ApiResponse<{ product: Product }>> => {
    return apiClient.post<{ product: Product }>('/api/v1/products', data);
  },

  update: async (id: string, data: UpdateProductData): Promise<ApiResponse<{ product: Product }>> => {
    return apiClient.put<{ product: Product }>(`/api/v1/products/${id}`, data);
  },

  delete: async (id: string): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/api/v1/products/${id}`);
  },
};
