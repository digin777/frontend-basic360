'use client';

import { useMemo } from 'react';
import { WEEKDAYS } from '@/lib/shiftTime';
import type { PatternSlotInput, ShiftType } from '@/lib/api/shiftSchedule';

/** One shift on one day of the rotation, as the form holds it. `typeId` empty means custom times. */
export interface Entry { typeId: string; start: string; end: string; name: string }
export type Cells = Record<string, Entry[]>;
export const keyOf = (week: number, weekday: number) => `${week}-${weekday}`;

export const emptyCells = (): Cells => ({});

/** Existing slots as form cells: a shift type that is still active stays linked to it, anything else keeps its own times. */
export function cellsOf(pattern: { slots: Array<{ week: number; weekday: number; startTime: string; endTime: string; name: string; definitionId: string | null }> } | null, types: ShiftType[]): Cells {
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


/** The form's cells as the shifts the API takes. */
export function slotInputs(cells: Cells, cycle: number): PatternSlotInput[] {
  const out: PatternSlotInput[] = [];
  for (let week = 0; week < cycle; week++) {
    for (const w of WEEKDAYS) {
      for (const e of cells[keyOf(week, w.n)] ?? []) {
        out.push(e.typeId ? { week, weekday: w.n, shiftTypeId: e.typeId } : { week, weekday: w.n, startTime: e.start, endTime: e.end, ...(e.name ? { name: e.name } : {}) });
      }
    }
  }
  return out;
}

/** The weekly grid: for each week of the rotation and each weekday, the shifts (a shift type, or custom times). */
export function SlotGrid({ cycle, cells, types, onChange }: { cycle: number; cells: Cells; types: ShiftType[]; onChange: (next: Cells) => void }) {
  const activeTypes = useMemo(() => types.filter((t) => t.isActive), [types]);
  const setCell = (week: number, weekday: number, next: Entry[]) => onChange({ ...cells, [keyOf(week, weekday)]: next });
  const defaultEntry = (): Entry => ({ typeId: activeTypes[0]?.id ?? '', start: activeTypes[0]?.startTime ?? '09:00', end: activeTypes[0]?.endTime ?? '17:00', name: activeTypes[0]?.name ?? '' });
  return (
    <>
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

    </>
  );
}
