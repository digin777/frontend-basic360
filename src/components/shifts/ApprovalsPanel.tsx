'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { TableSkeleton } from '@/components/ui/Loading';
import { useToast } from '@/components/ui/Toast';
import { getErrorMessage } from '@/lib/api/index';
import { shiftScheduleApi, type ApproverSummary, type ClockInRequest, type RequestStatus } from '@/lib/api/shiftSchedule';

const TH = 'px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500';
const STATUS: Record<RequestStatus, { label: string; variant: BadgeVariant }> = {
  pending: { label: 'Waiting', variant: 'warning' },
  approved: { label: 'Approved', variant: 'success' },
  used: { label: 'Used', variant: 'info' },
  denied: { label: 'Denied', variant: 'error' },
  cancelled: { label: 'Cancelled', variant: 'default' },
  expired: { label: 'Expired', variant: 'default' },
};
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');

/** Clock-in requests from staff who tried to start a shift they are not scheduled for. Managers approve or deny here. */
export function ApprovalsPanel({ storeId, onPendingChange }: { storeId: string; onPendingChange?: (n: number) => void }) {
  const { success, error: showError } = useToast();
  const [status, setStatus] = useState<RequestStatus | ''>('pending');
  const [rows, setRows] = useState<ClockInRequest[]>([]);
  const [approvers, setApprovers] = useState<ApproverSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [deciding, setDeciding] = useState<{ req: ClockInRequest; approve: boolean } | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await shiftScheduleApi.listRequests(storeId, status || undefined);
      const list = res.data?.requests ?? [];
      setRows(list);
      setApprovers(res.data?.approvers ?? null);
      if (status === 'pending') onPendingChange?.(list.length);
    } catch (err) {
      if (!silent) showError('Could not load requests', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [storeId, status, onPendingChange, showError]);
  useEffect(() => { void load(); }, [load]);

  // Someone is waiting at a till: keep the queue fresh while this tab is open and visible.
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible') void load(true); }, 10_000);
    return () => clearInterval(t);
  }, [load]);

  const decide = async () => {
    if (!deciding) return;
    setBusy(true);
    try {
      const { req, approve } = deciding;
      if (approve) await shiftScheduleApi.approve(storeId, req.id, note.trim() || undefined);
      else await shiftScheduleApi.deny(storeId, req.id, note.trim() || undefined);
      success(approve ? 'Approved' : 'Denied', `${req.userName ?? 'The request'} ${approve ? 'can now clock in' : 'was turned down'}`);
      setDeciding(null);
      setNote('');
      await load(true);
    } catch (err) {
      // Someone else decided first, or it expired: say so and refresh so the row shows its real state.
      showError('Could not decide', getErrorMessage(err));
      await load(true);
      setDeciding(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 border-b border-neutral-200 dark:border-neutral-700">
        <div className="text-sm text-neutral-500">
          <p>Staff ask here when they try to clock in outside their shift. An approval is single use and runs out after a while.</p>
          {approvers && (
            <p className="mt-1 text-xs" data-testid="approver-note">
              {approvers.mode === 'named'
                ? `Only ${approvers.people.map((p) => p.name).join(', ')} (and store owners) can decide these.`
                : approvers.fallback
                  ? 'The approvers chosen for this store cannot approve right now, so any manager can decide.'
                  : 'Anyone with the Approve clock-ins permission can decide these.'}
            </p>
          )}
        </div>
        <div className="sm:w-44">
          <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as RequestStatus | '')}>
            <option value="pending">Waiting</option>
            <option value="">All</option>
            <option value="approved">Approved</option>
            <option value="used">Used</option>
            <option value="denied">Denied</option>
            <option value="expired">Expired</option>
            <option value="cancelled">Cancelled</option>
          </Select>
        </div>
      </div>

      {loading ? (
        <div className="p-6"><TableSkeleton rows={3} columns={5} /></div>
      ) : rows.length === 0 ? (
        <div className="p-12 text-center text-sm text-neutral-500">{status === 'pending' ? 'No one is waiting for approval.' : 'No requests to show.'}</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-700">
                <th className={TH}>Person</th>
                <th className={`${TH} hidden md:table-cell`}>Reason</th>
                <th className={`${TH} hidden sm:table-cell`}>Asked</th>
                <th className={TH}>Status</th>
                <th className={`${TH} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
              {rows.map((r) => {
                const st = STATUS[r.status] ?? { label: r.status, variant: 'default' as BadgeVariant };
                return (
                  <tr key={r.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
                    <td className="px-6 py-4 text-sm font-medium text-neutral-900 dark:text-white">{r.userName ?? '—'}<span className="block text-xs font-normal text-neutral-500">{r.userEmail}</span></td>
                    <td className="px-6 py-4 text-sm text-neutral-600 dark:text-neutral-300 hidden md:table-cell">{r.reason || <span className="text-neutral-400">No reason given</span>}</td>
                    <td className="px-6 py-4 text-sm text-neutral-600 dark:text-neutral-300 hidden sm:table-cell">{when(r.createdAt)}</td>
                    <td className="px-6 py-4"><Badge variant={st.variant} size="sm">{st.label}</Badge>{r.decisionNote && <span className="block text-xs text-neutral-500 mt-1">{r.decisionNote}</span>}</td>
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      {r.status === 'pending' && r.canDecide === false && (
                        <span className="text-xs text-neutral-400">Only the chosen approvers can answer</span>
                      )}
                      {r.status === 'pending' && r.canDecide !== false && (
                        <>
                          <Button size="sm" onClick={() => { setDeciding({ req: r, approve: true }); setNote(''); }}><Check className="h-4 w-4 mr-1" />Approve</Button>
                          <Button variant="outline" size="sm" className="ml-2" onClick={() => { setDeciding({ req: r, approve: false }); setNote(''); }}><X className="h-4 w-4 mr-1" />Deny</Button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        isOpen={!!deciding}
        onClose={() => setDeciding(null)}
        title={deciding?.approve ? 'Approve clock-in' : 'Deny clock-in'}
        description={deciding ? `${deciding.req.userName ?? 'This person'}${deciding.req.reason ? `: "${deciding.req.reason}"` : ''}` : undefined}
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setDeciding(null)} disabled={busy}>Cancel</Button>
            <Button onClick={decide} disabled={busy}>{busy ? 'Saving…' : deciding?.approve ? 'Approve' : 'Deny'}</Button>
          </div>
        }
      >
        <label htmlFor="decision-note" className="block text-xs font-medium text-neutral-500 mb-1">Note (optional)</label>
        <textarea id="decision-note" rows={3} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)}
          className="w-full rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm text-neutral-900 dark:text-white" />
      </Modal>
    </div>
  );
}
