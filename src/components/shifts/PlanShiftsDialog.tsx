'use client';

import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { getErrorMessage } from '@/lib/api/index';
import { shiftScheduleApi, type AssignResult, type RosterPerson, type ShiftType } from '@/lib/api/shiftSchedule';
import { WEEKDAYS, addDays, weekdayOf } from '@/lib/shiftTime';
import type { ApiError } from '@/types';

export interface PlanPrefill { userId?: string; date?: string }

/** Plan shifts for one or many people over a date range. "Preview" asks the server what would happen without saving anything. */
export function PlanShiftsDialog({
  storeId, open, onClose, staff, types, today, prefill, onDone,
}: {
  storeId: string; open: boolean; onClose: () => void; staff: RosterPerson[]; types: ShiftType[]; today: string; prefill?: PlanPrefill; onDone: () => void;
}) {
  const { success, error: showError } = useToast();
  const activeTypes = useMemo(() => types.filter((t) => t.isActive), [types]);
  const [people, setPeople] = useState<string[]>([]);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [typeId, setTypeId] = useState('');
  const [custom, setCustom] = useState({ start: '09:00', end: '17:00' });
  const [onConflict, setOnConflict] = useState<'skip' | 'replace'>('skip');
  const [preview, setPreview] = useState<AssignResult | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const d = prefill?.date ?? today;
    setPeople(prefill?.userId ? [prefill.userId] : []);
    setFrom(d);
    setTo(d);
    setWeekdays([]);
    setTypeId(activeTypes[0]?.id ?? '');
    setOnConflict('skip');
    setPreview(null);
  }, [open, prefill, today, activeTypes]);

  const body = () => ({
    userIds: people, from, to,
    ...(weekdays.length ? { weekdays } : {}),
    ...(typeId ? { shiftTypeId: typeId } : { startTime: custom.start, endTime: custom.end }),
    onConflict,
  });

  const problem = (): string | null => {
    if (!people.length) return 'Choose at least one person.';
    if (!from || !to) return 'Choose the dates.';
    if (to < from) return 'The last day is before the first day.';
    if (!typeId && custom.start === custom.end) return 'A shift cannot start and end at the same time.';
    return null;
  };

  const run = async (dryRun: boolean) => {
    const p = problem();
    if (p) return showError('Check the form', p);
    setBusy(true);
    try {
      const res = await shiftScheduleApi.assign(storeId, { ...body(), dryRun });
      const r = res.data!;
      if (dryRun) { setPreview(r); return; }
      success('Shifts planned', `${r.created} added${r.replaced ? `, ${r.replaced} replaced` : ''}${r.skipped ? `, ${r.skipped} already planned` : ''}`);
      onDone();
      onClose();
    } catch (err) {
      // A clash comes back with the full list of what is in the way: show it instead of just "conflict".
      const data = (err as ApiError)?.data as AssignResult | undefined;
      if (data?.conflicts) setPreview(data);
      showError(dryRun ? 'Preview failed' : 'Nothing was saved', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const nameOf = (id: string) => staff.find((s) => s.id === id)?.name ?? 'Someone';
  const days = from && to && to >= from ? Math.min(400, Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1) : 0;
  const matching = days ? Array.from({ length: Math.min(days, 400) }, (_, i) => addDays(from, i)).filter((d) => !weekdays.length || weekdays.includes(weekdayOf(d))).length : 0;

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title="Plan shifts"
      description="Pick people, dates and a shift. Preview shows what would change before anything is saved."
      size="lg"
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant="outline" onClick={() => run(true)} disabled={busy}>Preview</Button>
          <Button onClick={() => run(false)} disabled={busy}>{busy ? 'Working…' : 'Plan shifts'}</Button>
        </div>
      }
    >
      <div className="space-y-5">
        <fieldset>
          <legend className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">People</legend>
          {staff.length === 0 ? (
            <p className="text-sm text-neutral-500">No one can work in this store yet. Add staff on the Users page and give them access to this store.</p>
          ) : (
            <div className="max-h-40 overflow-y-auto rounded-xl border border-neutral-200 dark:border-neutral-700 divide-y divide-neutral-100 dark:divide-neutral-800">
              {staff.map((s) => (
                <label key={s.id} className="flex items-center gap-3 px-3 py-2 text-sm cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
                  <input type="checkbox" className="h-4 w-4 rounded accent-primary-600" checked={people.includes(s.id)} onChange={() => { setPeople(toggle(people, s.id)); setPreview(null); }} />
                  <span className="text-neutral-900 dark:text-white">{s.name}</span>
                  {s.shiftExempt && <span className="text-xs text-neutral-500">(clocks in any time)</span>}
                </label>
              ))}
            </div>
          )}
          {staff.length > 1 && (
            <button type="button" className="mt-1.5 text-xs text-primary-600 hover:underline" onClick={() => { setPeople(people.length === staff.length ? [] : staff.map((s) => s.id)); setPreview(null); }}>
              {people.length === staff.length ? 'Clear all' : 'Select everyone'}
            </button>
          )}
        </fieldset>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="From" type="date" value={from} onChange={(e) => { setFrom(e.target.value); if (to < e.target.value) setTo(e.target.value); setPreview(null); }} />
          <Input label="To" type="date" value={to} min={from} onChange={(e) => { setTo(e.target.value); setPreview(null); }} />
        </div>

        <fieldset>
          <legend className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">On these days <span className="font-normal text-neutral-500">(none ticked means every day)</span></legend>
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS.map((w) => (
              <button key={w.n} type="button" aria-pressed={weekdays.includes(w.n)} onClick={() => { setWeekdays(toggle(weekdays, w.n)); setPreview(null); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${weekdays.includes(w.n) ? 'border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-500/10 dark:text-primary-300' : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800'}`}>
                {w.short}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Select label="Shift" value={typeId} onChange={(e) => { setTypeId(e.target.value); setPreview(null); }}>
            {activeTypes.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.startTime}–{t.endTime})</option>)}
            <option value="">Custom times…</option>
          </Select>
          <Select label="If someone already has a shift" value={onConflict} onChange={(e) => { setOnConflict(e.target.value as 'skip' | 'replace'); setPreview(null); }}>
            <option value="skip">Keep what they have (skip a clash)</option>
            <option value="replace">Replace their shift that day</option>
          </Select>
        </div>
        {!typeId && (
          <div className="grid grid-cols-2 gap-4">
            <Input label="Starts" type="time" value={custom.start} onChange={(e) => setCustom({ ...custom, start: e.target.value })} />
            <Input label="Ends" type="time" value={custom.end} onChange={(e) => setCustom({ ...custom, end: e.target.value })} />
          </div>
        )}

        {days > 0 && people.length > 0 && (
          <p className="text-xs text-neutral-500">{people.length} {people.length === 1 ? 'person' : 'people'} × {matching} {matching === 1 ? 'day' : 'days'} = up to {people.length * matching} shifts.</p>
        )}

        {preview && (
          <div role="status" className={`rounded-xl px-4 py-3 text-sm ${preview.conflicts.length ? 'bg-error-50 text-error-800 dark:bg-error-500/10 dark:text-error-200' : 'bg-neutral-50 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200'}`}>
            <p className="font-medium">
              {preview.conflicts.length ? 'Nothing can be saved yet' : preview.dryRun ? 'This is what would happen' : 'Result'}
            </p>
            <ul className="mt-1 space-y-0.5">
              {!preview.conflicts.length && <li>{preview.created} shift{preview.created === 1 ? '' : 's'} would be added</li>}
              {preview.replaced > 0 && <li>{preview.replaced} would be replaced</li>}
              {preview.skipped > 0 && <li>{preview.skipped} already planned and skipped</li>}
              {preview.inThePast > 0 && <li>{preview.inThePast} already over, so not created</li>}
            </ul>
            {preview.conflicts.length > 0 && (
              <ul className="mt-2 space-y-0.5 max-h-32 overflow-y-auto">
                {preview.conflicts.slice(0, 20).map((c, i) => <li key={i}>{c.userName || nameOf(c.userId)} on {c.date}: {c.reason}</li>)}
                {preview.conflicts.length > 20 && <li>…and {preview.conflicts.length - 20} more</li>}
              </ul>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
