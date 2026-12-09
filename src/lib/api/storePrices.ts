import { apiClient } from './index';
import { buildQuery, type PaginationMeta } from './pagination';
import type { ApiResponse } from '@/types';

export interface StorePriceRow {
  productId: string;
  name: string;
  sku: string | null;
  basePrice: string;
  baseCurrency: string;
  /** The store's own price, or null when the product uses its base price / has none. */
  storePrice: string | null;
  effectivePrice: string | null;
  currency: string;
  source: 'store' | 'base' | 'none';
}

export interface StorePriceList {
  data: StorePriceRow[];
  pagination: PaginationMeta;
  /** The store's currency; all store prices are in it. */
  currency: string;
}

export const storePriceApi = {
  list: (storeId: string, params?: { page?: number; limit?: number; search?: string }): Promise<ApiResponse<StorePriceList>> =>
    apiClient.get(`/api/v1/stores/${storeId}/prices${buildQuery({ ...params })}`),

  set: (storeId: string, productId: string, price: number): Promise<ApiResponse<void>> =>
    apiClient.put(`/api/v1/stores/${storeId}/prices/${productId}`, { price }),

  clear: (storeId: string, productId: string): Promise<ApiResponse<void>> =>
    apiClient.delete(`/api/v1/stores/${storeId}/prices/${productId}`),
};
