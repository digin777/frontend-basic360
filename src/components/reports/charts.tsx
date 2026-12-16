'use client';

import { useId, useState, type ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { changeLabel, compactMoney, niceMax } from '@/lib/reportFormat';

/** A change on an earlier period: an arrow and a sign as well as colour, so it reads without colour. Up is good for takings, so green. */
export function DeltaChip({ change, label, inverse = false }: { change: number | null | undefined; label?: string; inverse?: boolean }) {
  const c = changeLabel(change);
  const good = c.direction === 'up' ? !inverse : c.direction === 'down' ? inverse : null;
  const Icon = c.direction === 'up' ? ArrowUpRight : c.direction === 'down' ? ArrowDownRight : Minus;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 text-xs tabular-nums">
      <span className={cn('inline-flex items-center gap-1 whitespace-nowrap font-medium',
        c.direction === 'none' ? 'text-neutral-400' : c.direction === 'flat' ? 'text-neutral-500' : good ? 'text-success-700 dark:text-success-300' : 'text-error-700 dark:text-error-300')}>
        <Icon className="h-3.5 w-3.5" aria-hidden />
        <span>{c.text}</span>
      </span>
      {label && <span className="whitespace-nowrap font-normal text-neutral-500 dark:text-neutral-400">{label}</span>}
    </span>
  );
}

export function StatCard({ label, value, hint, change, changeLabel: cl, tone }: { label: string; value: string; hint?: ReactNode; change?: number | null; changeLabel?: string; tone?: 'default' | 'warning' }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white px-4 py-3 dark:border-neutral-800 dark:bg-neutral-900" data-testid="stat">
      <div className="text-xs font-medium uppercase tracking-wider text-neutral-500">{label}</div>
      <div className={cn('mt-1 text-2xl font-semibold tabular-nums', tone === 'warning' ? 'text-warning-700 dark:text-warning-300' : 'text-neutral-900 dark:text-white')}>{value}</div>
      {change !== undefined && <div className="mt-0.5"><DeltaChip change={change} label={cl} /></div>}
      {hint && <div className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">{hint}</div>}
    </div>
  );
}

export function Legend({ items }: { items: Array<{ label: string; className: string }> }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-600 dark:text-neutral-400">
      {items.map((i) => (
        <li key={i.label} className="inline-flex items-center gap-1.5"><span className={cn('h-2.5 w-2.5 rounded-sm', i.className)} aria-hidden />{i.label}</li>
      ))}
    </ul>
  );
}

export interface BarDatum {
  key: string;
  label: string;
  value: number;
  /** A second, lighter bar beside this one (for example yesterday at the same hour). */
  compare?: number;
  /** Lines shown in the hover box under the label. */
  detail?: string[];
  /** The period is not over yet. */
  partial?: boolean;
}

/**
 * A plain bar chart in HTML: thin bars, rounded tops, a 2px gap, recessive grid, one hue. Hover or focus a bar for its figures.
 * Every bar is also reachable as a table by the parent ("Show table"), so the numbers never depend on seeing the chart.
 */
