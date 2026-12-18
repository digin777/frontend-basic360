'use client';

import { storeHoursApi, type ResolvedDay } from '@/lib/api/storeHours';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarPlus, ChevronLeft, ChevronRight, Lock, Repeat, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { TableSkeleton } from '@/components/ui/Loading';
import { useToast } from '@/components/ui/Toast';
import { useStore } from '@/context/StoreContext';
import { getErrorMessage } from '@/lib/api/index';
import { shiftScheduleApi, type PlannedShift, type RosterPerson, type ShiftType } from '@/lib/api/shiftSchedule';
import { addDays, clockTime, dayLabel, mondayOf, todayIn } from '@/lib/shiftTime';
import { PlanShiftsDialog, type PlanPrefill } from './PlanShiftsDialog';

/**
 * The week at a glance: a row per person, a column per day. Anyone who may see the roster sees it; people who may plan shifts
 * can also click an empty day to plan, click a shift to change or remove it, or use "Plan shifts" for many people and days at once.
 */
export function SchedulePanel({ storeId, canPlan, refreshKey }: { storeId: string; canPlan: boolean; refreshKey: number }) {
  const { success, error: showError } = useToast();
  const { store } = useStore();
  const tz = store?.timezone ?? 'UTC';
  const today = useMemo(() => todayIn(tz), [tz]);

  const [weekStart, setWeekStart] = useState(() => mondayOf(todayIn(tz)));
  const [staff, setStaff] = useState<RosterPerson[]>([]);
  const [types, setTypes] = useState<ShiftType[]>([]);
  const [rows, setRows] = useState<PlannedShift[]>([]);
  const [loading, setLoading] = useState(true);
  const [planning, setPlanning] = useState<PlanPrefill | null>(null);
  const [editing, setEditing] = useState<PlannedShift | null>(null);

  const weekEnd = addDays(weekStart, 6);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [roster, st, ty] = await Promise.all([
        shiftScheduleApi.roster(storeId, weekStart, weekEnd),
        canPlan ? shiftScheduleApi.staff(storeId) : Promise.resolve(null),
        shiftScheduleApi.listTypes(storeId),
      ]);
      setRows(roster.data?.assignments ?? []);
      setStaff(st?.data?.staff ?? []);
      setTypes(ty.data?.shiftTypes ?? []);
    } catch (err) {
      if (!silent) showError('Could not load the schedule', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [storeId, weekStart, weekEnd, canPlan, showError]);
  useEffect(() => { void load(); }, [load, refreshKey]);

  // Holidays and special hours for the week. Only a note on the screen, so a failure (no permission, offline) is silent.
  const [dayInfo, setDayInfo] = useState<Record<string, ResolvedDay>>({});
  useEffect(() => {
    let live = true;
    storeHoursApi.calendar(storeId, weekStart, weekEnd)
      .then((r) => { if (live) setDayInfo(Object.fromEntries((r.data?.days ?? []).filter((d) => d.source === 'exception').map((d) => [d.date, d]))); })
      .catch(() => { if (live) setDayInfo({}); });
    return () => { live = false; };
  }, [storeId, weekStart, weekEnd, refreshKey]);

  // Repeating shifts the server found missing are saved a moment after the read that showed them: look again until they are real.
  const waiting = rows.some((r) => r.pending);
  const [looks, setLooks] = useState(0);
  useEffect(() => { setLooks(0); }, [weekStart, refreshKey]);
  useEffect(() => {
    if (!waiting || looks >= 4) return;
    const t = setTimeout(() => { setLooks((n) => n + 1); void load(true); }, 1200);
    return () => clearTimeout(t);
  }, [waiting, looks, load]);

  // People shown: everyone who can work here (when the viewer may plan), plus anyone who has a shift this week.
  const people = useMemo(() => {
    const map = new Map<string, { id: string; name: string; exempt: boolean }>();
    for (const s of staff) map.set(s.id, { id: s.id, name: s.name, exempt: s.shiftExempt });
    for (const r of rows) if (!map.has(r.userId)) map.set(r.userId, { id: r.userId, name: r.userName, exempt: false });
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [staff, rows]);

  const colorOf = (a: PlannedShift) => types.find((t) => t.id === a.definitionId)?.color ?? '#64748b';
  const cell = (userId: string, day: string) => rows.filter((r) => r.userId === userId && r.workDate === day);

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 border-b border-neutral-200 dark:border-neutral-700">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" aria-label="Previous week" onClick={() => setWeekStart(addDays(weekStart, -7))}><ChevronLeft className="h-4 w-4" /></Button>
          <Button variant="outline" size="sm" onClick={() => setWeekStart(mondayOf(today))}>This week</Button>
          <Button variant="outline" size="sm" aria-label="Next week" onClick={() => setWeekStart(addDays(weekStart, 7))}><ChevronRight className="h-4 w-4" /></Button>
          <span className="ml-2 text-sm font-medium text-neutral-900 dark:text-white">{dayLabel(weekStart)} – {dayLabel(weekEnd)}</span>
        </div>
        {canPlan && <Button size="sm" onClick={() => setPlanning({})}><CalendarPlus className="h-4 w-4 mr-1" />Plan shifts</Button>}
      </div>

      {loading ? (
        <div className="p-6"><TableSkeleton rows={4} columns={6} /></div>
      ) : people.length === 0 ? (
        <div className="p-12 text-center text-sm text-neutral-500">
          {canPlan ? 'No one is set up to work in this store yet. Add staff on the Users page and give them access to this store.' : 'No shifts are planned for this week.'}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-700">
                <th className="sticky left-0 z-10 bg-white dark:bg-neutral-900 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500 w-44">Person</th>
                {days.map((d) => (
                  <th key={d} className={`px-2 py-3 text-center text-xs font-semibold uppercase tracking-wider ${d === today ? 'text-primary-600' : 'text-neutral-500'}`}>
                    {dayLabel(d)}
                    {dayInfo[d] && (
                      <span className={`mt-0.5 block truncate text-[10px] font-medium normal-case tracking-normal ${dayInfo[d].status === 'closed' ? 'text-error-600' : 'text-info-600'}`}
                        title={[dayInfo[d].name, dayInfo[d].status === 'closed' ? 'Closed' : dayInfo[d].ranges.map((r) => `${r.open}–${r.close}`).join(', '), dayInfo[d].note].filter(Boolean).join(' · ')}>
                        {dayInfo[d].status === 'closed' ? 'Closed' : 'Special hours'}{dayInfo[d].name ? ` · ${dayInfo[d].name}` : ''}
                      </span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
              {people.map((p) => (
                <tr key={p.id}>
                  <td className="sticky left-0 z-10 bg-white dark:bg-neutral-900 px-4 py-2 align-top text-sm font-medium text-neutral-900 dark:text-white">
                    {p.name}
                    {p.exempt && <span className="block text-xs font-normal text-neutral-500">Clocks in any time</span>}
                  </td>
                  {days.map((d) => {
                    const items = cell(p.id, d);
                    return (
                      <td key={d} className={`px-1.5 py-1.5 align-top ${dayInfo[d]?.status === 'closed' ? 'bg-error-50/40 dark:bg-error-500/5' : d === today ? 'bg-primary-50/40 dark:bg-primary-500/5' : ''}`}>
                        <div className="space-y-1 min-h-[2.5rem]">
                          {items.map((a) => (
                            <button
                              key={a.id}
                              type="button"
                              disabled={!canPlan}
                              onClick={() => (a.pending ? showError('Still saving', 'This repeating shift is being saved. Try again in a moment.') : setEditing(a))}
                              title={a.notes ?? undefined}
                              className={`w-full rounded-lg px-2 py-1 text-left text-xs leading-tight text-white ${a.locked ? 'opacity-60' : 'hover:brightness-110'} disabled:cursor-default`}
                              style={{ background: colorOf(a) }}
                            >
                              <span className="flex items-center gap-1 font-medium">{a.locked && <Lock className="h-3 w-3 shrink-0" aria-label="Locked" />}{a.patternId && <Repeat className="h-3 w-3 shrink-0" aria-label="Repeats weekly" />}{a.name}</span>
                              <span className="tabular-nums opacity-90">{clockTime(a.startsAt, tz)}–{clockTime(a.endsAt, tz)}</span>
                            </button>
                          ))}
                          {canPlan && items.length === 0 && d >= today && (
                            <button type="button" onClick={() => setPlanning({ userId: p.id, date: d })} aria-label={`Plan a shift for ${p.name} on ${dayLabel(d)}`}
                              className="h-10 w-full rounded-lg border border-dashed border-neutral-200 dark:border-neutral-700 text-neutral-400 hover:border-primary-400 hover:text-primary-600 text-lg leading-none">+</button>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="px-6 py-3 text-xs text-neutral-500 border-t border-neutral-200 dark:border-neutral-700">
        Times are in this store&apos;s time zone ({tz}). Shifts that are over or already worked are locked and stay as a record.
      </p>

      <PlanShiftsDialog
        storeId={storeId} open={!!planning} onClose={() => setPlanning(null)} staff={staff} types={types} today={today} prefill={planning ?? undefined}
        onDone={() => void load(true)}
      />
      <EditShiftDialog
        storeId={storeId} shift={editing} types={types} tz={tz} onClose={() => setEditing(null)}
        onDone={(msg) => { if (msg) success('Schedule updated', msg); void load(true); }}
      />
    </div>
  );
}

function EditShiftDialog({ storeId, shift, types, tz, onClose, onDone }: { storeId: string; shift: PlannedShift | null; types: ShiftType[]; tz: string; onClose: () => void; onDone: (msg?: string) => void }) {
  const { error: showError } = useToast();
  const [typeId, setTypeId] = useState('');
  const [custom, setCustom] = useState({ start: '09:00', end: '17:00' });
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!shift) return;
    setTypeId('');
    setCustom({ start: clockTime(shift.startsAt, tz), end: clockTime(shift.endsAt, tz) });
    setNotes(shift.notes ?? '');
  }, [shift, tz]);

  if (!shift) return null;
  const locked = shift.locked;

  const save = async () => {
    setBusy(true);
    try {
      const timesChanged = typeId || custom.start !== clockTime(shift.startsAt, tz) || custom.end !== clockTime(shift.endsAt, tz);
      await shiftScheduleApi.updateShift(storeId, shift.id, {
        ...(!locked && timesChanged ? (typeId ? { shiftTypeId: typeId } : { startTime: custom.start, endTime: custom.end, name: shift.name }) : {}),
        notes: notes.trim() || null,
      });
      onDone(`${shift.userName}'s shift was saved`);
      onClose();
    } catch (err) {
      showError('Could not save', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await shiftScheduleApi.removeShift(storeId, shift.id);
      onDone(`${shift.userName}'s shift was removed`);
      onClose();
    } catch (err) {
      showError('Could not remove', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`${shift.userName} · ${dayLabel(shift.workDate)}`}
      description={`${shift.name}, ${clockTime(shift.startsAt, tz)}–${clockTime(shift.endsAt, tz)}`}
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
          {!locked ? <Button variant="outline" onClick={remove} disabled={busy}><Trash2 className="h-4 w-4 mr-1" />Remove shift</Button> : <span />}
          <div className="flex gap-3 justify-end">
            <Button variant="outline" onClick={onClose} disabled={busy}>Close</Button>
            <Button onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {locked ? (
          <p className="rounded-xl bg-neutral-50 dark:bg-neutral-800 px-4 py-3 text-sm text-neutral-600 dark:text-neutral-300">
            {shift.worked ? 'Someone clocked in on this shift, so its times are fixed.' : 'This shift is over, so its times are fixed.'} You can still add a note.
          </p>
        ) : (
          <>
            {shift.patternId && (
              <p className="flex items-start gap-2 rounded-xl bg-primary-50 dark:bg-primary-500/10 px-4 py-3 text-sm text-primary-800 dark:text-primary-200">
                <Repeat className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>This shift repeats weekly. Changing or removing it only affects this day. To change every week, edit the pattern on the Weekly patterns tab.</span>
              </p>
            )}
            <Select label="Change to" value={typeId} onChange={(e) => setTypeId(e.target.value)}>
              <option value="">Keep as planned</option>
              {types.filter((t) => t.isActive).map((t) => <option key={t.id} value={t.id}>{t.name} ({t.startTime}–{t.endTime})</option>)}
            </Select>
            {!typeId && (
              <div className="grid grid-cols-2 gap-4">
                <Input label="Starts" type="time" value={custom.start} onChange={(e) => setCustom({ ...custom, start: e.target.value })} />
                <Input label="Ends" type="time" value={custom.end} onChange={(e) => setCustom({ ...custom, end: e.target.value })} />
              </div>
            )}
          </>
        )}
        <Input label="Note (optional)" value={notes} maxLength={200} onChange={(e) => setNotes(e.target.value)} placeholder="For example: covering for Sam" />
      </div>
    </Modal>
  );
}

