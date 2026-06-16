import { apiClient } from './index';
import type { ApiResponse } from '@/types';
import type {
  CreateInventoryLevelData,
  InventoryLevel,
  UpdateInventoryLevelData,
} from '@/types';

export interface InventoryLevelsListResponse {
  levels: InventoryLevel[];
  total: number;
}

export const inventoryLevelApi = {
  listByStore: async (
    storeId: string,
    params?: { productId?: string; search?: string },
  ): Promise<ApiResponse<InventoryLevelsListResponse>> => {
    const qs = new URLSearchParams();
    if (params?.productId) qs.set('productId', params.productId);
    if (params?.search) qs.set('search', params.search);
    const query = qs.toString();
    return apiClient.get<InventoryLevelsListResponse>(
      `/api/v1/stores/${storeId}/inventory-levels${query ? `?${query}` : ''}`,
    );
  },

  addBatch: async (
    storeId: string,
    data: CreateInventoryLevelData,
  ): Promise<ApiResponse<{ level: InventoryLevel }>> => {
    return apiClient.post<{ level: InventoryLevel }>(
      `/api/v1/stores/${storeId}/inventory-levels`,
      data,
    );
  },

  updateBatch: async (
    storeId: string,
    levelId: string,
    data: UpdateInventoryLevelData,
  ): Promise<ApiResponse<{ level: InventoryLevel }>> => {
    return apiClient.put<{ level: InventoryLevel }>(
      `/api/v1/stores/${storeId}/inventory-levels/${levelId}`,
      data,
    );
  },

  removeBatch: async (storeId: string, levelId: string): Promise<ApiResponse<void>> => {
    return apiClient.delete<void>(`/api/v1/stores/${storeId}/inventory-levels/${levelId}`);
  },
};
