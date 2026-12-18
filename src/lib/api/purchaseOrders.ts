import { apiClient } from './index';
import { buildQuery } from './pagination';
import type { ApiResponse } from '@/types';
import type { Person } from './stockControl';

export type PoStatus = 'draft' | 'pending_approval' | 'approved' | 'sent' | 'partially_received' | 'received' | 'cancelled' | 'closed';
export interface PoHead {
  id: string; number: string; status: PoStatus; supplier: { id: string; name: string }; referenceNumber: string | null; orderDate: string; expectedDeliveryDate: string | null; currency: string;
  subtotalInCents: number; taxInCents: number; shippingInCents: number; totalInCents: number; itemCount: number; outstandingQuantity?: number; notes: string | null; internalNotes: string | null;
  rejectionReason: string | null; cancellationReason: string | null; sentMethod: string | null; createdAt: string; sentAt: string | null; receivedAt: string | null;
  createdBy: Person | null; approvedBy: Person | null; sentBy: Person | null; cancelledBy: Person | null;
}
export interface PoLine {
  id: string; productId: string; name: string; sku: string | null; supplierSku: string | null; ordered: number; received: number; rejected: number; cancelled: number; outstanding: number;
  unitCostInCents: number; taxPercent: number; subtotalInCents: number; taxInCents: number; totalInCents: number; status: string; notes: string | null; lastReceivedAt: string | null;
}
export interface PoReceipt { requestId: string | null; at: string; by: Person; notes: string | null; lines: Array<{ itemId: string; name: string; quantity: number; rejected: number; lotNumber: string; unitCostInCents: number }> }
export interface PoDetail extends PoHead { items: PoLine[]; receipts: PoReceipt[]; finalTotals: { subtotalInCents: number; taxInCents: number; shippingInCents: number; totalInCents: number } | null; duplicate?: boolean }
export interface PoInput {
  supplierId: string; expectedDeliveryDate?: string | null; referenceNumber?: string | null; notes?: string | null; internalNotes?: string | null; shippingInCents?: number; submit?: boolean;
  items: Array<{ productId: string; quantity: number; unitCostInCents: number; taxPercent?: number }>;
}
export interface PoReceiveInput {
  requestId: string; acceptOver?: boolean; notes?: string;
  lines: Array<{ itemId: string; quantity: number; rejected?: number; lotNumber?: string; expirationDate?: string; unitCostInCents?: number }>;
}

const base = (s: string) => `/api/v1/stores/${s}/purchase-orders`;
export const purchaseOrdersApi = {
  list: (s: string, q: { status?: string; supplierId?: string; limit?: number; offset?: number } = {}): Promise<ApiResponse<{ orders: PoHead[]; total: number }>> => apiClient.get(`${base(s)}${buildQuery(q as Record<string, string | number>)}`),
  get: (s: string, id: string): Promise<ApiResponse<PoDetail>> => apiClient.get(`${base(s)}/${id}`),
  create: (s: string, b: PoInput): Promise<ApiResponse<PoDetail>> => apiClient.post(base(s), b),
  update: (s: string, id: string, b: PoInput): Promise<ApiResponse<PoDetail>> => apiClient.put(`${base(s)}/${id}`, b),
  submit: (s: string, id: string): Promise<ApiResponse<PoDetail>> => apiClient.post(`${base(s)}/${id}/submit`, {}),
  approve: (s: string, id: string): Promise<ApiResponse<PoDetail>> => apiClient.post(`${base(s)}/${id}/approve`, {}),
  reject: (s: string, id: string, reason: string): Promise<ApiResponse<PoDetail>> => apiClient.post(`${base(s)}/${id}/reject`, { reason }),
  send: (s: string, id: string, method = 'manual'): Promise<ApiResponse<PoDetail>> => apiClient.post(`${base(s)}/${id}/send`, { method }),
  cancel: (s: string, id: string, reason: string): Promise<ApiResponse<PoDetail>> => apiClient.post(`${base(s)}/${id}/cancel`, { reason }),
  receive: (s: string, id: string, b: PoReceiveInput): Promise<ApiResponse<PoDetail>> => apiClient.post(`${base(s)}/${id}/receive`, b),
  close: (s: string, id: string): Promise<ApiResponse<PoDetail>> => apiClient.post(`${base(s)}/${id}/close`, {}),
};
