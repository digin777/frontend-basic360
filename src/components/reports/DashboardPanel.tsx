'use client';

import { useMemo } from 'react';
import { Clock, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { TableSkeleton } from '@/components/ui/Loading';
import { reportsApi } from '@/lib/api/reports';
import { formatMoney } from '@/lib/currency';
import { hourLabel, methodLabel } from '@/lib/reportFormat';
import { BarChart, DeltaChip, Legend, ShareRow, StatCard, type BarDatum } from './charts';
import { useReport } from './useReport';

const COMPARE_LABEL: Record<string, string> = { yesterday: 'Yesterday', lastWeek: 'Same day last week', lastMonth: 'Same day last month' };
const money = (cents: number, currency: string) => formatMoney((cents / 100).toFixed(2), currency);

/** Today so far, set against the same time of day on earlier days. Refreshes by itself every minute while the tab is open. */
export function DashboardPanel({ storeId }: { storeId: string }) {
  const { data: r, loading, failed, reload } = useReport(() => reportsApi.dashboard(storeId), [storeId], { everyMs: 60_000 });
  const cur = r?.currency ?? 'USD';
  const hours = useMemo<BarDatum[]>(() => (r ? r.hours.today.map((h, i) => ({
    key: String(h.hour), label: hourLabel(h.hour), value: h.grossInCents, compare: r.hours.yesterday[i]?.grossInCents ?? 0,
    detail: [`${h.count} sale${h.count === 1 ? '' : 's'} today`, `${r.hours.yesterday[i]?.count ?? 0} yesterday`],
  })) : []), [r]);

  if (loading && !r) return <div className="p-6"><TableSkeleton rows={4} columns={4} /></div>;
  if (!r) return (
    <div className="p-6 text-sm text-neutral-600 dark:text-neutral-400">
      The dashboard could not be loaded. <Button variant="outline" size="sm" onClick={reload}>Try again</Button>
    </div>
  );
  const yest = r.comparisons.find((c) => c.label === 'yesterday');
  const totalPay = r.payments.reduce((a, p) => a + p.grossInCents, 0);
  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-neutral-500 dark:text-neutral-400">
        <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4" aria-hidden /> Today, {r.date}, up to {r.asOf} ({r.timezone})</span>
        <button type="button" onClick={reload} className="inline-flex items-center gap-1 text-primary-700 hover:underline dark:text-primary-300"><RefreshCw className="h-3.5 w-3.5" aria-hidden /> Refresh</button>
        {failed && <span className="text-warning-700 dark:text-warning-300">Showing the last figures; the latest refresh failed.</span>}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Sales today" value={money(r.totals.grossInCents, cur)} change={yest?.change.salesInCents} changeLabel="vs yesterday so far" hint={`${r.totals.sales} sale${r.totals.sales === 1 ? '' : 's'}`} />
        <StatCard label="Net sales" value={money(r.totals.netInCents, cur)} change={yest?.change.netInCents} changeLabel="vs yesterday so far" hint="after refunds, without tax" />
        <StatCard label="Average sale" value={money(r.totals.averageSaleInCents, cur)} change={yest?.change.averageSale} changeLabel="vs yesterday so far" hint={`${r.totals.unitsPerSale} item${r.totals.unitsPerSale === 1 ? '' : 's'} per sale`} />
        {r.profit
          ? <StatCard label="Profit today" value={money(r.profit.profitInCents, cur)} hint={r.profit.marginPercent === null ? 'No costs entered for today\'s items' : `${r.profit.marginPercent}% margin, on ${r.profit.coveragePercent ?? 0}% of sales with a cost`} />
          : <StatCard label="Refunds today" value={money(r.totals.refundsInCents, cur)} hint={`${r.totals.refunds} refund${r.totals.refunds === 1 ? '' : 's'}`} />}
      </div>

      <section aria-label="Compared with earlier days">
        <h2 className="mb-2 text-sm font-semibold text-neutral-900 dark:text-white">Same time of day, earlier</h2>
        <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800">
          <table className="w-full text-sm">
            <thead><tr className="bg-neutral-50 text-left text-xs uppercase tracking-wider text-neutral-500 dark:bg-neutral-800/50">
              <th className="px-4 py-2.5">Day</th><th className="px-4 py-2.5 text-right">Sales</th><th className="px-4 py-2.5 text-right">Transactions</th><th className="px-4 py-2.5 text-right">Net</th><th className="px-4 py-2.5 text-right">Today is</th>
            </tr></thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {r.comparisons.map((c) => (
                <tr key={c.label}>
                  <td className="whitespace-nowrap px-4 py-2.5"><span className="font-medium text-neutral-900 dark:text-white">{COMPARE_LABEL[c.label]}</span> <span className="text-neutral-500">{c.date}</span></td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{money(c.totals.grossInCents, cur)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{c.totals.sales}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{money(c.totals.netInCents, cur)}</td>
                  <td className="px-4 py-2.5 text-right"><DeltaChip change={c.change.salesInCents} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-label="Sales by hour">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">Sales by hour</h2>
          <Legend items={[{ label: 'Today', className: 'bg-primary-500 dark:bg-primary-400' }, { label: 'Yesterday', className: 'bg-neutral-300 dark:bg-neutral-600' }]} />
        </div>
        <BarChart data={hours} ariaLabel="Sales by hour, today against yesterday" format={(v) => money(v, cur)} labelEvery={4} compareLabel="Yesterday" />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-label="Top products today">
          <h2 className="mb-1 text-sm font-semibold text-neutral-900 dark:text-white">Top products today</h2>
          {r.topProducts.length === 0 ? <p className="text-sm text-neutral-500">No sales yet today.</p> : (
            <ul>{r.topProducts.map((p) => (
              <ShareRow key={p.productId ?? p.name} name={p.name} value={money(p.revenueInCents, cur)} share={(p.revenueInCents / Math.max(1, r.topProducts[0].revenueInCents)) * 100} sub={`${p.quantity} sold`} />
            ))}</ul>
          )}
        </section>
        <section aria-label="Payment methods today">
          <h2 className="mb-1 text-sm font-semibold text-neutral-900 dark:text-white">How customers paid</h2>
          {r.payments.length === 0 ? <p className="text-sm text-neutral-500">No sales yet today.</p> : (
            <ul>{r.payments.map((p) => (
              <ShareRow key={p.method} name={methodLabel(p.method)} value={money(p.grossInCents, cur)} share={totalPay > 0 ? (p.grossInCents / totalPay) * 100 : 0}
                sub={`${p.sales} sale${p.sales === 1 ? '' : 's'}${p.refunds ? `, ${money(p.refundsInCents, cur)} refunded` : ''}`} />
            ))}</ul>
          )}
        </section>
      </div>
      {r.excluded.otherCurrencySales > 0 && <p className="text-xs text-neutral-500">{r.excluded.otherCurrencySales} sale(s) recorded in another currency are not included.</p>}
    </div>
  );
}
