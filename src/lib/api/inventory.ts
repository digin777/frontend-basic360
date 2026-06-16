import { apiClient } from './index';
import type { ApiResponse } from '@/types';
import type { InventoryItem } from '@/types';

export interface InventoryListResponse {
  items: InventoryItem[];
  total: number;
}

export const getStockStatus = (
  quantity: number,
  reOrderLevel: number | null,
): 'out_of_stock' | 'low_stock' | 'in_stock' => {
  if (quantity <= 0) return 'out_of_stock';
  if (reOrderLevel !== null && quantity <= reOrderLevel) return 'low_stock';
  return 'in_stock';
};

/** Aggregated store inventory (product totals from inventory_levels). */
export const inventoryApi = {
  listByStore: async (
    storeId: string,
    search?: string,
  ): Promise<ApiResponse<InventoryListResponse>> => {
    const qs = search ? `?search=${encodeURIComponent(search)}` : '';
    return apiClient.get<InventoryListResponse>(
      `/api/v1/stores/${storeId}/inventory${qs}`,
    );
  },
};
