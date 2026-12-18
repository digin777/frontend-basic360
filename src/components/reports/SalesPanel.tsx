'use client';

import { useMemo, useState } from 'react';
import { Download, Table2, BarChart3 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { TableSkeleton } from '@/components/ui/Loading';
import { reportsApi, type GroupBy, type SalesReport } from '@/lib/api/reports';
import { formatMoney } from '@/lib/currency';
import { downloadCsv } from '@/lib/csv';
import { bucketLabel, hourLabel, methodLabel, plainMoney, rangeFor, rangeProblem, type Preset } from '@/lib/reportFormat';
import { BarChart, Legend, ShareRow, StatCard, type BarDatum } from './charts';
import { DateRangeBar } from './DateRangeBar';
import { useReport } from './useReport';

const money = (cents: number, currency: string) => formatMoney((cents / 100).toFixed(2), currency);
const TH = 'px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-neutral-500';

function exportSales(r: SalesReport) {
  downloadCsv(`sales-${r.from}-to-${r.to}.csv`, [
    ['Period', 'Sales (with tax)', 'Tax', 'Transactions', 'Refunds', 'Refunded', 'Net sales', 'Currency'],
    ...r.series.map((s) => [s.key, plainMoney(s.grossInCents), plainMoney(s.taxInCents), s.sales, s.refunds, plainMoney(s.refundsInCents), plainMoney(s.netInCents), r.currency]),
    [],
    ['Total', plainMoney(r.totals.grossInCents), plainMoney(r.totals.taxInCents), r.totals.sales, r.totals.refunds, plainMoney(r.totals.refundsInCents), plainMoney(r.totals.netInCents), r.currency],
  ]);
}

export function SalesPanel({ storeId, today }: { storeId: string; today: string }) {
  const [preset, setPreset] = useState<Preset>('last7');
  const [custom, setCustom] = useState(() => rangeFor('last7', today));
  const [groupBy, setGroupBy] = useState<GroupBy | ''>('');
  const [asTable, setAsTable] = useState(false);
  const range = preset === 'custom' ? custom : rangeFor(preset, today);
  const problem = rangeProblem(range.from, range.to);
  const { data: r, loading } = useReport(() => reportsApi.sales(storeId, { from: range.from, to: range.to, groupBy: groupBy || undefined }), [storeId, range.from, range.to, groupBy], { skip: !!problem });
  const cur = r?.currency ?? 'USD';
  const by = r?.groupBy ?? 'day';
  const closed = useMemo(() => new Map((r?.closedDays ?? []).map((c) => [c.date, c.name])), [r]);
  const bars = useMemo<BarDatum[]>(() => (r ? r.series.map((s) => {
    // Only a daily bar can be marked: a week or month bar covers days that were open too.
    const shut = by === 'day' && closed.has(s.key);
    return {
      key: s.key, label: bucketLabel(s.key, by), value: s.netInCents, partial: s.partial,
      detail: [...(shut ? [`Closed${closed.get(s.key) ? `: ${closed.get(s.key)}` : ''}`] : []), `${s.sales} sale${s.sales === 1 ? '' : 's'}, ${money(s.grossInCents, cur)} with tax`, ...(s.refunds ? [`${s.refunds} refund${s.refunds === 1 ? '' : 's'}, ${money(s.refundsInCents, cur)}`] : [])],
    };
  }) : []), [r, by, cur, closed]);
  const hourBars = useMemo<BarDatum[]>(() => (r ? r.hours.map((h) => ({ key: String(h.hour), label: hourLabel(h.hour), value: h.grossInCents, detail: [`${h.count} sale${h.count === 1 ? '' : 's'}`] })) : []), [r]);
  const payTotal = r?.payments.reduce((a, p) => a + p.grossInCents, 0) ?? 0;

  return (
    <div>
      <DateRangeBar preset={preset} onPreset={setPreset} custom={custom} onCustom={setCustom} problem={problem}>
        <div className="w-36">
          <Select label="Group by" value={groupBy} onChange={(e) => setGroupBy(e.target.value as GroupBy | '')}>
            <option value="">Automatic</option><option value="day">Day</option><option value="week">Week</option><option value="month">Month</option>
          </Select>
        </div>
        <Button variant="outline" size="sm" leftIcon={<Download className="h-4 w-4" />} disabled={!r} onClick={() => r && exportSales(r)}>Export CSV</Button>
      </DateRangeBar>
      {loading && !r ? <div className="p-6"><TableSkeleton rows={4} columns={4} /></div> : !r ? <p className="p-6 text-sm text-neutral-500">{problem ?? 'Nothing to show.'}</p> : (
        <div className={`space-y-6 p-6 ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
          <p className="text-xs text-neutral-500">{r.from} to {r.to} ({r.days} day{r.days === 1 ? '' : 's'}), compared with {r.previous.from} to {r.previous.to}. Days are the store&apos;s own ({r.timezone}).</p>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Sales" value={money(r.totals.grossInCents, cur)} change={r.change.salesInCents} changeLabel="vs before" hint="with tax" />
            <StatCard label="Net sales" value={money(r.totals.netInCents, cur)} change={r.change.netInCents} changeLabel="vs before" hint="after refunds, without tax" />
            <StatCard label="Transactions" value={String(r.totals.sales)} change={r.change.transactions} changeLabel="vs before" hint={`${r.totals.unitsSold} items sold`} />
            <StatCard label="Average sale" value={money(r.totals.averageSaleInCents, cur)} change={r.change.averageSale} changeLabel="vs before" hint={`${r.totals.unitsPerSale} per sale`} />
            <StatCard label="Refunds" value={money(r.totals.refundsInCents, cur)} hint={`${r.totals.refunds} refund${r.totals.refunds === 1 ? '' : 's'}`} />
            <StatCard label="Tax collected" value={money(r.totals.taxInCents, cur)} />
            <StatCard label="Discounts" value={money(r.totals.discountInCents, cur)} />
            {r.profit && <StatCard label="Profit" value={money(r.profit.profitInCents, cur)} tone={r.profit.coveragePercent !== null && r.profit.coveragePercent < 100 ? 'warning' : 'default'}
              hint={r.profit.marginPercent === null ? 'No costs entered for these items' : `${r.profit.marginPercent}% margin on ${r.profit.coveragePercent}% of net sales (items with a cost)`} />}
          </div>

          <section aria-label="Net sales over time">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">Net sales by {by}</h2>
              <button type="button" onClick={() => setAsTable((v) => !v)} aria-pressed={asTable} className="inline-flex items-center gap-1.5 text-sm text-primary-700 hover:underline dark:text-primary-300">
                {asTable ? <BarChart3 className="h-4 w-4" aria-hidden /> : <Table2 className="h-4 w-4" aria-hidden />}{asTable ? 'Show chart' : 'Show table'}
              </button>
            </div>
            {asTable ? (
              <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800">
                <table className="w-full text-sm">
                  <thead><tr className="bg-neutral-50 text-right dark:bg-neutral-800/50"><th className={`${TH} text-left`}>{by === 'day' ? 'Day' : by === 'week' ? 'Week from' : 'Month'}</th><th className={TH}>Sales</th><th className={TH}>Transactions</th><th className={TH}>Refunded</th><th className={TH}>Net</th></tr></thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                    {r.series.map((s) => (
                      <tr key={s.key} className="text-right tabular-nums"><td className="px-4 py-2 text-left">{s.key}{s.partial ? ' (not over yet)' : ''}{by === 'day' && closed.has(s.key) ? ' (closed)' : ''}</td><td className="px-4 py-2">{money(s.grossInCents, cur)}</td><td className="px-4 py-2">{s.sales}</td><td className="px-4 py-2">{money(s.refundsInCents, cur)}</td><td className="px-4 py-2">{money(s.netInCents, cur)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <BarChart data={bars} ariaLabel={`Net sales by ${by}`} format={(v) => money(v, cur)} labelEvery={Math.max(1, Math.ceil(bars.length / 12))} />}
            {r.series.some((s) => s.partial) && <div className="mt-2"><Legend items={[{ label: 'Lighter bar: the period is not over yet', className: 'bg-primary-500/60 dark:bg-primary-400/60' }]} /></div>}
            {(r.closedDays?.length ?? 0) > 0 && (
              <p className="mt-2 text-xs text-neutral-500">
                Closed: {r.closedDays!.map((c) => `${c.date}${c.name ? ` (${c.name})` : ''}`).join(', ')}. Days without sales on these dates are not a slow trade.
              </p>
            )}
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section aria-label="Sales by hour of day">
              <h2 className="mb-2 text-sm font-semibold text-neutral-900 dark:text-white">Busy hours</h2>
              <BarChart data={hourBars} ariaLabel="Sales by hour of the day" format={(v) => money(v, cur)} labelEvery={4} height={140} />
            </section>
            <section aria-label="Payment methods">
              <h2 className="mb-1 text-sm font-semibold text-neutral-900 dark:text-white">How customers paid</h2>
              {r.payments.length === 0 ? <p className="text-sm text-neutral-500">No sales in this period.</p> : (
                <ul>{r.payments.map((p) => (
                  <ShareRow key={p.method} name={methodLabel(p.method)} value={money(p.grossInCents, cur)} share={payTotal > 0 ? (p.grossInCents / payTotal) * 100 : 0}
                    sub={`${p.sales} sale${p.sales === 1 ? '' : 's'}${p.refunds ? `, ${money(p.refundsInCents, cur)} refunded` : ''}`} />
                ))}</ul>
              )}
            </section>
          </div>
          {r.profit && r.profit.uncoveredRevenueInCents > 0 && (
            <p className="text-xs text-neutral-500">Profit only counts items that have a cost price. {money(r.profit.uncoveredRevenueInCents, cur)} of net sales are from items with no cost entered, so their profit is not claimed.</p>
          )}
          {r.excluded.otherCurrencySales > 0 && <p className="text-xs text-neutral-500">{r.excluded.otherCurrencySales} sale(s) recorded in another currency are not included.</p>}
        </div>
      )}
    </div>
  );
}
