import type { HoursRange, RosterEffect, StoreDay } from '@/lib/api/storeHours';

const HHMM = /^\d{2}:\d{2}$/;

/** A time input only accepts HH:MM. */
export const toInput = (t: string): string => (HHMM.test(t) ? t : '');

/** "25 Dec 2026" or "24 Dec – 26 Dec 2026". Dates are plain calendar days, so no time zone is involved. */
export function formatDateRange(start: string, end: string): string {
  const f = (ymd: string, year: boolean) => {
    const [y, m, d] = ymd.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}), timeZone: 'UTC' });
  };
  if (start === end) return f(start, true);
  return start.slice(0, 4) === end.slice(0, 4) ? `${f(start, false)} – ${f(end, true)}` : `${f(start, true)} – ${f(end, true)}`;
}

/** What is wrong with a list of opening periods, in plain words, or null. Touching periods are fine. */
export function rangesProblem(ranges: HoursRange[]): string | null {
  if (ranges.length === 0) return 'Add the hours the store is open';
  for (const r of ranges) {
    if (!HHMM.test(r.open) || !HHMM.test(r.close)) return 'Fill in every opening and closing time';
    if (r.open >= r.close) return `An opening period must close after it opens (${r.open} to ${r.close})`;
  }
  const sorted = [...ranges].sort((a, b) => (a.open < b.open ? -1 : 1));
  for (let i = 1; i < sorted.length; i++) if (sorted[i].open < sorted[i - 1].close) return 'Opening periods overlap';
  return null;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * A sentence about what a change does to planned shifts, or null when nothing happens.
 * `preview` words it as a forecast ("will be taken off") rather than a result.
 */
export function describeRosterEffect(e: RosterEffect | null | undefined, preview = false): string | null {
  if (!e) return null;
  const parts: string[] = [];
  if (e.removed) parts.push(`${plural(e.removed, 'repeating shift')} ${preview ? 'will be taken off the roster' : 'taken off the roster'}`);
  if (e.regenerated) parts.push(`${plural(e.regenerated, 'repeating shift')} ${preview ? 'will be planned again' : 'planned again'}`);
  const kept = e.kept.manual + e.kept.started + e.kept.worked + e.kept.repeating;
  if (kept) {
    const why: string[] = [];
    if (e.kept.manual) why.push(`${e.kept.manual} planned by hand`);
    if (e.kept.worked) why.push(`${e.kept.worked} already worked`);
    if (e.kept.started) why.push(`${e.kept.started} already started`);
    if (e.kept.repeating) why.push(`${e.kept.repeating} kept as you asked`);
    parts.push(`${plural(kept, 'shift')} stay (${why.join(', ')})`);
  }
  if (e.outside && e.outside.count > 0) {
    const eg = e.outside.examples[0];
    parts.push(`Warning: ${plural(e.outside.count, 'planned shift')} start${e.outside.count === 1 ? 's' : ''} or end${e.outside.count === 1 ? 's' : ''} outside the open hours and stay${e.outside.count === 1 ? 's' : ''} as planned${eg ? ` (for example ${eg.date}, ${eg.from}–${eg.to})` : ''}. Move ${e.outside.count === 1 ? 'it' : 'them'} on the roster if the store will be closed then`);
  }
  return parts.length ? `${parts.join('; ')}.`.replace(/^./, (c) => c.toUpperCase()) : null;
}

/** A short label for today's status, for banners: null when there is nothing to say. */
export function storeDayLabel(d: StoreDay | null | undefined): string | null {
  if (!d || d.source !== 'exception') return null;
  if (d.status === 'closed') return d.name ? `Closed today: ${d.name}` : 'Closed today';
  return `${d.name ? `${d.name}: ` : ''}open ${d.ranges.map((r) => `${r.open}–${r.close}`).join(', ')} today, closed the rest of the day`;
}
