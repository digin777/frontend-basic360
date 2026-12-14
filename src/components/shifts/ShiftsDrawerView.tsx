'use client';

import { useCallback, useEffect, useState } from 'react';
import { BarChart3, CalendarDays, Clock, Landmark, Repeat, ShieldCheck, Timer, Wallet } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { TableSkeleton } from '@/components/ui/Loading';
import { useToast } from '@/components/ui/Toast';
import { useCanManage } from '@/hooks/useCanManage';
import { ApprovalsPanel } from '@/components/shifts/ApprovalsPanel';
import { AttendancePanel } from '@/components/shifts/AttendancePanel';
import { CashUpPanel } from '@/components/shifts/CashUpPanel';
import { OpenDrawerDialog } from '@/components/shifts/OpenDrawerDialog';
import { PatternsPanel } from '@/components/shifts/PatternsPanel';
import { SchedulePanel } from '@/components/shifts/SchedulePanel';
import { ShiftTypesPanel } from '@/components/shifts/ShiftTypesPanel';
import { formatMoney } from '@/lib/currency';
import { getErrorMessage } from '@/lib/api/index';
import { shiftApi, type CashMovementRow, type DrawerRow, type ShiftRow } from '@/lib/api/shifts';
import { shiftScheduleApi } from '@/lib/api/shiftSchedule';
import type { PaginationMeta } from '@/lib/api/pagination';

const PAGE_SIZE = 20;
const TH = 'px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500';

const SHIFT_STATUS: Record<string, { label: string; variant: BadgeVariant }> = {
  active: { label: 'On shift', variant: 'success' },
  completed: { label: 'Completed', variant: 'default' },
};
const DRAWER_STATUS: Record<string, { label: string; variant: BadgeVariant }> = {
  open: { label: 'Open', variant: 'success' },
  closed: { label: 'Needs review', variant: 'warning' },
  reconciled: { label: 'Reconciled', variant: 'info' },
};

// Only the cases a manager may want to look at: normal scheduled or exempt shifts stay unmarked.
const SCHEDULE_FLAG: Record<string, { label: string; variant: BadgeVariant }> = {
  unscheduled: { label: 'Outside schedule', variant: 'warning' },
  approved: { label: 'Approved clock-in', variant: 'info' },
};

