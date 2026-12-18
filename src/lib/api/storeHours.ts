import { apiClient } from './index';
import type { ApiResponse } from '@/types';

export interface HoursRange { open: string; close: string }
export type HoursKind = 'closed' | 'special';

export interface HoursException {
  id: string; startDate: string; endDate: string; kind: HoursKind; ranges: HoursRange[]; name: string | null; note: string | null;
  days: number; /** Finished entries are history and cannot be changed. */ locked: boolean; createdAt: string; updatedAt: string;
}

/** What a change did, or would do, to the planned shifts. */
export interface RosterEffect {
  removed: number;
  kept: { manual: number; started: number; worked: number; repeating: number };
  regenerated: number;
  /** Planned shifts on special-hours days that start or end outside the open periods. They are left as they are; this is only a warning. */
  outside?: { count: number; examples: Array<{ date: string; from: string; to: string }> };
}

export interface ExceptionInput {
  startDate: string; endDate?: string; kind: HoursKind; ranges?: HoursRange[]; name?: string | null; note?: string | null;
  repeating?: 'remove' | 'keep'; dryRun?: boolean;
}

export interface ResolvedDay {
  date: string; weekday: number; status: 'closed' | 'open' | 'unknown'; source: 'exception' | 'weekly' | 'none';
  ranges: HoursRange[]; name: string | null; note: string | null; exceptionId: string | null;
}

/** Today as the store sees it, as carried by the shift endpoints used by the tills. */
export interface StoreDay { date: string; status: ResolvedDay['status']; source: ResolvedDay['source']; name: string | null; note: string | null; ranges: HoursRange[] }

const base = (s: string) => `/api/v1/stores/${s}/hours`;
const q = (o: Record<string, string | number | undefined>) => {
  const p = Object.entries(o).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&');
  return p ? `?${p}` : '';
};

export const storeHoursApi = {
  list: (s: string, o: { scope?: 'upcoming' | 'past' | 'all'; limit?: number; offset?: number } = {}): Promise<ApiResponse<{ exceptions: HoursException[]; total: number; today: string; timezone: string }>> =>
    apiClient.get(`${base(s)}/exceptions${q(o)}`),
  create: (s: string, b: ExceptionInput & { repeatYears?: number }): Promise<ApiResponse<{
    dryRun: boolean; created: HoursException[]; skipped: Array<{ startDate: string; endDate: string; reason: string }>; roster: RosterEffect;
  }>> => apiClient.post(`${base(s)}/exceptions`, b),
  update: (s: string, id: string, b: ExceptionInput): Promise<ApiResponse<{ dryRun: boolean; entry: HoursException; roster: RosterEffect }>> =>
    apiClient.put(`${base(s)}/exceptions/${id}`, b),
  remove: (s: string, id: string): Promise<ApiResponse<{ removed: boolean; roster: RosterEffect }>> => apiClient.delete(`${base(s)}/exceptions/${id}`),
  calendar: (s: string, from: string, to: string): Promise<ApiResponse<{ timezone: string; today: string; days: ResolvedDay[] }>> =>
    apiClient.get(`${base(s)}/calendar${q({ from, to })}`),
  today: (s: string): Promise<ApiResponse<{ timezone: string; day: ResolvedDay }>> => apiClient.get(`${base(s)}/today`),
};
