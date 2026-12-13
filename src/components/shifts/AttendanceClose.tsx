'use client';

import { useCallback, useEffect, useState } from 'react';
import { Lock, LockOpen } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { getErrorMessage } from '@/lib/api/index';
import { shiftScheduleApi, type AttendanceCorrection, type AttendancePeriod, type AttendanceRow } from '@/lib/api/shiftSchedule';
import { clockTime, dayLabel } from '@/lib/shiftTime';

const TH = 'px-3 py-2 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500';
const AREA = 'w-full rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-3 py-2 text-sm text-neutral-900 dark:text-white';

const stamp = (iso: string) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function Reason({ id, label, value, onChange, hint }: { id: string; label: string; value: string; onChange: (v: string) => void; hint: string }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">{label}</label>
      <textarea id={id} rows={3} value={value} maxLength={300} onChange={(e) => onChange(e.target.value)} className={AREA} />
      <p className="mt-1 text-xs text-neutral-500">{hint}</p>
    </div>
  );
}

/** A manager fixes the clock-in, clock-out or break of one worked shift. A reason is required and is kept. */
export function CorrectDialog({ storeId, row, tz, onClose, onSaved }: { storeId: string; row: AttendanceRow; tz: string; onClose: () => void; onSaved: () => void }) {
  const { success, error: showError } = useToast();
  const [clockIn, setClockIn] = useState(row.clockInLocal ?? '');
  const [clockOut, setClockOut] = useState(row.clockOutLocal ?? '');
  const [breakMinutes, setBreakMinutes] = useState(row.breakMinutes);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const open = !row.clockOut; // a forgotten clock-out is the common case: say so

  const changed = clockIn !== (row.clockInLocal ?? '') || clockOut !== (row.clockOutLocal ?? '') || breakMinutes !== row.breakMinutes;
  const problem = !clockIn ? 'Enter the clock-in time.' : clockOut && clockOut <= clockIn ? 'The clock-out must be after the clock-in.' : reason.trim().length < 5 ? 'Say why (at least 5 characters).' : !changed ? 'Nothing has changed yet.' : null;

  const save = async () => {
    if (problem) return;
    setSaving(true);
    try {
      await shiftScheduleApi.correct(storeId, {
        workedId: row.workedIds[0],
        ...(clockIn !== (row.clockInLocal ?? '') ? { clockIn } : {}),
        ...(clockOut && clockOut !== (row.clockOutLocal ?? '') ? { clockOut } : {}),
        ...(breakMinutes !== row.breakMinutes ? { breakMinutes } : {}),
        reason: reason.trim(),
      });
      success('Shift corrected', 'The change and your reason are kept on record.');
      onSaved();
    } catch (err) {
      showError('Could not correct the shift', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={`Fix times, ${row.userName}`} description={`${dayLabel(row.date)} · times are in this store's time zone (${tz})`} size="md"
      footer={(
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-neutral-500">{problem && changed ? problem : ''}</p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button onClick={save} isLoading={saving} disabled={!!problem}>Save correction</Button>
          </div>
        </div>
      )}>
      <div className="space-y-4">
        {open && <p className="rounded-lg bg-warning-50 dark:bg-warning-900/20 px-3 py-2 text-sm text-warning-700 dark:text-warning-300">This shift has no clock-out. Enter when they left to close it.</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input label="Clock in" type="datetime-local" value={clockIn} onChange={(e) => setClockIn(e.target.value)} />
          <Input label="Clock out" type="datetime-local" value={clockOut} onChange={(e) => setClockOut(e.target.value)} />
        </div>
        <Input label="Break (minutes)" type="number" min={0} value={breakMinutes} onChange={(e) => setBreakMinutes(Math.max(0, Math.round(Number(e.target.value) || 0)))} />
        <Reason id="correction-reason" label="Reason" value={reason} onChange={setReason} hint="Required. Shown in the correction history." />
      </div>
    </Modal>
  );
}

/** Closing a finished period: its hours stop moving, ready for payroll. */
export function LockDialog({ storeId, from, to, grace, onClose, onSaved }: { storeId: string; from: string; to: string; grace: number; onClose: () => void; onSaved: () => void }) {
  const { success, error: showError } = useToast();
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      await shiftScheduleApi.lockPeriod(storeId, { from, to, graceMinutes: grace, ...(note.trim() ? { note: note.trim() } : {}) });
      success('Period locked', `${dayLabel(from)} – ${dayLabel(to)} is now final.`);
      onSaved();
    } catch (err) {
      showError('Could not lock the period', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal isOpen onClose={onClose} title="Lock this period" description={`${dayLabel(from)} – ${dayLabel(to)}, ${grace} min grace`} size="md"
      footer={<div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save} isLoading={saving} leftIcon={<Lock className="h-4 w-4" />}>Lock period</Button></div>}>
      <div className="space-y-4">
        <p className="text-sm text-neutral-600 dark:text-neutral-300">
          The figures you see now are saved as final. Nobody can correct shifts in these days until someone reopens the period, and that needs a reason.
          Every shift must have a clock-out first.
        </p>
        <Input label="Note (optional)" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} helperText='For example "December payroll".' />
      </div>
    </Modal>
  );
}

/** Closed periods of the store: view the frozen figures, or reopen one (with a reason). */
export function PeriodsCard({ storeId, canClose, refreshKey, onView, onChanged }: {
  storeId: string; canClose: boolean; refreshKey: number; onView: (p: AttendancePeriod) => void; onChanged: () => void;
}) {
  const { success, error: showError } = useToast();
  const [periods, setPeriods] = useState<AttendancePeriod[] | null>(null);
  const [reopen, setReopen] = useState<AttendancePeriod | null>(null);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try { setPeriods((await shiftScheduleApi.periods(storeId)).data?.periods ?? []); } catch { setPeriods([]); }
  }, [storeId]);
  useEffect(() => { void load(); }, [load, refreshKey]);

  if (!periods || periods.length === 0) return null;

  const doReopen = async () => {
    if (!reopen || reason.trim().length < 5) return;
    setSaving(true);
    try {
      await shiftScheduleApi.unlockPeriod(storeId, reopen.id, reason.trim());
      success('Period reopened', 'It can be corrected again. The lock stays in the history.');
      setReopen(null); setReason('');
      await load();
      onChanged();
    } catch (err) {
      showError('Could not reopen the period', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="border-t border-neutral-200 dark:border-neutral-700 px-6 py-4">
      <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">Locked periods</h3>
      <ul className="mt-2 divide-y divide-neutral-100 dark:divide-neutral-800">
        {periods.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
            <span className="font-medium tabular-nums">{dayLabel(p.from)} – {dayLabel(p.to)}</span>
            {p.active ? <Badge variant="success" size="sm">Locked</Badge> : <Badge variant="default" size="sm">Reopened</Badge>}
            <span className="text-xs text-neutral-500">
              {p.active ? `locked ${stamp(p.lockedAt)}${p.lockedByName ? ` by ${p.lockedByName}` : ''}` : `reopened${p.unlockedByName ? ` by ${p.unlockedByName}` : ''}: ${p.unlockReason ?? ''}`}
              {p.note ? ` · ${p.note}` : ''}
            </span>
            <span className="ml-auto flex gap-2">
              {p.active && <Button size="xs" variant="outline" onClick={() => onView(p)}>View figures</Button>}
              {p.active && canClose && <Button size="xs" variant="outline" leftIcon={<LockOpen className="h-3.5 w-3.5" />} onClick={() => { setReopen(p); setReason(''); }}>Reopen</Button>}
            </span>
          </li>
        ))}
      </ul>
      {reopen && (
        <Modal isOpen onClose={() => setReopen(null)} title="Reopen this period" description={`${dayLabel(reopen.from)} – ${dayLabel(reopen.to)}`} size="md"
          footer={<div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setReopen(null)}>Cancel</Button><Button onClick={doReopen} isLoading={saving} disabled={reason.trim().length < 5}>Reopen</Button></div>}>
          <Reason id="reopen-reason" label="Reason" value={reason} onChange={setReason} hint="Required. Kept with the lock so payroll can see why it changed." />
        </Modal>
      )}
    </div>
  );
}

