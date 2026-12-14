import { apiClient } from './index';
import { buildQuery } from './pagination';
import type { ApiResponse } from '@/types';

export interface ShiftType {
  id: string;
  name: string;
  /** Store-local "HH:mm". An end at or before the start means the shift ends the next day. */
  startTime: string;
  endTime: string;
  color: string | null;
  isActive: boolean;
}

export interface PlannedShift {
  id: string;
  userId: string;
  userName: string;
  definitionId: string | null;
  name: string;
  /** Store-local date the shift starts on, "YYYY-MM-DD". */
  workDate: string;
  startsAt: string;
  endsAt: string;
  notes: string | null;
  /** Someone clocked in on it. */
  worked: boolean;
  /** Over, or already worked: it stays as a record. */
  locked: boolean;
  /** Set when the shift comes from a weekly repeating pattern. Adjusting its times detaches it from the pattern. */
  patternId?: string | null;
  /** A repeating shift the server is still saving (it has no real id yet): shown, but it cannot be edited for a moment. */
  pending?: boolean;
}

export interface RosterPerson {
  id: string;
  name: string;
  email: string;
  shiftExempt: boolean;
  isOwner: boolean;
}

export interface AssignBody {
  userIds: string[];
  from: string;
  to: string;
  weekdays?: number[];
  shiftTypeId?: string;
  startTime?: string;
  endTime?: string;
  name?: string;
  notes?: string;
  onConflict?: 'skip' | 'replace';
  dryRun?: boolean;
}

export interface AssignResult {
  dryRun: boolean;
  created: number;
  replaced: number;
  skipped: number;
  inThePast: number;
  conflicts: Array<{ userId: string; userName: string; date: string; reason: string }>;
}

export type RequestStatus = 'pending' | 'approved' | 'denied' | 'cancelled' | 'expired' | 'used';

export interface ClockInRequest {
  id: string;
  status: RequestStatus;
  reason: string | null;
  expiresAt: string;
  decidedAt: string | null;
  decisionNote: string | null;
  createdAt: string;
  /** Present on the approver's list. */
  userId?: string;
  userName?: string;
  userEmail?: string;
  /** Whether the signed-in person may answer this request (the store can name who decides). Absent on an older API. */
  canDecide?: boolean;
}

/** Who decides clock-in requests at a store. */
export interface ApproverSummary {
  /** 'managers': anyone holding "Approve clock-ins"; 'named': only the people listed (plus owners). */
  mode: 'managers' | 'named';
  /** Named people were chosen but none of them can approve right now, so managers can. */
  fallback: boolean;
  people: Array<{ id: string; name: string }>;
}

export interface ApproverCandidate {
  id: string;
  name: string;
  email: string;
  isOwner: boolean;
}

export interface ClockInCheck {
  enforcement: 'off' | 'on';
  outsideShift: 'block' | 'allow' | 'approval';
  /** free | exempt | scheduled | unscheduled | approved | blocked | needs_approval */
  state: string;
  allowed: boolean;
  timezone: string;
  shift: { id: string; name: string; startsAt: string; endsAt: string } | null;
  next: { id: string; name: string; startsAt: string; endsAt: string } | null;
  request: ClockInRequest | null;
}

/** What a store decides about clocking in. Stored in the store's settings as `shiftPolicy`. */
export interface ShiftPolicy {
  enforcement: 'off' | 'on';
  outsideShift: 'block' | 'allow' | 'approval';
  earlyMinutes: number;
  managersExempt: boolean;
  approvalMinutes: number;
  /** Who may decide out-of-shift requests. Empty: anyone with the Approve clock-ins permission. */
  approverIds: string[];
}

export const DEFAULT_SHIFT_POLICY: ShiftPolicy = { enforcement: 'off', outsideShift: 'block', earlyMinutes: 15, managersExempt: true, approvalMinutes: 15, approverIds: [] };

