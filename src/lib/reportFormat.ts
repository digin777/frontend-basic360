import { addDays, mondayOf } from './shiftTime';

export type Preset = 'today' | 'yesterday' | 'last7' | 'last30' | 'thisWeek' | 'lastWeek' | 'thisMonth' | 'lastMonth' | 'custom';
export const PRESETS: Array<{ id: Preset; label: string }> = [
  { id: 'today', label: 'Today' }, { id: 'yesterday', label: 'Yesterday' }, { id: 'last7', label: 'Last 7 days' }, { id: 'last30', label: 'Last 30 days' },
  { id: 'thisWeek', label: 'This week' }, { id: 'lastWeek', label: 'Last week' }, { id: 'thisMonth', label: 'This month' }, { id: 'lastMonth', label: 'Last month' },
  { id: 'custom', label: 'Custom dates' },
];

/** First and last day of the month before `ymd`'s month. */
function previousMonth(ymd: string): { from: string; to: string } {
  const to = addDays(`${ymd.slice(0, 8)}01`, -1);
  return { from: `${to.slice(0, 8)}01`, to };
}

/** A period as store-local dates. `today` is the store's own today, never the browser's. */
export function rangeFor(preset: Preset, today: string): { from: string; to: string } {
  switch (preset) {
    case 'today': return { from: today, to: today };
    case 'yesterday': return { from: addDays(today, -1), to: addDays(today, -1) };
    case 'last7': return { from: addDays(today, -6), to: today };
    case 'last30': return { from: addDays(today, -29), to: today };
    case 'thisWeek': return { from: mondayOf(today), to: addDays(mondayOf(today), 6) > today ? today : addDays(mondayOf(today), 6) };
    case 'lastWeek': return { from: addDays(mondayOf(today), -7), to: addDays(mondayOf(today), -1) };
    case 'thisMonth': return { from: `${today.slice(0, 8)}01`, to: today };
    case 'lastMonth': return previousMonth(today);
    default: return { from: addDays(today, -6), to: today };
  }
}

export const MAX_DAYS = 366;
const dayCount = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;

/** Why a range cannot be reported, or null when it is fine. Same rules as the API so a bad range never costs a request. */
export function rangeProblem(from: string, to: string): string | null {
  if (!from || !to) return 'Choose the dates.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return 'Choose valid dates.';
  if (to < from) return 'The last day is before the first day.';
  if (dayCount(from, to) > MAX_DAYS) return `Choose at most ${MAX_DAYS} days.`;
  return null;
}

export interface ChangeLabel { text: string; direction: 'up' | 'down' | 'flat' | 'none' }
/** "+12.5%" / "-3.0%" / "0%"; null (nothing to compare with) is "New", never a fake percentage. `previous` 0 and `current` > 0 reaches here as null. */
export function changeLabel(change: number | null | undefined): ChangeLabel {
  if (change === null || change === undefined || !Number.isFinite(change)) return { text: 'No earlier data', direction: 'none' };
  if (change === 0) return { text: '0%', direction: 'flat' };
  return { text: `${change > 0 ? '+' : '-'}${Math.abs(change).toFixed(1)}%`, direction: change > 0 ? 'up' : 'down' };
}

const METHOD_LABELS: Record<string, string> = { cash: 'Cash', card: 'Card', mobile: 'Mobile', other: 'Other', gift_card: 'Gift card', store_credit: 'Store credit' };
export const methodLabel = (m: string): string => METHOD_LABELS[m] ?? (m ? m.charAt(0).toUpperCase() + m.slice(1).replace(/_/g, ' ') : 'Other');

/** 0 -> "12 am", 13 -> "1 pm". */
export function hourLabel(h: number): string {
  const ap = h < 12 ? 'am' : 'pm';
  const n = h % 12 === 0 ? 12 : h % 12;
  return `${n} ${ap}`;
}

/** Whole minor units -> a plain number string for CSV and tables (no symbol: the currency is its own column). */
export const plainMoney = (cents: number): string => (cents / 100).toFixed(2);

/** A compact axis label: 12400 cents -> "124", 1250000 -> "12.5k". */
export function compactMoney(cents: number): string {
  const v = Math.abs(cents) / 100;
  const sign = cents < 0 ? '-' : '';
  if (v >= 1_000_000) return `${sign}${(v / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (v >= 1000) return `${sign}${(v / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return `${sign}${v % 1 === 0 ? v.toFixed(0) : v.toFixed(1)}`;
}

/** A label for a series bucket: a day, the start of a week, or a month. */
export function bucketLabel(key: string, by: 'day' | 'week' | 'month'): string {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const month = dt.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
  if (by === 'month') return `${month} ${y}`;
  return `${month} ${d}`;
}

/** Nice round ceiling for a bar chart axis so gridlines land on tidy numbers. */
export function niceMax(value: number): number {
  if (value <= 0) return 1;
  const exp = Math.pow(10, Math.floor(Math.log10(value)));
  const f = value / exp;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nice * exp;
}
