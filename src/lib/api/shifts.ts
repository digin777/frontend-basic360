import { apiClient } from './index';
import { buildQuery, type PaginationMeta } from './pagination';
import type { ApiResponse } from '@/types';

export interface ShiftRow {
  id: string;
  cashierId: string;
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
  /** A wrong entry is voided, not deleted. It stays on the list but no longer counts. */
  voidedAt?: string | null;
  voidReason?: string | null;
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
  /** The drawer this one took over when the till changed hands. */
  handoffFromId?: string | null;
  transactionCount: number | null;
  /** Cash added, paid out or dropped to the safe during the session. */
  cashMovements?: CashMovementTotals;
  /** Sales that reached this drawer after it closed (offline sales that synced late). */
  metadata?: { lateSales?: { count: number; cashInCents: number } } | null;
}

// ---- Day-level cash-up (a store's drawers, safe drops and bank deposit for one business day)

export interface CashUpDrawer {
  id: string;
  sessionNumber: string;
  registerId: string;
  cashierName: string | null;
  status: string;
  needsApproval: boolean;
  openedAt: string;
  closedAt: string | null;
  openingFloatInCents: number;
  cashSalesInCents: number;
  cardInCents: number;
  otherInCents: number;
  payInInCents: number;
  payOutInCents: number;
  dropInCents: number;
  expectedCashInCents: number;
  countedCashInCents: number;
  cashVarianceInCents: number;
  transactionCount: number;
  currency: string;
  handoffFromId: string | null;
}

export interface CashUpTotals {
  drawers: number;
  openingFloatInCents: number;
  cashSalesInCents: number;
  cardInCents: number;
  otherInCents: number;
  payInInCents: number;
  payOutInCents: number;
  dropInCents: number;
  expectedCashInCents: number;
  countedCashInCents: number;
  cashVarianceInCents: number;
  transactionCount: number;
}

export interface CashUpRecord {
  id: string;
  date: string;
  status: 'closed' | 'reopened';
  currency: string;
  bankedInCents: number;
  floatKeptInCents: number;
  expectedBankingInCents: number;
  bankingVarianceInCents: number;
  depositReference: string | null;
  note: string | null;
  closedAt: string;
  reopenedAt: string | null;
  reopenReason: string | null;
  /** Drawers were opened or changed after this was closed. */
  stale: boolean;
  staleReasons: string[];
  totals: CashUpTotals;
  drawers: CashUpDrawer[];
}

export interface CashUpDay {
  date: string;
  timezone: string;
  currency: string | null;
  mixedCurrency: boolean;
  drawers: CashUpDrawer[];
  totals: CashUpTotals;
  blockers: { open: number; unapproved: number; none: boolean; unreviewed: number };
  canClose: boolean;
  suggested: { cashOnHandInCents: number; floatKeptInCents: number; expectedBankingInCents: number };
  cashUp: CashUpRecord | null;
  history: CashUpRecord[];
}

export type CashUpState = 'ready' | 'open_drawers' | 'needs_approval' | 'closed' | 'stale';

export interface CashUpListItem {
  date: string;
  state: CashUpState;
  drawers: number;
  openDrawers: number;
  unapproved: number;
  totals: CashUpTotals;
  bankedInCents: number | null;
  bankingVarianceInCents: number | null;
  closedAt: string | null;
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

  /** Takes back a wrong pay in, pay out or drop. Only while the drawer is open. */
  voidMovement: (storeId: string, drawerId: string, movementId: string, reason: string): Promise<ApiResponse<unknown>> =>
    apiClient.post(`${base(storeId)}/cash-drawer/${drawerId}/movements/${movementId}/void`, { reason }),

  /** Counts and closes this drawer and opens one for the next cashier with that count. `countedCash` is money, not cents. */
  handoff: (storeId: string, drawerId: string, body: { toUserId: string; countedCash: number; varianceExplanation?: string }): Promise<ApiResponse<unknown>> =>
    apiClient.post(`${base(storeId)}/cash-drawer/${drawerId}/handoff`, body),

  reviewDrawer: (storeId: string, id: string, notes?: string): Promise<ApiResponse<unknown>> =>
    apiClient.post(`${base(storeId)}/cash-drawer/${id}/review`, { notes }),
};

export const cashUpApi = {
  list: (storeId: string, params?: { from: string; to: string }): Promise<ApiResponse<{ days: CashUpListItem[] }>> =>
    apiClient.get(`${base(storeId)}/cash-up${buildQuery({ ...params })}`),

  day: (storeId: string, date: string): Promise<ApiResponse<CashUpDay>> =>
    apiClient.get(`${base(storeId)}/cash-up/day${buildQuery({ date })}`),

  /** `banked` and `floatKept` are money amounts (12.50), not cents. */
  close: (storeId: string, body: { date: string; banked: number; floatKept?: number; depositReference?: string; note?: string }): Promise<ApiResponse<CashUpRecord>> =>
    apiClient.post(`${base(storeId)}/cash-up`, body),

  reopen: (storeId: string, id: string, reason: string): Promise<ApiResponse<CashUpRecord>> =>
    apiClient.post(`${base(storeId)}/cash-up/${id}/reopen`, { reason }),
};
