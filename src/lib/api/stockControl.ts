import { apiClient } from './index';
import { buildQuery } from './pagination';
import type { ApiResponse } from '@/types';

/** Money is whole minor units ("cents") in the company's base currency; quantities have up to 4 decimals. */
export interface Person { id: string; name: string }

// ---- adjustments ---------------------------------------------------------------------------------------------------------------
export const ADJUSTMENT_TYPES = ['shrinkage', 'damage', 'expired', 'theft', 'write_off', 'donation', 'found', 'correction'] as const;
export type AdjustmentType = (typeof ADJUSTMENT_TYPES)[number];
export type AdjustmentStatus = 'draft' | 'pending_approval' | 'rejected' | 'completed';

export interface AdjustmentHead {
  id: string; number: string; type: AdjustmentType; reason: string; notes: string | null; referenceNumber: string | null; status: AdjustmentStatus;
  requiresApproval: boolean; itemCount: number; quantity: number; valueInCents: number; createdAt: string; createdBy: Person | null;
  approvedAt: string | null; approvedBy: Person | null; rejectedAt: string | null; rejectedBy: Person | null; rejectionReason: string | null;
}
export interface AdjustmentLine {
  id: string; productId: string; name: string; sku: string | null; lotNumber: string | null; quantityBefore: number; quantityChange: number; quantityAfter: number;
  unitCostInCents: number; valueInCents: number; notes: string | null; expirationDate: string | null; newLot: boolean;
}
export interface AdjustmentDetail extends AdjustmentHead { items: AdjustmentLine[] }
export interface AdjustmentInput {
  type: AdjustmentType; reason: string; notes?: string | null; referenceNumber?: string | null; submit?: boolean;
  items: Array<{ productId: string; quantityChange: number; lotNumber?: string | null; expirationDate?: string | null; unitCostInCents?: number | null; notes?: string | null }>;
}

// ---- stock counts --------------------------------------------------------------------------------------------------------------
export type CountStatus = 'planned' | 'in_progress' | 'reviewing' | 'completed' | 'cancelled';
export interface CountHead {
  id: string; number: string; type: 'full' | 'cycle' | 'spot'; scope: 'all' | 'category' | 'product'; status: CountStatus; scheduledDate: string | null; notes: string | null; instructions: string | null;
  itemsToCount: number; itemsCounted: number; overCount: number; underCount: number; exactCount: number; varianceValueInCents: number; blind?: boolean;
  startedAt: string | null; completedAt: string | null; createdAt: string; createdBy: Person | null; supervisor: Person | null; approvedBy: Person | null; adjustmentNumber: string | null;
}
export interface CountLine {
  id: string; productId: string; name: string; sku: string | null; lotNumber: string | null; expirationDate: string | null;
  systemQuantity: number | null; firstCount: number | null; secondCount: number | null; finalCount: number | null;
  varianceQuantity: number | null; variancePercent: number | null; varianceValueInCents: number | null; significant: boolean; unitCostInCents: number | null;
  status: 'pending' | 'counted' | 'variance' | 'adjusted'; countedBy: Person | null;
}
export interface CountDetail extends CountHead { items: CountLine[] }
export interface CountInput {
  type: 'full' | 'cycle' | 'spot'; scope: 'all' | 'category' | 'product'; categoryIds?: string[]; productIds?: string[]; notes?: string | null; instructions?: string | null; blind?: boolean;
}

// ---- transfers -----------------------------------------------------------------------------------------------------------------
export type TransferStatus = 'draft' | 'pending_approval' | 'approved' | 'rejected' | 'shipped' | 'received' | 'cancelled';
export interface TransferHead {
  id: string; number: string; status: TransferStatus; direction: 'in' | 'out'; source: { id: string; name: string }; dest: { id: string; name: string };
  itemCount: number; quantity: number; valueInCents: number; notes: string | null; expectedArrivalDate: string | null; shippingMethod: string | null; carrier: string | null; trackingNumber: string | null;
  requiresApproval: boolean; hasVariance: boolean; varianceNotes: string | null; createdAt: string; shippedAt: string | null; receivedAt: string | null; rejectionReason: string | null;
  createdBy: Person | null; approvedBy: Person | null; shippedBy: Person | null; receivedBy: Person | null;
}
export interface TransferLine {
  id: string; productId: string; name: string; sku: string | null; lotNumber: string | null; expirationDate: string | null; requested: number; shipped: number; received: number; damaged: number;
  variance: number | null; varianceReason: string | null; note: string | null; unitCostInCents: number; valueInCents: number; status: string;
}
export interface TransferDetail extends TransferHead { items: TransferLine[]; summary?: { shipped: number; received: number; damaged: number; lost: number } }
export interface TransferInput {
  destStoreId: string; notes?: string | null; expectedArrivalDate?: string | null; submit?: boolean;
  items: Array<{ productId: string; quantity: number; lotNumber?: string | null }>;
}