export function BarChart({ data, ariaLabel, format, height = 176, labelEvery = 1, compareLabel }: {
  data: BarDatum[]; ariaLabel: string; format: (v: number) => string; height?: number; labelEvery?: number; compareLabel?: string;
}) {
  const [active, setActive] = useState<string | null>(null);
  const id = useId();
  const max = niceMax(Math.max(0, ...data.map((d) => Math.max(d.value, d.compare ?? 0))));
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const hasCompare = data.some((d) => d.compare !== undefined);
  const shown = data.find((d) => d.key === active);
  return (
    <div role="group" aria-label={ariaLabel} className="w-full" data-testid="bar-chart">
      <div className="flex gap-2">
        <div className="relative w-10 shrink-0 text-right text-[11px] tabular-nums text-neutral-500" style={{ height }} aria-hidden>
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ bottom: `${t * 100}%`, transform: 'translateY(50%)' }}>{compactMoney(max * t)}</span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1" style={{ height }}>
          {ticks.map((t) => (
            <div key={t} className="absolute inset-x-0 border-t border-neutral-200/70 dark:border-neutral-800" style={{ bottom: `${t * 100}%` }} aria-hidden />
          ))}
          <div className="absolute inset-0 flex items-end gap-[2px]">
            {data.map((d) => {
              const h = Math.max(d.value > 0 ? 2 : 0, (d.value / max) * 100);
              const hc = d.compare ? Math.max(2, (d.compare / max) * 100) : 0;
              return (
                <button
                  key={d.key} type="button" aria-describedby={active === d.key ? `${id}-tip` : undefined}
                  aria-label={`${d.label}: ${format(d.value)}${d.partial ? ' (not over yet)' : ''}`}
                  onMouseEnter={() => setActive(d.key)} onMouseLeave={() => setActive((a) => (a === d.key ? null : a))}
                  onFocus={() => setActive(d.key)} onBlur={() => setActive((a) => (a === d.key ? null : a))}
                  className="group relative flex h-full min-w-0 flex-1 items-end justify-center gap-px outline-none"
                >
                  <span className="absolute inset-0 rounded-sm group-hover:bg-neutral-100/70 group-focus-visible:bg-neutral-100 dark:group-hover:bg-neutral-800/60 dark:group-focus-visible:bg-neutral-800" aria-hidden />
                  {hasCompare && <span className="relative w-full max-w-[10px] rounded-t-[4px] bg-neutral-300 dark:bg-neutral-600" style={{ height: `${hc}%` }} aria-hidden />}
                  <span className={cn('relative w-full max-w-[18px] rounded-t-[4px] bg-primary-500 dark:bg-primary-400', d.partial && 'opacity-60')} style={{ height: `${h}%` }} aria-hidden />
                </button>
              );
            })}
          </div>
          {shown && (
            <div id={`${id}-tip`} role="tooltip"
              className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-neutral-700 dark:bg-neutral-900"
              style={{ left: `${((data.findIndex((d) => d.key === shown.key) + 0.5) / data.length) * 100}%`, bottom: `calc(${Math.min(92, (shown.value / max) * 100)}% + 10px)` }}>
              <div className="font-medium text-neutral-900 dark:text-white">{shown.label}{shown.partial ? ' (not over yet)' : ''}</div>
              <div className="tabular-nums text-neutral-700 dark:text-neutral-300">{format(shown.value)}</div>
              {shown.compare !== undefined && compareLabel && <div className="tabular-nums text-neutral-500">{compareLabel}: {format(shown.compare)}</div>}
              {shown.detail?.map((l) => <div key={l} className="text-neutral-500 dark:text-neutral-400">{l}</div>)}
            </div>
          )}
        </div>
      </div>
      <div className="mt-1 flex gap-2">
        <div className="w-10 shrink-0" />
        <div className="flex min-w-0 flex-1 gap-[2px]" aria-hidden>
          {data.map((d, i) => (
            <span key={d.key} className="relative h-4 min-w-0 flex-1 text-[11px] text-neutral-500">
              {i % labelEvery === 0 && <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap">{d.label}</span>}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** One row of a horizontal share list: a name, a thin bar for its share, and the figure. */
export function ShareRow({ name, value, share, sub }: { name: string; value: string; share: number; sub?: string }) {
  return (
    <li className="py-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="min-w-0 truncate text-neutral-800 dark:text-neutral-200">{name}</span>
        <span className="shrink-0 tabular-nums text-neutral-900 dark:text-white">{value}</span>
      </div>
      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800" aria-hidden>
        <div className="h-full rounded-full bg-primary-500 dark:bg-primary-400" style={{ width: `${Math.max(0, Math.min(100, share))}%` }} />
      </div>
      {sub && <div className="mt-0.5 text-xs text-neutral-500">{sub}</div>}
    </li>
  );
}
