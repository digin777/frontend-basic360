import { apiClient } from './index';
import { buildQuery, type PaginationMeta } from './pagination';
import type { ApiResponse } from '@/types';

export interface SaleSummary {
  id: string;
  transactionNumber: string;
  receiptNumber: string | null;
  status: string;
  isVoided: boolean;
  currency: string;
  totalAmount: string;
  taxAmount: string;
  /** Money already given back. */
  refundedAmount?: string;
  itemCount: number;
  paymentMethod: string;
  fulfillment: string | null;
  cashierName: string | null;
  notes: string | null;
  createdAt: string;
}

export interface SaleItem {
  id: string;
  productId: string | null;
  productName: string;
  sku: string | null;
  quantity: number;
  unitPrice: string;
  taxAmount: string;
  totalAmount: string;
  lineNumber: number;
  lotNumber?: string | null;
  returnedQuantity?: number;
}

export interface SaleDetail {
  id: string;
  transactionNumber: string;
  receiptNumber: string | null;
  status: string;
  currency: string;
  subtotalAmount: string;
  taxAmount: string;
  discountAmount: string;
  totalAmount: string;
  itemCount: number;
  quantityCount: number;
  notes: string | null;
  fulfillment: string | null;
  paymentMethod: string;
  /** Tax-inclusive sale: the subtotal is the price with the tax taken out. */
  pricesIncludeTax?: boolean;
  refundedAmount?: string;
  items: SaleItem[];
  createdAt: string;
  completedAt: string | null;
}

export interface SalesStats {
  /** The store's currency (revenue / tax / average order are in it). */
  currency?: string;
  revenue: number;
  tax: number;
  completedCount: number;
  averageOrderValue: number;
}

export interface SalesListResponse {
  data: SaleSummary[];
  pagination: PaginationMeta;
  stats: SalesStats;
}

export interface SalesQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  paymentMethod?: string;
  from?: string;
  to?: string;
}

export const salesApi = {
  list: (storeId: string, params?: SalesQueryParams): Promise<ApiResponse<SalesListResponse>> =>
    apiClient.get(`/api/v1/stores/${storeId}/billing/orders${buildQuery({ ...params })}`),

  /** Refund what is left of a sale (or chosen lines). Needs the sales.refund permission. */
  refund: (
    storeId: string,
    orderId: string,
    body: { items?: Array<{ itemId: string; quantity: number }>; reason: string; restock: boolean },
  ): Promise<ApiResponse<{ refund: { refundNumber: string; amount: string } }>> =>
    apiClient.post(`/api/v1/stores/${storeId}/billing/orders/${orderId}/refund`, body),

  get: (storeId: string, orderId: string): Promise<ApiResponse<{ order: SaleDetail }>> =>
    apiClient.get(`/api/v1/stores/${storeId}/billing/orders/${orderId}`),
};