interface Paging { status?: string; limit?: number; offset?: number }
const adj = (s: string) => `/api/v1/stores/${s}/stock-adjustments`;
const cnt = (s: string) => `/api/v1/stores/${s}/stock-takes`;
const trf = (s: string) => `/api/v1/stores/${s}/stock-transfers`;

export const stockControlApi = {
  adjustments: {
    list: (s: string, q: Paging & { type?: string } = {}): Promise<ApiResponse<{ adjustments: AdjustmentHead[]; total: number }>> => apiClient.get(`${adj(s)}${buildQuery(q as Record<string, string | number>)}`),
    get: (s: string, id: string): Promise<ApiResponse<AdjustmentDetail>> => apiClient.get(`${adj(s)}/${id}`),
    create: (s: string, b: AdjustmentInput): Promise<ApiResponse<AdjustmentDetail>> => apiClient.post(adj(s), b),
    update: (s: string, id: string, b: AdjustmentInput): Promise<ApiResponse<AdjustmentDetail>> => apiClient.put(`${adj(s)}/${id}`, b),
    submit: (s: string, id: string): Promise<ApiResponse<AdjustmentDetail>> => apiClient.post(`${adj(s)}/${id}/submit`, {}),
    approve: (s: string, id: string): Promise<ApiResponse<AdjustmentDetail>> => apiClient.post(`${adj(s)}/${id}/approve`, {}),
    reject: (s: string, id: string, reason: string): Promise<ApiResponse<AdjustmentDetail>> => apiClient.post(`${adj(s)}/${id}/reject`, { reason }),
    remove: (s: string, id: string): Promise<ApiResponse<unknown>> => apiClient.delete(`${adj(s)}/${id}`),
  },
  counts: {
    list: (s: string, q: Paging = {}): Promise<ApiResponse<{ counts: CountHead[]; total: number }>> => apiClient.get(`${cnt(s)}${buildQuery(q as Record<string, string | number>)}`),
    get: (s: string, id: string): Promise<ApiResponse<CountDetail>> => apiClient.get(`${cnt(s)}/${id}`),
    create: (s: string, b: CountInput): Promise<ApiResponse<CountDetail>> => apiClient.post(cnt(s), b),
    enter: (s: string, id: string, entries: Array<{ itemId: string; quantity: number; recount?: boolean }>): Promise<ApiResponse<CountDetail>> => apiClient.post(`${cnt(s)}/${id}/counts`, { entries }),
    submit: (s: string, id: string, allowUncounted = false): Promise<ApiResponse<CountDetail>> => apiClient.post(`${cnt(s)}/${id}/submit`, { allowUncounted }),
    reopen: (s: string, id: string): Promise<ApiResponse<CountDetail>> => apiClient.post(`${cnt(s)}/${id}/reopen`, {}),
    complete: (s: string, id: string, excludeItemIds: string[] = []): Promise<ApiResponse<CountDetail>> => apiClient.post(`${cnt(s)}/${id}/complete`, { excludeItemIds }),
    cancel: (s: string, id: string, reason: string): Promise<ApiResponse<CountDetail>> => apiClient.post(`${cnt(s)}/${id}/cancel`, { reason }),
  },
  transfers: {
    list: (s: string, q: Paging & { direction?: 'in' | 'out' } = {}): Promise<ApiResponse<{ transfers: TransferHead[]; total: number }>> => apiClient.get(`${trf(s)}${buildQuery(q as Record<string, string | number>)}`),
    get: (s: string, id: string): Promise<ApiResponse<TransferDetail>> => apiClient.get(`${trf(s)}/${id}`),
    create: (s: string, b: TransferInput): Promise<ApiResponse<TransferDetail>> => apiClient.post(trf(s), b),
    update: (s: string, id: string, b: TransferInput): Promise<ApiResponse<TransferDetail>> => apiClient.put(`${trf(s)}/${id}`, b),
    submit: (s: string, id: string): Promise<ApiResponse<TransferDetail>> => apiClient.post(`${trf(s)}/${id}/submit`, {}),
    approve: (s: string, id: string): Promise<ApiResponse<TransferDetail>> => apiClient.post(`${trf(s)}/${id}/approve`, {}),
    reject: (s: string, id: string, reason: string): Promise<ApiResponse<TransferDetail>> => apiClient.post(`${trf(s)}/${id}/reject`, { reason }),
    ship: (s: string, id: string, b: { carrier?: string; trackingNumber?: string } = {}): Promise<ApiResponse<TransferDetail>> => apiClient.post(`${trf(s)}/${id}/ship`, b),
    receive: (s: string, id: string, b: { receiveAll?: boolean; lines?: Array<{ itemId: string; received: number; damaged?: number; note?: string }>; notes?: string }): Promise<ApiResponse<TransferDetail>> => apiClient.post(`${trf(s)}/${id}/receive`, b),
    cancel: (s: string, id: string, reason: string): Promise<ApiResponse<TransferDetail>> => apiClient.post(`${trf(s)}/${id}/cancel`, { reason }),
  },
};