/** Whatever is stored (missing, partial, from an older version) as a complete policy. */
export function readShiftPolicy(settings: unknown): ShiftPolicy {
  const raw = (settings && typeof settings === 'object' ? (settings as Record<string, unknown>).shiftPolicy : undefined) as Record<string, unknown> | undefined;
  const r = raw && typeof raw === 'object' ? raw : {};
  const d = DEFAULT_SHIFT_POLICY;
  const num = (v: unknown, min: number, max: number, def: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : def);
  return {
    enforcement: r.enforcement === 'on' ? 'on' : 'off',
    outsideShift: r.outsideShift === 'allow' || r.outsideShift === 'approval' ? r.outsideShift : d.outsideShift,
    earlyMinutes: num(r.earlyMinutes, 0, 240, d.earlyMinutes),
    managersExempt: typeof r.managersExempt === 'boolean' ? r.managersExempt : d.managersExempt,
    approvalMinutes: num(r.approvalMinutes, 5, 240, d.approvalMinutes),
    approverIds: Array.isArray(r.approverIds) ? [...new Set(r.approverIds.filter((x): x is string => typeof x === 'string' && x.length > 0))] : [],
  };
}

/** One repeating shift: which week of the rotation (0-based), which weekday (0 = Sunday), and a shift type or custom times. */
export interface PatternSlotInput {
  week: number;
  weekday: number;
  shiftTypeId?: string;
  startTime?: string;
  endTime?: string;
  name?: string;
}

export interface PatternSlot {
  week: number;
  weekday: number;
  startTime: string;
  endTime: string;
  name: string;
  definitionId: string | null;
}

export interface WeeklyPattern {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  /** First and last day it repeats (store-local "YYYY-MM-DD"). No end date: repeats until stopped. */
  startDate: string;
  endDate: string | null;
  cycleWeeks: number;
  slots: PatternSlot[];
  notes: string | null;
  /** "Mon-Fri Day 09:00-17:00": ready to show. */
  summary: string;
  status: 'active' | 'upcoming' | 'ended';
  /** False when the person is deactivated or no longer works at this store: nothing is generated for them. */
  eligible: boolean;
  /** The template this follows (null: the person's own pattern), and whether the template has changed since. */
  templateId: string | null;
  templateName: string | null;
  templateOutOfDate: boolean;
}

/** A named weekly pattern that is applied to people. Editing it changes nobody until it is synced. */
export interface PatternTemplate {
  id: string;
  name: string;
  cycleWeeks: number;
  slots: PatternSlot[];
  notes: string | null;
  version: number;
  summary: string;
  /** People whose pattern follows it, and how many of them do not have its latest shifts yet. */
  people: number;
  outOfDate: number;
}
export interface TemplateBody { name: string; cycleWeeks: number; slots: PatternSlotInput[]; notes?: string }
export interface ApplyTemplateBody { people: Array<{ userId: string; startWeek: number }>; startDate: string; endDate?: string | null; notes?: string; dryRun?: boolean }
export interface TemplateSyncRow { patternId: string; userId: string; userName: string; status: 'updated' | 'unchanged' | 'skipped'; reason?: string; removed: number; generated: number; rotationRestarts: boolean }
export interface TemplateSyncResult { dryRun: boolean; effectiveFrom: string; templateVersion: number; results: TemplateSyncRow[]; updated: number; unchanged: number; skipped: number; truncated: boolean }

export interface CreatePatternBody {
  userIds: string[];
  startDate: string;
  endDate?: string | null;
  cycleWeeks: number;
  slots: PatternSlotInput[];
  notes?: string;
  dryRun?: boolean;
}

export interface CreatePatternResult {
  dryRun: boolean;
  created: number;
  /** Shifts the first weeks would hold. */
  upcoming: number;
  summary: string;
  /** Days left out because the person already has another shift then (a hand-planned shift wins). */
  blocked: Array<{ userId: string; userName: string; date: string }>;
  blockedCount: number;
}

