'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarOff, Pencil, Plus, Repeat, Square } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { TableSkeleton } from '@/components/ui/Loading';
import { useToast } from '@/components/ui/Toast';
import { getErrorMessage } from '@/lib/api/index';
import {
  shiftScheduleApi, type CreatePatternResult, type PatternSlotInput, type RosterPerson, type ShiftType, type WeeklyPattern,
} from '@/lib/api/shiftSchedule';
import { useStore } from '@/context/StoreContext';
import { WEEKDAYS, addDays, todayIn } from '@/lib/shiftTime';
import type { ApiError } from '@/types';

const TH = 'px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500';
const STATUS = { active: { label: 'Repeating', variant: 'success' }, upcoming: { label: 'Starts soon', variant: 'info' }, ended: { label: 'Ended', variant: 'default' } } as const;

/** One shift on one day of the rotation, as the form holds it. `typeId` empty means custom times. */
interface Entry { typeId: string; start: string; end: string; name: string }
type Cells = Record<string, Entry[]>;
const keyOf = (week: number, weekday: number) => `${week}-${weekday}`;
const dateLabel = (ymd: string) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/**
 * Weekly repeating schedules. A pattern says "Priya works Mon-Fri 09:00-17:00 from 3 March, until we stop it" (or a 2-4 week rotation);
 * the roster fills in the real shifts as the weeks come up, and any single day can still be changed by hand.
 */
