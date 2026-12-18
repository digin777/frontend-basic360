import { apiClient } from './index';
import { buildQuery } from './pagination';
import type { ApiResponse } from '@/types';

export type PriceBookType = 'standard' | 'wholesale' | 'employee' | 'vip' | 'seasonal' | 'promotional';
export type PriceMethod = 'fixed' | 'discount_percent';
export type OverrideStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export interface PriceBookInput {
  code: string;
  name: string;
  description?: string | null;
  type: PriceBookType;
  currency?: string;
  customerTypes?: string[];
  customerGroups?: string[];
  applicableStores?: string[];
  effectiveFrom?: string | null;
  effectiveUntil?: string | null;
  validDays?: number[] | null;
  timeStart?: string | null;
  timeEnd?: string | null;
  priority?: number;
  defaultDiscountPercent?: number | null;
  isActive?: boolean;
  notes?: string | null;
}

export interface PriceBook extends Required<Pick<PriceBookInput, 'code' | 'name' | 'type'>> {
  id: string;
  description: string | null;
  currency: string;
  customerTypes: string[];
  customerGroups: string[];
  applicableStores: string[];
  effectiveFrom: string | null;
  effectiveUntil: string | null;
  validDays: number[] | null;
  timeStart: string | null;
  timeEnd: string | null;
  priority: number;
  defaultDiscountPercent: number | null;
  isActive: boolean;
  notes: string | null;
  itemCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface PriceBookItemInput {
  productId?: string | null;
  categoryId?: string | null;
  method: PriceMethod;
  fixedPriceInCents?: number | null;
  discountPercent?: number | null;
  minPriceInCents?: number | null;
  maxPriceInCents?: number | null;
  minQuantity?: number | null;
  maxQuantity?: number | null;
  isActive?: boolean;
}

export interface PriceBookItem {
  id: string;
  productId: string | null;
  categoryId: string | null;
  productName: string | null;
  sku: string | null;
  categoryName: string | null;
  listPriceInCents: number | null;
  method: PriceMethod;
  fixedPriceInCents: number | null;
  discountPercent: number | null;
  minPriceInCents: number | null;
  maxPriceInCents: number | null;
  minQuantity: number | null;
  maxQuantity: number | null;
  isActive: boolean;
}

export interface PriceOverride {
  id: string;
  number: string;
  storeId: string;
  status: OverrideStatus;
  currency: string;
  product: { id: string; name: string; sku: string | null } | null;
  originalInCents: number;
  newInCents: number;
  differenceInCents: number;
  reason: string;
  reasonCode: string | null;
  requestedBy: { id: string; name: string };
  requestedAt: string;
  decidedBy: { id: string; name: string } | null;
  decidedAt: string | null;
  rejectionReason: string | null;
  autoApproved: boolean;
  usedOnSale: boolean;
  transactionId: string | null;
}

export interface OverrideSummary {
  count: number; approved: number; pending: number; rejected: number; cutInCents: number; raisedInCents: number;
  topRequesters: Array<{ id: string; name: string; count: number }>;
}

const B = '/api/v1/price-books';
export const pricingApi = {
  list: (q: { status?: 'active' | 'inactive'; type?: string; q?: string; limit?: number; offset?: number } = {}): Promise<ApiResponse<{ priceBooks: PriceBook[]; total: number }>> => apiClient.get(`${B}${buildQuery({ ...q })}`),
  create: (b: PriceBookInput): Promise<ApiResponse<PriceBook>> => apiClient.post(B, b),
  update: (id: string, b: PriceBookInput): Promise<ApiResponse<PriceBook>> => apiClient.put(`${B}/${id}`, b),
  setActive: (id: string, active: boolean): Promise<ApiResponse<PriceBook>> => apiClient.patch(`${B}/${id}/active`, { active }),
  remove: (id: string): Promise<ApiResponse<{ removed: true }>> => apiClient.delete(`${B}/${id}`),
  items: (id: string, q: { q?: string; limit?: number; offset?: number } = {}): Promise<ApiResponse<{ items: PriceBookItem[]; total: number }>> => apiClient.get(`${B}/${id}/items${buildQuery({ ...q })}`),
  addItem: (id: string, b: PriceBookItemInput): Promise<ApiResponse<PriceBookItem>> => apiClient.post(`${B}/${id}/items`, b),
  updateItem: (id: string, itemId: string, b: PriceBookItemInput): Promise<ApiResponse<PriceBookItem>> => apiClient.put(`${B}/${id}/items/${itemId}`, b),
  removeItem: (id: string, itemId: string): Promise<ApiResponse<{ removed: true }>> => apiClient.delete(`${B}/${id}/items/${itemId}`),
};

const O = (storeId: string) => `/api/v1/stores/${storeId}/price-overrides`;
export const overrideApi = {
  list: (storeId: string, q: { status?: OverrideStatus; from?: string; to?: string; requestedBy?: string; limit?: number; offset?: number } = {}): Promise<ApiResponse<{ overrides: PriceOverride[]; total: number; summary: OverrideSummary }>> =>
    apiClient.get(`${O(storeId)}${buildQuery({ ...q })}`),
  approve: (storeId: string, id: string): Promise<ApiResponse<PriceOverride>> => apiClient.post(`${O(storeId)}/${id}/approve`, {}),
  reject: (storeId: string, id: string, reason?: string): Promise<ApiResponse<PriceOverride>> => apiClient.post(`${O(storeId)}/${id}/reject`, { reason }),
};