const dateTime = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString(undefined, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '—';

const duration = (from: string | null, to: string | null) => {
  if (!from) return '—';
  const mins = Math.max(0, Math.round(((to ? new Date(to) : new Date()).getTime() - new Date(from).getTime()) / 60000));
  return `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m`;
};

/**
 * Cash drawer and shifts are two sidebar entries that share this view: `drawer` shows the cash drawers and the day cash-up,
 * `shifts` shows who worked, the roster, attendance, shift types and clock-in approvals.
 */
export type ShiftsSection = 'drawer' | 'shifts';

export function ShiftsDrawerView({ storeId, section }: { storeId: string; section: ShiftsSection }) {
  const { success, error: showError } = useToast();
  const canManage = useCanManage('shifts.review');
  const canPlan = useCanManage('shifts.schedule');
  const canApprove = useCanManage('shifts.approve');
  const canCloseDays = useCanManage('shifts.close');
  // Planning is for people who plan; reading the roster is also open to those who review shifts.
  const canSeeRoster = canPlan || canManage;

  type Tab = 'shifts' | 'drawers' | 'cashup' | 'schedule' | 'patterns' | 'attendance' | 'types' | 'approvals';
  const [tab, setTab] = useState<Tab>(section === 'drawer' ? 'drawers' : 'shifts');
  const [pending, setPending] = useState(0);
  const [rosterVersion, setRosterVersion] = useState(0);
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [shifts, setShifts] = useState<ShiftRow[]>([]);
  const [drawers, setDrawers] = useState<DrawerRow[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>();
  const [reviewing, setReviewing] = useState<DrawerRow | null>(null);
  // The open drawer being managed is looked up in the list on every render, so its figures stay as fresh as the list.
  const [managingId, setManagingId] = useState<string | null>(null);
  const [movements, setMovements] = useState<CashMovementRow[]>([]);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const listTab = tab === 'shifts' || tab === 'drawers';

  const load = useCallback(async (silent = false) => {
    if (!listTab) { setIsLoading(false); return; }
    if (!silent) setIsLoading(true);
    try {
      if (tab === 'shifts') {
        const res = await shiftApi.listShifts(storeId, { page, limit: PAGE_SIZE, status: status || undefined });
        setShifts(res.data?.data ?? []);
        setPagination(res.data?.pagination);
      } else {
        // "Needs approval" is closed drawers a manager must sign off (counted further off than the store allows).
        const res = await shiftApi.listDrawers(storeId, status === 'approval' ? { page, limit: PAGE_SIZE, needsApproval: true } : { page, limit: PAGE_SIZE, status: status || undefined });
        setDrawers(res.data?.data ?? []);
        setPagination(res.data?.pagination);
      }
    } catch (err) {
      if (!silent) showError('Failed to load', getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, [storeId, tab, listTab, page, status, showError]);

  useEffect(() => {
    void load();
  }, [load]);

  // The cash that moved in or out of the drawer being reviewed (pay ins, pay outs, drops).
  useEffect(() => {
    setMovements([]);
    if (!reviewing) return;
    let live = true;
    shiftApi.listMovements(storeId, reviewing.id).then((r) => { if (live) setMovements(r.data?.movements ?? []); }).catch(() => undefined);
    return () => { live = false; };
  }, [reviewing, storeId]);

  // While drawers are open the expected amount changes with every cash sale, so keep the table fresh.
  const hasOpenDrawer = tab === 'drawers' && drawers.some((d) => d.status === 'open');
  useEffect(() => {
    if (!hasOpenDrawer) return;
    const timer = setInterval(() => { if (document.visibilityState === 'visible') void load(true); }, 30_000);
    return () => clearInterval(timer);
  }, [hasOpenDrawer, load]);

  // Keep the "waiting" count on the Approvals tab current from any tab, so a manager notices a request without opening it.
  useEffect(() => {
    if (section !== 'shifts' || !canApprove || tab === 'approvals') return;
    let live = true;
    const poll = async () => {
      try {
        const res = await shiftScheduleApi.listRequests(storeId, 'pending');
        if (live) setPending(res.data?.requests.length ?? 0);
      } catch { /* the badge is a convenience: stay quiet */ }
    };
    void poll();
    const t = setInterval(() => { if (document.visibilityState === 'visible') void poll(); }, 30_000);
    return () => { live = false; clearInterval(t); };
  }, [section, canApprove, tab, storeId]);

  const switchTab = (t: Tab) => {
    setTab(t);
    setStatus('');
    setPage(1);
  };

  const submitReview = async () => {
    if (!reviewing) return;
    setBusy(true);
    try {
      await shiftApi.reviewDrawer(storeId, reviewing.id, notes.trim() || undefined);
      success('Drawer reviewed', `${reviewing.sessionNumber} is reconciled`);
      setReviewing(null);
      setNotes('');
      await load();
    } catch (err) {
      showError('Review failed', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const forceClockOut = async (s: ShiftRow) => {
    setBusy(true);
    try {
      await shiftApi.clockOut(storeId, s.id);
      success('Clocked out', `${s.cashierName ?? 'Cashier'} was clocked out`);
      await load();
    } catch (err) {
      showError('Could not clock out', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const tabBtn = (t: Tab, label: string, Icon: typeof Clock, count = 0) => (
    <button
      type="button"
      onClick={() => switchTab(t)}
      className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
        tab === t
          ? 'bg-primary-50 text-primary-700 dark:bg-primary-500/10 dark:text-primary-300'
          : 'text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800'
      }`}
    >
      <Icon className="h-4 w-4" />
      {label}
      {count > 0 && <span className="ml-1 rounded-full bg-warning-500 px-1.5 text-xs font-semibold text-white" aria-label={`${count} waiting`}>{count}</span>}
    </button>
  );

  const empty = (msg: string) => <div className="p-12 text-center text-sm text-neutral-500">{msg}</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">{section === 'drawer' ? 'Cash drawer' : 'Shifts'}</h1>
        <p className="text-sm text-neutral-500 mt-1">
          {section === 'drawer'
            ? `Drawer counts, differences and the day's cash-up. ${canManage ? 'Review closed drawers to reconcile them.' : 'You can see your own drawers.'}`
            : `Who worked, the roster and attendance. ${canManage ? '' : 'You can see your own shifts.'}`}
        </p>
      </div>

      <Card>
        <CardContent>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {section === 'drawer' && tabBtn('drawers', 'Cash drawers', Wallet)}
              {section === 'drawer' && (canManage || canCloseDays) && tabBtn('cashup', 'Cash-up', Landmark)}
              {section === 'shifts' && tabBtn('shifts', 'Worked shifts', Clock)}
              {section === 'shifts' && canSeeRoster && tabBtn('schedule', 'Schedule', CalendarDays)}
              {section === 'shifts' && canSeeRoster && tabBtn('patterns', 'Weekly patterns', Repeat)}
              {section === 'shifts' && canSeeRoster && tabBtn('attendance', 'Attendance', BarChart3)}
              {section === 'shifts' && canSeeRoster && tabBtn('types', 'Shift types', Timer)}
              {section === 'shifts' && canApprove && tabBtn('approvals', 'Approvals', ShieldCheck, pending)}
            </div>
            {listTab && <div className="sm:w-48">
              <Select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
                <option value="">All statuses</option>
                {tab === 'shifts' ? (
                  <>
                    <option value="active">On shift</option>
                    <option value="completed">Completed</option>
                  </>
                ) : (
                  <>
                    <option value="open">Open</option>
                    <option value="closed">Needs review</option>
                    <option value="approval">Needs approval</option>
                    <option value="reconciled">Reconciled</option>
                  </>
                )}
              </Select>
            </div>}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {tab === 'schedule' ? (
            <SchedulePanel storeId={storeId} canPlan={canPlan} refreshKey={rosterVersion} />
          ) : tab === 'patterns' ? (
            <PatternsPanel storeId={storeId} canManage={canPlan} refreshKey={rosterVersion} onChanged={() => setRosterVersion((v) => v + 1)} />
          ) : tab === 'cashup' ? (
            <CashUpPanel storeId={storeId} canClose={canCloseDays} refreshKey={rosterVersion} />
          ) : tab === 'attendance' ? (
            <AttendancePanel storeId={storeId} refreshKey={rosterVersion} />
          ) : tab === 'types' ? (
            <ShiftTypesPanel storeId={storeId} canManage={canPlan} onChanged={() => setRosterVersion((v) => v + 1)} />
          ) : tab === 'approvals' ? (
            <ApprovalsPanel storeId={storeId} onPendingChange={setPending} />
          ) : isLoading ? (
            <div className="p-6"><TableSkeleton rows={5} columns={6} /></div>
          ) : tab === 'shifts' ? (
            shifts.length === 0 ? empty('No shifts yet. They appear when cashiers clock in at the POS.') : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-neutral-200 dark:border-neutral-700">
                      <th className={TH}>Shift</th>
                      <th className={TH}>Cashier</th>
                      <th className={`${TH} hidden md:table-cell`}>Clock in</th>
                      <th className={`${TH} hidden md:table-cell`}>Duration</th>
                      <th className={TH}>Status</th>
                      {canManage && <th className={`${TH} text-right`}>Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
                    {shifts.map((s) => {
                      const st = SHIFT_STATUS[s.status] ?? { label: s.status, variant: 'default' as BadgeVariant };
                      return (
                        <tr key={s.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
                          <td className="px-6 py-4">
                            <p className="font-medium text-neutral-900 dark:text-white">{s.shiftNumber}</p>
                            <p className="text-xs text-neutral-500">{s.registerId ?? 'No register'}</p>
                          </td>
                          <td className="px-6 py-4 text-sm text-neutral-700 dark:text-neutral-300">{s.cashierName ?? '—'}</td>
                          <td className="px-6 py-4 text-sm text-neutral-500 hidden md:table-cell">{dateTime(s.clockInTime)}</td>
                          <td className="px-6 py-4 text-sm text-neutral-500 hidden md:table-cell">{duration(s.clockInTime, s.clockOutTime)}</td>
                          <td className="px-6 py-4">
                            <div className="flex flex-wrap gap-1">
                              <Badge variant={st.variant} size="sm">{st.label}</Badge>
                              {s.scheduleStatus && SCHEDULE_FLAG[s.scheduleStatus] && (
                                <Badge variant={SCHEDULE_FLAG[s.scheduleStatus].variant} size="sm">{SCHEDULE_FLAG[s.scheduleStatus].label}</Badge>
                              )}
                            </div>
                          </td>
                          {canManage && (
                            <td className="px-6 py-4 text-right">
                              {s.status === 'active' && (
                                <Button variant="outline" size="sm" disabled={busy} onClick={() => forceClockOut(s)}>Clock out</Button>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          ) : drawers.length === 0 ? empty('No cash drawer sessions yet.') : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-neutral-700">
                    <th className={TH}>Session</th>
                    <th className={TH}>Cashier</th>
                    <th className={`${TH} hidden md:table-cell`}>Opened</th>
                    <th className={`${TH} text-right`}>Expected</th>
                    <th className={`${TH} text-right hidden lg:table-cell`}>Counted</th>
                    <th className={`${TH} text-right`}>Variance</th>
                    <th className={TH}>Status</th>
                    {canManage && <th className={`${TH} text-right`}>Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
                  {drawers.map((d) => {
                    const st = DRAWER_STATUS[d.status] ?? { label: d.status, variant: 'default' as BadgeVariant };
                    const variance = d.cashVariance === null ? null : Number(d.cashVariance);
                    return (
                      <tr key={d.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
                        <td className="px-6 py-4">
                          <p className="font-medium text-neutral-900 dark:text-white">{d.sessionNumber}</p>
                          <p className="text-xs text-neutral-500">{d.registerId} · float {formatMoney(d.openingFloat, d.currency)}</p>
                          {d.handoffFromId && <p className="text-xs text-info-600">Took over from {drawers.find((x) => x.id === d.handoffFromId)?.sessionNumber ?? 'an earlier drawer'}</p>}
                        </td>
                        <td className="px-6 py-4 text-sm text-neutral-700 dark:text-neutral-300">{d.cashierName ?? '—'}</td>
                        <td className="px-6 py-4 text-sm text-neutral-500 hidden md:table-cell">{dateTime(d.openedAt)}</td>
                        <td className="px-6 py-4 text-right text-sm tabular-nums">
                          {d.expectedCash !== null ? formatMoney(d.expectedCash, d.currency) : '—'}
                          {d.status === 'open' && d.expectedCash !== null && <span className="block text-xs text-success-600">in drawer now</span>}
                        </td>
                        <td className="px-6 py-4 text-right text-sm tabular-nums hidden lg:table-cell">{d.actualCash !== null ? formatMoney(d.actualCash, d.currency) : '—'}</td>
                        <td className={`px-6 py-4 text-right text-sm tabular-nums font-medium ${variance === null || variance === 0 ? 'text-neutral-500' : variance < 0 ? 'text-error-600' : 'text-warning-600'}`}>
                          {variance === null ? '—' : formatMoney(variance, d.currency)}
                        </td>
                        <td className="px-6 py-4">{d.status === 'closed' && d.needsApproval ? <Badge variant="error" size="sm">Needs approval</Badge> : <Badge variant={st.variant} size="sm">{st.label}</Badge>}</td>
                        {canManage && (
                          <td className="px-6 py-4 text-right">
                            {d.status === 'closed' && (
                              <Button variant="outline" size="sm" onClick={() => { setReviewing(d); setNotes(''); }}>{d.needsApproval ? 'Approve' : 'Review'}</Button>
                            )}
                            {d.status === 'open' && (
                              <Button variant="outline" size="sm" onClick={() => setManagingId(d.id)}>Manage</Button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {listTab && <Pagination pagination={pagination} onPageChange={setPage} />}
        </CardContent>
      </Card>

      <OpenDrawerDialog storeId={storeId} drawer={drawers.find((d) => d.id === managingId) ?? null} onClose={() => setManagingId(null)} onChanged={() => void load()} />

      <Modal
        isOpen={!!reviewing}
        onClose={() => setReviewing(null)}
        title={reviewing?.needsApproval ? 'Approve cash drawer' : 'Review cash drawer'}
        description={reviewing ? `${reviewing.sessionNumber} · ${reviewing.cashierName ?? 'Cashier'}` : undefined}
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setReviewing(null)} disabled={busy}>Cancel</Button>
            <Button onClick={submitReview} disabled={busy || (!!reviewing?.needsApproval && notes.trim().length < 5)}>{busy ? 'Saving…' : reviewing?.needsApproval ? 'Approve drawer' : 'Mark reconciled'}</Button>
          </div>
        }
      >
        {reviewing && (
          <div className="space-y-4 text-sm">
            {reviewing.needsApproval && (
              <p role="alert" className="rounded-xl bg-error-50 dark:bg-error-500/10 px-4 py-3 text-error-600">
                This drawer was counted further off than this store allows{reviewing.cashierName ? `, by ${reviewing.cashierName}` : ''}. Check the count, then write why you accept it. Someone other than the cashier has to approve it.
              </p>
            )}
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
              <dt className="text-neutral-500">Expected cash</dt>
              <dd className="text-right tabular-nums">{formatMoney(reviewing.expectedCash ?? 0, reviewing.currency)}</dd>
              {reviewing.cashMovements && reviewing.cashMovements.payInInCents > 0 && (<><dt className="text-neutral-500">Cash added (pay in)</dt><dd className="text-right tabular-nums">+{formatMoney((reviewing.cashMovements.payInInCents / 100).toFixed(2), reviewing.currency)}</dd></>)}
              {reviewing.cashMovements && reviewing.cashMovements.payOutInCents > 0 && (<><dt className="text-neutral-500">Paid out</dt><dd className="text-right tabular-nums">−{formatMoney((reviewing.cashMovements.payOutInCents / 100).toFixed(2), reviewing.currency)}</dd></>)}
              {reviewing.cashMovements && reviewing.cashMovements.dropInCents > 0 && (<><dt className="text-neutral-500">Dropped to safe</dt><dd className="text-right tabular-nums">−{formatMoney((reviewing.cashMovements.dropInCents / 100).toFixed(2), reviewing.currency)}</dd></>)}
              <dt className="text-neutral-500">Counted cash</dt>
              <dd className="text-right tabular-nums">{formatMoney(reviewing.actualCash ?? 0, reviewing.currency)}</dd>
              <dt className="text-neutral-500">Variance</dt>
              <dd className="text-right tabular-nums font-semibold">{formatMoney(reviewing.cashVariance ?? 0, reviewing.currency)}</dd>
              <dt className="text-neutral-500">Sales</dt>
              <dd className="text-right">{reviewing.transactionCount ?? 0}</dd>
            </dl>
            {reviewing.metadata?.lateSales && reviewing.metadata.lateSales.count > 0 && (
              <p className="rounded-xl bg-warning-50 dark:bg-warning-500/10 px-4 py-3 text-warning-800 dark:text-warning-200">
                <span className="font-medium">{reviewing.metadata.lateSales.count} sale{reviewing.metadata.lateSales.count === 1 ? '' : 's'} synced after this drawer closed</span>
                {reviewing.metadata.lateSales.cashInCents > 0
                  ? ` (${formatMoney((reviewing.metadata.lateSales.cashInCents / 100).toFixed(2), reviewing.currency)} in cash). The expected cash above does not include ${reviewing.metadata.lateSales.count === 1 ? 'it' : 'them'}, so the variance may be off by that amount.`
                  : '. They were not paid in cash, so the cash variance is not affected.'}
              </p>
            )}
            {movements.length > 0 && (
              <div>
                <p className="text-xs font-medium text-neutral-500 mb-1">Cash in and out</p>
                <ul className="divide-y divide-neutral-100 dark:divide-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-700">
                  {movements.map((m) => (
                    <li key={m.id} className="px-3 py-2">
                      <div className="flex items-start justify-between gap-3">
                        <span className={m.voidedAt ? 'text-neutral-400 line-through' : ''}>
                          <span className="font-medium">{m.type === 'pay_in' ? 'Pay in' : m.type === 'pay_out' ? 'Pay out' : 'Drop to safe'}</span>
                          <span className="block text-xs">{m.reason} · {m.createdByName ?? '—'} · {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </span>
                        <span className={`tabular-nums ${m.voidedAt ? 'text-neutral-400 line-through' : ''}`}>{m.type === 'pay_in' ? '+' : '−'}{formatMoney((m.amountInCents / 100).toFixed(2), reviewing.currency)}</span>
                      </div>
                      {m.voidedAt && <p className="text-xs text-neutral-500 mt-1">Voided: {m.voidReason}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {reviewing.varianceExplanation && (
              <p className="rounded-xl bg-neutral-50 dark:bg-neutral-800 px-4 py-3 text-neutral-600 dark:text-neutral-300">
                <span className="font-medium">Cashier note:</span> {reviewing.varianceExplanation}
              </p>
            )}
            <div>
              <label htmlFor="review-notes" className="block text-xs font-medium text-neutral-500 mb-1">{reviewing.needsApproval ? 'Why you approve it (required, at least 5 characters)' : 'Review notes (optional)'}</label>
              <textarea
                id="review-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm text-neutral-900 dark:text-white"
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