export interface SkipBody { userIds: string[]; from: string; to: string; dryRun?: boolean }

/** Attendance report: planned vs worked, per person. */
export interface AttendanceTotals {
  plannedShifts: number;
  plannedMinutes: number;
  workedShifts: number;
  workedMinutes: number;
  missedShifts: number;
  lateShifts: number;
  lateMinutes: number;
  earlyLeaveShifts: number;
  earlyLeaveMinutes: number;
  overtimeMinutes: number;
  unscheduledShifts: number;
  unscheduledMinutes: number;
  upcomingShifts: number;
  noClockOut: number;
  /** Of the planned shifts that are over, the share the person turned up for. Null when none are over yet. */
  attendancePercent: number | null;
}
export interface AttendancePerson extends AttendanceTotals { userId: string; name: string }
export type AttendanceStatus = 'on_time' | 'late' | 'missed' | 'upcoming' | 'not_arrived' | 'in_progress' | 'unscheduled';
export interface AttendanceRow {
  date: string;
  userId: string;
  userName: string;
  status: AttendanceStatus;
  shift: { id: string; name: string; startsAt: string; endsAt: string } | null;
  clockIn: string | null;
  clockOut: string | null;
  workedMinutes: number;
  lateMinutes: number;
  earlyLeaveMinutes: number;
  overtimeMinutes: number;
  flags: Array<'late' | 'early_leave' | 'overtime' | 'no_clock_out'>;
  /** The worked shift(s) behind the row: one id means it can be corrected. Empty for a missed shift. */
  workedIds: string[];
  breakMinutes: number;
  /** Store-local "YYYY-MM-DDTHH:mm", ready for a date-time field. */
  clockInLocal: string | null;
  clockOutLocal: string | null;
  /** Inside a locked period: it cannot be corrected until the period is reopened. */
  locked: boolean;
}
export interface AttendanceLock { id: string; from: string; to: string; graceMinutes: number; lockedAt: string; lockedByName: string | null; note: string | null }
export interface AttendancePeriod {
  id: string;
  from: string;
  to: string;
  graceMinutes: number;
  note: string | null;
  lockedAt: string;
  lockedByName: string | null;
  active: boolean;
  unlockedAt?: string | null;
  unlockedByName?: string | null;
  unlockReason?: string | null;
}
export interface AttendanceCorrection {
  id: string;
  cashierShiftId: string;
  workDate: string;
  userId: string;
  userName: string;
  before: { clockIn: string; clockOut: string | null; breakMinutes: number };
  after: { clockIn: string; clockOut: string | null; breakMinutes: number };
  reason: string;
  correctedByName: string | null;
  createdAt: string;
}
export interface AttendanceRegisterCell { status: AttendanceStatus; workedMinutes: number; shifts: number; flags: string[] }
/** People down, days across, one cell per person per day (a day with nothing has no cell). */
export interface AttendanceRegister { days: string[]; people: Array<{ userId: string; name: string; cells: Record<string, AttendanceRegisterCell> }> }
export interface AttendanceReport {
  timezone: string;
  from: string;
  to: string;
  graceMinutes: number;
  generatedAt: string;
  people: AttendancePerson[];
  totals: AttendanceTotals;
  /** Only when one person was asked for. */
  rows: AttendanceRow[] | null;
  truncated: boolean;
  /** Locked periods that touch these days. */
  locks: AttendanceLock[];
  /** These are the figures stored when the period was locked, not a recalculation. */
  frozen: boolean;
  /** Only when the register was asked for. */
  register?: AttendanceRegister | null;
}

const base = (storeId: string) => `/api/v1/stores/${storeId}/shifts`;