/** What was changed for one person in these days, and why. */
export function CorrectionHistory({ storeId, userId, from, to, tz, refreshKey }: { storeId: string; userId: string; from: string; to: string; tz: string; refreshKey: number }) {
  const [list, setList] = useState<AttendanceCorrection[]>([]);
  useEffect(() => {
    let live = true;
    shiftScheduleApi.corrections(storeId, { from, to, userId }).then((r) => { if (live) setList(r.data?.corrections ?? []); }).catch(() => { if (live) setList([]); });
    return () => { live = false; };
  }, [storeId, userId, from, to, refreshKey]);
  if (!list.length) return null;
  const span = (v: AttendanceCorrection['before']) => `${clockTime(v.clockIn, tz)}–${v.clockOut ? clockTime(v.clockOut, tz) : '…'}${v.breakMinutes ? `, ${v.breakMinutes} min break` : ''}`;
  return (
    <div className="mt-5">
      <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">Corrections</h3>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full">
          <thead><tr className="border-b border-neutral-200 dark:border-neutral-700"><th className={TH}>Day</th><th className={TH}>Was</th><th className={TH}>Now</th><th className={TH}>Why</th></tr></thead>
          <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {list.map((c) => (
              <tr key={c.id}>
                <td className="px-3 py-2 text-sm whitespace-nowrap">{dayLabel(c.workDate)}</td>
                <td className="px-3 py-2 text-sm tabular-nums whitespace-nowrap">{span(c.before)}</td>
                <td className="px-3 py-2 text-sm tabular-nums whitespace-nowrap">{span(c.after)}</td>
                <td className="px-3 py-2 text-sm">{c.reason}<span className="block text-xs text-neutral-500">{c.correctedByName ?? 'Someone'} · {stamp(c.createdAt)}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