export function PatternsPanel({
  storeId, canManage, refreshKey, onChanged,
}: { storeId: string; canManage: boolean; refreshKey: number; onChanged: () => void }) {
  const { success, error: showError } = useToast();
  const { store } = useStore();
  const today = useMemo(() => todayIn(store?.timezone ?? 'UTC'), [store?.timezone]);
  const [staff, setStaff] = useState<RosterPerson[]>([]);
  const [types, setTypes] = useState<ShiftType[]>([]);
  const [patterns, setPatterns] = useState<WeeklyPattern[]>([]);
  const [loading, setLoading] = useState(true);
  const [showEnded, setShowEnded] = useState(false);
  const [editing, setEditing] = useState<WeeklyPattern | 'new' | null>(null);
  const [stopping, setStopping] = useState<WeeklyPattern | null>(null);
  const [skipping, setSkipping] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [res, st, ty] = await Promise.all([
        shiftScheduleApi.patterns(storeId, { includeEnded: showEnded }),
        canManage ? shiftScheduleApi.staff(storeId) : Promise.resolve(null),
        shiftScheduleApi.listTypes(storeId),
      ]);
      setPatterns(res.data?.patterns ?? []);
      setStaff(st?.data?.staff ?? []);
      setTypes(ty.data?.shiftTypes ?? []);
    } catch (err) {
      showError('Could not load weekly patterns', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [storeId, showEnded, canManage, showError]);
  useEffect(() => { void load(); }, [load, refreshKey]);

  const changed = () => { void load(); onChanged(); };

  const stop = async () => {
    if (!stopping) return;
    setBusy(true);
    try {
      const res = await shiftScheduleApi.stopPattern(storeId, stopping.id, stopping.startDate > today ? undefined : today);
      success('Stopped repeating', res.data?.removed ? `${res.data.removed} upcoming shift${res.data.removed === 1 ? '' : 's'} removed. Earlier weeks stay as they were.` : 'Earlier weeks stay as they were.');
      setStopping(null);
      changed();
    } catch (err) {
      showError('Could not stop', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="p-6"><TableSkeleton rows={4} columns={5} /></div>;

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-6 py-4 border-b border-neutral-200 dark:border-neutral-700">
        <p className="text-sm text-neutral-500">Set a week once and it repeats. Change any single day on the Schedule tab, or add days off here.</p>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-300">
            <input type="checkbox" className="h-4 w-4 rounded accent-primary-600" checked={showEnded} onChange={(e) => { setShowEnded(e.target.checked); setLoading(true); }} />
            Show ended
          </label>
          {canManage && <Button variant="outline" size="sm" onClick={() => setSkipping(true)}><CalendarOff className="h-4 w-4 mr-1" />Days off</Button>}
          {canManage && <Button size="sm" onClick={() => setEditing('new')}><Plus className="h-4 w-4 mr-1" />New weekly pattern</Button>}
        </div>
      </div>

      {patterns.length === 0 ? (
        <div className="p-12 text-center text-sm text-neutral-500">
          <Repeat className="mx-auto mb-3 h-8 w-8 text-neutral-300" aria-hidden />
          No weekly patterns yet. {canManage ? 'Create one to plan someone’s regular week once instead of day by day.' : ''}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-700">
                <th className={TH}>Person</th>
                <th className={TH}>Repeats</th>
                <th className={`${TH} hidden md:table-cell`}>From</th>
                <th className={TH}>Status</th>
                {canManage && <th className={`${TH} text-right`}>Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
              {patterns.map((p) => (
                <tr key={p.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
                  <td className="px-6 py-4 text-sm font-medium text-neutral-900 dark:text-white">{p.userName}</td>
                  <td className="px-6 py-4 text-sm text-neutral-600 dark:text-neutral-300 max-w-md">
                    <span>{p.summary}</span>
                    {p.cycleWeeks > 1 && <span className="ml-2 text-xs text-neutral-500">({p.cycleWeeks}-week rotation)</span>}
                  </td>
                  <td className="px-6 py-4 text-sm text-neutral-500 hidden md:table-cell whitespace-nowrap">
                    {dateLabel(p.startDate)}{p.endDate ? ` – ${dateLabel(p.endDate)}` : ' · no end'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <Badge variant={STATUS[p.status].variant} size="sm">{STATUS[p.status].label}</Badge>
                    {!p.eligible && p.status !== 'ended' && (
                      <p className="mt-1 text-xs text-warning-600">No shifts are created: this person is inactive or no longer works at this store.</p>
                    )}
                  </td>
                  {canManage && (
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      {p.status !== 'ended' && (
                        <>
                          <Button variant="outline" size="sm" onClick={() => setEditing(p)} aria-label={`Edit ${p.userName}'s pattern`} title="Change this pattern"><Pencil className="h-4 w-4" /></Button>
                          <Button variant="outline" size="sm" className="ml-2" onClick={() => setStopping(p)} aria-label={`Stop ${p.userName}'s pattern`} title="Stop repeating"><Square className="h-4 w-4" /></Button>
                        </>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <PatternDialog storeId={storeId} pattern={editing === 'new' ? null : editing} staff={staff} types={types} today={today}
          onClose={() => setEditing(null)} onDone={() => { setEditing(null); changed(); }} />
      )}
      {skipping && <SkipDaysDialog storeId={storeId} staff={staff} today={today} onClose={() => setSkipping(false)} onDone={() => { setSkipping(false); changed(); }} />}
      <ConfirmDialog
        isOpen={!!stopping}
        title="Stop repeating?"
        description={stopping ? `${stopping.userName}'s weekly pattern stops ${stopping.startDate > today ? 'completely' : 'from today'}. Upcoming shifts from it are removed. Weeks already worked or adjusted by hand stay as they are.` : undefined}
        confirmLabel="Stop repeating"
        destructive
        isLoading={busy}
        onConfirm={stop}
        onClose={() => setStopping(null)}
      />
    </div>
  );
}

/** Existing slots as form cells: a shift type that is still active stays linked to it, anything else keeps its own times. */
function cellsOf(pattern: WeeklyPattern | null, types: ShiftType[]): Cells {
  const cells: Cells = {};
  if (!pattern) return cells;
  const active = new Set(types.filter((t) => t.isActive).map((t) => t.id));
  for (const s of pattern.slots) {
    const k = keyOf(s.week, s.weekday);
    const linked = s.definitionId && active.has(s.definitionId) ? s.definitionId : '';
    cells[k] = [...(cells[k] ?? []), { typeId: linked, start: s.startTime, end: s.endTime, name: s.name }];
  }
  return cells;
}

function PatternDialog({
  storeId, pattern, staff, types, today, onClose, onDone,
}: { storeId: string; pattern: WeeklyPattern | null; staff: RosterPerson[]; types: ShiftType[]; today: string; onClose: () => void; onDone: () => void }) {
  const { success, error: showError } = useToast();
  const editing = !!pattern;
  const activeTypes = useMemo(() => types.filter((t) => t.isActive), [types]);
  const [people, setPeople] = useState<string[]>([]);
  const [startDate, setStartDate] = useState(pattern && pattern.startDate > today ? pattern.startDate : today);
  const [endDate, setEndDate] = useState(pattern?.endDate ?? '');
  const [cycle, setCycle] = useState(pattern?.cycleWeeks ?? 1);
  const [cells, setCells] = useState<Cells>(() => cellsOf(pattern, types));
  const [preview, setPreview] = useState<CreatePatternResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [clashes, setClashes] = useState<string[]>([]);

  const dirty = () => { setPreview(null); setClashes([]); };
  const setCell = (week: number, weekday: number, next: Entry[]) => { setCells({ ...cells, [keyOf(week, weekday)]: next }); dirty(); };
  const defaultEntry = (): Entry => ({ typeId: activeTypes[0]?.id ?? '', start: activeTypes[0]?.startTime ?? '09:00', end: activeTypes[0]?.endTime ?? '17:00', name: activeTypes[0]?.name ?? '' });

  const slots = (): PatternSlotInput[] => {
    const out: PatternSlotInput[] = [];
    for (let week = 0; week < cycle; week++) {
      for (const w of WEEKDAYS) {
        for (const e of cells[keyOf(week, w.n)] ?? []) {
          out.push(e.typeId ? { week, weekday: w.n, shiftTypeId: e.typeId } : { week, weekday: w.n, startTime: e.start, endTime: e.end, ...(e.name ? { name: e.name } : {}) });
        }
      }
    }
    return out;
  };

  const problem = (): string | null => {
    if (!editing && !people.length) return 'Choose at least one person.';
    if (!startDate) return 'Choose when it starts.';
    if (endDate && endDate < startDate) return 'The end date is before the start date.';
    const s = slots();
    if (!s.length) return 'Add at least one shift to repeat.';
    if (s.some((x) => !x.shiftTypeId && x.startTime === x.endTime)) return 'A shift cannot start and end at the same time.';
    return null;
  };

  const run = async (dryRun: boolean) => {
    const p = problem();
    if (p) return showError('Check the form', p);
    setBusy(true);
    setClashes([]);
    try {
      if (editing) {
        const res = await shiftScheduleApi.updatePattern(storeId, pattern!.id, {
          slots: slots(), cycleWeeks: cycle, endDate: endDate || null, effectiveFrom: startDate,
        });
        success('Weekly pattern saved', `Changes apply from ${dateLabel(startDate)}.${res.data?.removed ? ` ${res.data.removed} later shift${res.data.removed === 1 ? '' : 's'} replaced.` : ''}`);
        onDone();
        return;
      }
      const res = await shiftScheduleApi.createPattern(storeId, { userIds: people, startDate, endDate: endDate || null, cycleWeeks: cycle, slots: slots(), dryRun });
      if (dryRun) { setPreview(res.data ?? null); return; }
      success('Weekly pattern saved', `${res.data?.created ?? 0} shifts are on the schedule now; later weeks fill in as they come up.`);
      onDone();
    } catch (err) {
      const conflicts = (err as ApiError)?.details?.conflicts as Array<{ userName: string; reason: string }> | undefined;
      if (conflicts?.length) setClashes(conflicts.map((c) => `${c.userName}: ${c.reason}`));
      showError(dryRun ? 'Preview failed' : 'Nothing was saved', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const toggle = (id: string) => { setPeople(people.includes(id) ? people.filter((x) => x !== id) : [...people, id]); dirty(); };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={editing ? `Change ${pattern!.userName}'s weekly pattern` : 'New weekly pattern'}
      description={editing
        ? 'Changes apply from the date you choose. Earlier weeks, worked shifts and days you adjusted by hand stay as they are.'
        : 'Plan a regular week once. It repeats until you stop it; any single day can still be changed.'}
      size="xl"
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          {!editing && <Button variant="outline" onClick={() => run(true)} disabled={busy}>Preview</Button>}
          <Button onClick={() => run(false)} disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Save pattern'}</Button>
        </div>
      }
    >
      <div className="space-y-5">
        {!editing && (
          <fieldset>
            <legend className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">People</legend>
            {staff.length === 0 ? (
              <p className="text-sm text-neutral-500">No one can work in this store yet. Add staff on the Users page and give them access to this store.</p>
            ) : (
              <div className="max-h-36 overflow-y-auto rounded-xl border border-neutral-200 dark:border-neutral-700 divide-y divide-neutral-100 dark:divide-neutral-800">
                {staff.map((s) => (
                  <label key={s.id} className="flex items-center gap-3 px-3 py-2 text-sm cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
                    <input type="checkbox" className="h-4 w-4 rounded accent-primary-600" checked={people.includes(s.id)} onChange={() => toggle(s.id)} />
                    <span className="text-neutral-900 dark:text-white">{s.name}</span>
                  </label>
                ))}
              </div>
            )}
          </fieldset>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Input label={editing ? 'Apply from' : 'Starts'} type="date" value={startDate} min={today} onChange={(e) => { setStartDate(e.target.value); dirty(); }} />
          <Input label="Ends (optional)" type="date" value={endDate} min={startDate} onChange={(e) => { setEndDate(e.target.value); dirty(); }} helperText="Leave empty to repeat until you stop it." />
          <Select label="Repeats every" value={String(cycle)} onChange={(e) => { setCycle(Number(e.target.value)); dirty(); }}>
            <option value="1">Week (the same every week)</option>
            <option value="2">2 weeks (week A / week B)</option>
            <option value="3">3 weeks</option>
            <option value="4">4 weeks</option>
          </Select>
        </div>

        {Array.from({ length: cycle }, (_, week) => (
          <fieldset key={week} className="rounded-xl border border-neutral-200 dark:border-neutral-700">
            <legend className="px-2 ml-3 text-sm font-medium text-neutral-700 dark:text-neutral-300">{cycle === 1 ? 'Each week' : `Week ${week + 1} of ${cycle}`}</legend>
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {WEEKDAYS.map((w) => {
                const list = cells[keyOf(week, w.n)] ?? [];
                return (
                  <div key={w.n} className="flex flex-col sm:flex-row sm:items-start gap-2 px-3 py-2">
                    <span className="w-12 shrink-0 pt-2 text-sm font-medium text-neutral-700 dark:text-neutral-300">{w.short}</span>
                    <div className="flex-1 space-y-2">
                      {list.length === 0 && <p className="pt-2 text-sm text-neutral-400">Off</p>}
                      {list.map((e, i) => (
                        <div key={i} className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label={`${w.long} shift ${i + 1}`}
                            className="rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 px-2 py-1.5 text-sm"
                            value={e.typeId}
                            onChange={(ev) => {
                              const t = activeTypes.find((x) => x.id === ev.target.value);
                              setCell(week, w.n, list.map((x, j) => (j === i ? (t ? { typeId: t.id, start: t.startTime, end: t.endTime, name: t.name } : { ...x, typeId: '' }) : x)));
                            }}
                          >
                            {activeTypes.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.startTime}–{t.endTime})</option>)}
                            <option value="">Custom times…</option>
                          </select>
                          {!e.typeId && (
                            <>
                              <input type="time" aria-label={`${w.long} starts`} className="rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 px-2 py-1.5 text-sm" value={e.start} onChange={(ev) => setCell(week, w.n, list.map((x, j) => (j === i ? { ...x, start: ev.target.value } : x)))} />
                              <span className="text-neutral-400">–</span>
                              <input type="time" aria-label={`${w.long} ends`} className="rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 px-2 py-1.5 text-sm" value={e.end} onChange={(ev) => setCell(week, w.n, list.map((x, j) => (j === i ? { ...x, end: ev.target.value } : x)))} />
                            </>
                          )}
                          <button type="button" className="text-xs text-neutral-500 hover:text-error-600" onClick={() => setCell(week, w.n, list.filter((_, j) => j !== i))}>Remove</button>
                        </div>
                      ))}
                      <button type="button" className="text-xs text-primary-600 hover:underline" onClick={() => setCell(week, w.n, [...list, defaultEntry()])}>
                        {list.length ? '+ Add another shift' : '+ Add a shift'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </fieldset>
        ))}

        {clashes.length > 0 && (
          <div role="alert" className="rounded-xl px-4 py-3 text-sm bg-error-50 text-error-800 dark:bg-error-500/10 dark:text-error-200">
            <p className="font-medium">Someone would be double-booked</p>
            <ul className="mt-1 space-y-0.5">{clashes.slice(0, 10).map((c, i) => <li key={i}>{c}</li>)}</ul>
          </div>
        )}
        {preview && (
          <div role="status" className="rounded-xl px-4 py-3 text-sm bg-neutral-50 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200">
            <p className="font-medium">This is what would happen</p>
            <p className="mt-1">{preview.summary}</p>
            <p className="mt-1">{preview.upcoming} shift{preview.upcoming === 1 ? '' : 's'} in the first eight weeks.</p>
            {preview.blockedCount > 0 && (
              <p className="mt-1 text-warning-700 dark:text-warning-300">
                {preview.blockedCount} day{preview.blockedCount === 1 ? '' : 's'} left out because the person already has another shift then
                {' '}({preview.blocked.slice(0, 5).map((b) => `${b.userName} ${dateLabel(b.date)}`).join(', ')}{preview.blockedCount > 5 ? ', …' : ''}).
              </p>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

/** Days off from the repeat (leave, holidays): the repeating shifts for those days are removed and stay removed until restored. */
function SkipDaysDialog({ storeId, staff, today, onClose, onDone }: { storeId: string; staff: RosterPerson[]; today: string; onClose: () => void; onDone: () => void }) {
  const { success, error: showError } = useToast();
  const [people, setPeople] = useState<string[]>([]);
  const [from, setFrom] = useState(addDays(today, 1));
  const [to, setTo] = useState(addDays(today, 1));
  const [mode, setMode] = useState<'skip' | 'restore'>('skip');
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const body = (dryRun: boolean) => ({ userIds: people, from, to, dryRun });
  const problem = () => (!people.length ? 'Choose at least one person.' : !from || !to ? 'Choose the dates.' : to < from ? 'The last day is before the first day.' : null);

  const run = async (dryRun: boolean) => {
    const p = problem();
    if (p) return showError('Check the form', p);
    setBusy(true);
    try {
      if (mode === 'skip') {
        const res = await shiftScheduleApi.skipDays(storeId, body(dryRun));
        const n = res.data?.removedShifts ?? 0;
        if (dryRun) { setNote(`${n} repeating shift${n === 1 ? '' : 's'} would be removed.`); return; }
        success('Days off saved', `${n} shift${n === 1 ? '' : 's'} removed.`);
      } else {
        const res = await shiftScheduleApi.restoreDays(storeId, body(dryRun));
        const n = res.data?.restoredDays ?? 0;
        if (dryRun) { setNote(`${n} day${n === 1 ? '' : 's'} would go back to the repeating schedule.`); return; }
        success('Repeat restored', `${res.data?.restoredShifts ?? 0} shift${res.data?.restoredShifts === 1 ? '' : 's'} are back.`);
      }
      onDone();
    } catch (err) {
      showError('Could not save', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Days off from the repeat"
      description="For leave or a holiday. Only repeating shifts are affected; shifts you planned by hand stay."
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant="outline" onClick={() => run(true)} disabled={busy}>Preview</Button>
          <Button onClick={() => run(false)} disabled={busy}>{busy ? 'Saving…' : mode === 'skip' ? 'Mark days off' : 'Restore the repeat'}</Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex gap-2" role="group" aria-label="What to do">
          {(['skip', 'restore'] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => { setMode(m); setNote(null); }}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${mode === m ? 'border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-500/10 dark:text-primary-300' : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800'}`}>
              {m === 'skip' ? 'Mark days off' : 'Bring the repeat back'}
            </button>
          ))}
        </div>
        <fieldset>
          <legend className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">People</legend>
          <div className="max-h-36 overflow-y-auto rounded-xl border border-neutral-200 dark:border-neutral-700 divide-y divide-neutral-100 dark:divide-neutral-800">
            {staff.map((s) => (
              <label key={s.id} className="flex items-center gap-3 px-3 py-2 text-sm cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
                <input type="checkbox" className="h-4 w-4 rounded accent-primary-600" checked={people.includes(s.id)} onChange={() => { setPeople(people.includes(s.id) ? people.filter((x) => x !== s.id) : [...people, s.id]); setNote(null); }} />
                <span className="text-neutral-900 dark:text-white">{s.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="From" type="date" value={from} min={today} onChange={(e) => { setFrom(e.target.value); if (to < e.target.value) setTo(e.target.value); setNote(null); }} />
          <Input label="To" type="date" value={to} min={from} onChange={(e) => { setTo(e.target.value); setNote(null); }} />
        </div>
        {note && <div role="status" className="rounded-xl px-4 py-3 text-sm bg-neutral-50 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200">{note}</div>}
      </div>
    </Modal>
  );
}