export const shiftScheduleApi = {
  listTypes: (storeId: string): Promise<ApiResponse<{ shiftTypes: ShiftType[] }>> => apiClient.get(`${base(storeId)}/types`),
  createType: (storeId: string, body: { name: string; startTime: string; endTime: string; color?: string }): Promise<ApiResponse<{ shiftType: ShiftType }>> =>
    apiClient.post(`${base(storeId)}/types`, body),
  updateType: (
    storeId: string,
    id: string,
    body: { name?: string; startTime?: string; endTime?: string; color?: string | null; isActive?: boolean; applyToFuture?: boolean },
  ): Promise<ApiResponse<{ shiftType: ShiftType; updatedAssignments: number }>> => apiClient.put(`${base(storeId)}/types/${id}`, body),
  deleteType: (storeId: string, id: string): Promise<ApiResponse<unknown>> => apiClient.delete(`${base(storeId)}/types/${id}`),

  staff: (storeId: string): Promise<ApiResponse<{ staff: RosterPerson[] }>> => apiClient.get(`${base(storeId)}/schedule/staff`),
  roster: (storeId: string, from: string, to: string, userId?: string): Promise<ApiResponse<{ assignments: PlannedShift[] }>> =>
    apiClient.get(`${base(storeId)}/schedule${buildQuery({ from, to, userId })}`),
  assign: (storeId: string, body: AssignBody): Promise<ApiResponse<AssignResult>> => apiClient.post(`${base(storeId)}/schedule/assign`, body),
  clear: (storeId: string, body: { userIds: string[]; from: string; to: string; dryRun?: boolean }): Promise<ApiResponse<{ removed: number; kept: number; dryRun: boolean }>> =>
    apiClient.post(`${base(storeId)}/schedule/clear`, body),
  updateShift: (storeId: string, id: string, body: { shiftTypeId?: string; startTime?: string; endTime?: string; name?: string; notes?: string | null }): Promise<ApiResponse<unknown>> =>
    apiClient.put(`${base(storeId)}/schedule/${id}`, body),
  removeShift: (storeId: string, id: string): Promise<ApiResponse<unknown>> => apiClient.delete(`${base(storeId)}/schedule/${id}`),

  // Weekly repeating schedules, and days that are left out of them (leave, holidays).
  patterns: (storeId: string, opts: { userId?: string; includeEnded?: boolean } = {}): Promise<ApiResponse<{ patterns: WeeklyPattern[] }>> =>
    apiClient.get(`${base(storeId)}/schedule/patterns${buildQuery({ userId: opts.userId, includeEnded: opts.includeEnded ? 'true' : undefined })}`),
  createPattern: (storeId: string, body: CreatePatternBody): Promise<ApiResponse<CreatePatternResult>> => apiClient.post(`${base(storeId)}/schedule/patterns`, body),
  updatePattern: (
    storeId: string,
    id: string,
    body: { slots?: PatternSlotInput[]; cycleWeeks?: number; endDate?: string | null; notes?: string | null; effectiveFrom?: string },
  ): Promise<ApiResponse<{ removed: number; generated: number; effectiveFrom: string | null }>> => apiClient.put(`${base(storeId)}/schedule/patterns/${id}`, body),
  stopPattern: (storeId: string, id: string, from?: string): Promise<ApiResponse<{ removed: number; deleted: boolean; endDate: string | null }>> =>
    apiClient.delete(`${base(storeId)}/schedule/patterns/${id}${buildQuery({ from })}`),
  templates: (storeId: string): Promise<ApiResponse<{ templates: PatternTemplate[] }>> => apiClient.get(`${base(storeId)}/schedule/templates`),
  createTemplate: (storeId: string, body: TemplateBody): Promise<ApiResponse<{ template: PatternTemplate }>> => apiClient.post(`${base(storeId)}/schedule/templates`, body),
  updateTemplate: (storeId: string, id: string, body: Partial<TemplateBody> & { notes?: string | null }): Promise<ApiResponse<{ template: PatternTemplate }>> =>
    apiClient.put(`${base(storeId)}/schedule/templates/${id}`, body),
  deleteTemplate: (storeId: string, id: string): Promise<ApiResponse<{ detached: number }>> => apiClient.delete(`${base(storeId)}/schedule/templates/${id}`),
  applyTemplate: (storeId: string, id: string, body: ApplyTemplateBody): Promise<ApiResponse<CreatePatternResult>> => apiClient.post(`${base(storeId)}/schedule/templates/${id}/apply`, body),
  syncTemplate: (storeId: string, id: string, body: { effectiveFrom?: string; userIds?: string[]; dryRun?: boolean }): Promise<ApiResponse<TemplateSyncResult>> =>
    apiClient.post(`${base(storeId)}/schedule/templates/${id}/sync`, body),
  skipDays: (storeId: string, body: SkipBody): Promise<ApiResponse<{ dryRun: boolean; days: number; people: number; removedShifts: number }>> =>
    apiClient.post(`${base(storeId)}/schedule/skips`, body),
  restoreDays: (storeId: string, body: SkipBody): Promise<ApiResponse<{ dryRun: boolean; restoredDays: number; restoredShifts: number }>> =>
    apiClient.post(`${base(storeId)}/schedule/skips/restore`, body),
  listSkips: (storeId: string, from: string, to: string, userId?: string): Promise<ApiResponse<{ skips: Array<{ userId: string; userName: string; date: string }> }>> =>
    apiClient.get(`${base(storeId)}/schedule/skips${buildQuery({ from, to, userId })}`),

  attendance: (storeId: string, q: { from: string; to: string; userId?: string; graceMinutes?: number; register?: boolean }): Promise<ApiResponse<AttendanceReport>> =>
    apiClient.get(`${base(storeId)}/reports/attendance${buildQuery({ from: q.from, to: q.to, userId: q.userId, graceMinutes: q.graceMinutes, register: q.register ? '1' : undefined })}`),

  correct: (storeId: string, body: { workedId: string; clockIn?: string; clockOut?: string; breakMinutes?: number; reason: string }): Promise<ApiResponse<unknown>> =>
    apiClient.post(`${base(storeId)}/reports/corrections`, body),
  corrections: (storeId: string, q: { from: string; to: string; userId?: string }): Promise<ApiResponse<{ corrections: AttendanceCorrection[] }>> =>
    apiClient.get(`${base(storeId)}/reports/corrections${buildQuery({ from: q.from, to: q.to, userId: q.userId })}`),
  periods: (storeId: string): Promise<ApiResponse<{ periods: AttendancePeriod[] }>> => apiClient.get(`${base(storeId)}/reports/periods`),
  lockPeriod: (storeId: string, body: { from: string; to: string; graceMinutes: number; note?: string }): Promise<ApiResponse<AttendancePeriod>> =>
    apiClient.post(`${base(storeId)}/reports/periods`, body),
  unlockPeriod: (storeId: string, id: string, reason: string): Promise<ApiResponse<AttendancePeriod>> => apiClient.post(`${base(storeId)}/reports/periods/${id}/unlock`, { reason }),

  /** The people a store could name to approve clock-ins (needs the permission to edit the store). */
  approvers: (storeId: string): Promise<ApiResponse<{ people: ApproverCandidate[] }>> => apiClient.get(`${base(storeId)}/schedule/approvers`),
  listRequests: (storeId: string, status?: RequestStatus): Promise<ApiResponse<{ requests: ClockInRequest[]; approvers?: ApproverSummary }>> =>
    apiClient.get(`${base(storeId)}/clock-in-requests${buildQuery({ status })}`),
  approve: (storeId: string, id: string, note?: string): Promise<ApiResponse<unknown>> => apiClient.post(`${base(storeId)}/clock-in-requests/${id}/approve`, { note }),
  deny: (storeId: string, id: string, note?: string): Promise<ApiResponse<unknown>> => apiClient.post(`${base(storeId)}/clock-in-requests/${id}/deny`, { note }),
};
