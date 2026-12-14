import { apiClient } from './index';
import { buildQuery, type PaginationMeta } from './pagination';
import type { ApiResponse } from '@/types';

export interface ShiftRow {
  id: string;
  shiftNumber: string;
  cashierName: string | null;
  registerId: string | null;
  status: string;
  clockInTime: string | null;
  clockOutTime: string | null;
  transactionCount: number | null;
  totalSalesInCents: number | null;
  /** How the clock-in related to the schedule: scheduled, exempt, approved or unscheduled. Absent or null when the store has no shift rules. */
  scheduleStatus?: string | null;
}

export interface CashMovementTotals {
  payInInCents: number;
  payOutInCents: number;
  dropInCents: number;
}

export interface CashMovementRow {
  id: string;
  type: 'pay_in' | 'pay_out' | 'drop';
  amountInCents: number;
  reason: string;
  createdAt: string;
  createdByName: string | null;
}

export interface DrawerRow {
  id: string;
  sessionNumber: string;
  cashierName: string | null;
  registerId: string;
  currency: string;
  status: 'open' | 'closed' | 'reconciled' | string;
  openedAt: string;
  closedAt: string | null;
  openingFloat: string;
  expectedCash: string | null;
  actualCash: string | null;
  cashVariance: string | null;
  varianceExplanation: string | null;
  closingNotes: string | null;
  reviewNotes: string | null;
  /** A manager has to approve this drawer (counted further off than the store allows, or counted blind). Not sent to a blind cashier. */
  needsApproval?: boolean;
  transactionCount: number | null;
  /** Cash added, paid out or dropped to the safe during the session. */
  cashMovements?: CashMovementTotals;
  /** Sales that reached this drawer after it closed (offline sales that synced late). */
  metadata?: { lateSales?: { count: number; cashInCents: number } } | null;
}

export interface Paged<T> {
  data: T[];
  pagination: PaginationMeta;
}

const base = (storeId: string) => `/api/v1/stores/${storeId}`;

export const shiftApi = {
  listShifts: (storeId: string, params?: { page?: number; limit?: number; status?: string }): Promise<ApiResponse<Paged<ShiftRow>>> =>
    apiClient.get(`${base(storeId)}/shifts${buildQuery({ ...params })}`),

  listDrawers: (storeId: string, params?: { page?: number; limit?: number; status?: string; needsApproval?: boolean }): Promise<ApiResponse<Paged<DrawerRow>>> =>
    apiClient.get(`${base(storeId)}/cash-drawer${buildQuery({ ...params, needsApproval: params?.needsApproval ? '1' : undefined })}`),

  clockOut: (storeId: string, shiftId: string): Promise<ApiResponse<unknown>> =>
    apiClient.post(`${base(storeId)}/shifts/${shiftId}/clock-out`, {}),

  listMovements: (storeId: string, drawerId: string): Promise<ApiResponse<{ movements: CashMovementRow[] }>> =>
    apiClient.get(`${base(storeId)}/cash-drawer/${drawerId}/movements`),

  reviewDrawer: (storeId: string, id: string, notes?: string): Promise<ApiResponse<unknown>> =>
    apiClient.post(`${base(storeId)}/cash-drawer/${id}/review`, { notes }),
};
