'use client';

import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { TableSkeleton } from '@/components/ui/Loading';
import { reportsApi, type FinancialReport } from '@/lib/api/reports';
import { formatMoney } from '@/lib/currency';
import { downloadCsv } from '@/lib/csv';
import { bucketLabel, methodLabel, plainMoney, rangeFor, rangeProblem, type Preset } from '@/lib/reportFormat';
import { BarChart, ShareRow, StatCard, type BarDatum } from './charts';
import { DateRangeBar } from './DateRangeBar';
import { useReport } from './useReport';

const money = (cents: number, currency: string) => formatMoney((cents / 100).toFixed(2), currency);
const TH = 'px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-neutral-500 whitespace-nowrap';

function exportFinancial(r: FinancialReport) {
  const c = r.costOfGoods;
  downloadCsv(`financial-${r.from}-to-${r.to}.csv`, [
    ['Line', 'Amount', 'Currency'],
    ['Sales with tax', plainMoney(r.revenue.grossInCents), r.currency], ['Tax collected', plainMoney(r.revenue.taxInCents), r.currency], ['Revenue without tax', plainMoney(r.revenue.netInCents), r.currency],
    ['Refunds with tax', plainMoney(r.revenue.refundsInCents), r.currency], ['Net revenue after refunds', plainMoney(r.revenue.netAfterRefundsInCents), r.currency],
    ...(c ? [['Cost of goods', plainMoney(c.cogsInCents), r.currency], ['Gross profit', plainMoney(c.grossProfitInCents), r.currency], ['Revenue with no cost entered', plainMoney(c.uncoveredRevenueInCents), r.currency]] : []),
    [], ['Tax rate', 'Place', 'Rate %', 'Taxable', 'Tax', 'Sales'],
    ...r.tax.byRate.map((t) => [t.name, t.jurisdiction ?? '', t.ratePercent, plainMoney(t.taxableInCents), plainMoney(t.taxInCents), t.sales]),
    [], ['Refund reason', 'Count', 'Amount'], ...r.refunds.byReason.map((x) => [x.reason, x.count, plainMoney(x.totalInCents)]),
    [], ['Payment method', 'Sales', 'Takings', 'Refunded', 'Net'], ...r.payments.map((p) => [methodLabel(p.method), p.sales, plainMoney(p.grossInCents), plainMoney(p.refundsInCents), plainMoney(p.netInCents)]),
  ]);
}

/** Money in and out for a period: revenue, tax, refunds, how people paid, and (with reports.profit) cost of goods and gross profit. */
export function FinancialPanel({ storeId, today }: { storeId: string; today: string }) {
  const [preset, setPreset] = useState<Preset>('last30');
  const [custom, setCustom] = useState(() => rangeFor('last30', today));
  const range = preset === 'custom' ? custom : rangeFor(preset, today);
  const problem = rangeProblem(range.from, range.to);
  const { data: r, loading } = useReport(() => reportsApi.financial(storeId, { from: range.from, to: range.to }), [storeId, range.from, range.to], { skip: !!problem });
  const cur = r?.currency ?? 'USD';
  const by = r?.groupBy ?? 'day';
  const bars = useMemo<BarDatum[]>(() => (r ? r.series.map((s) => ({ key: s.key, label: bucketLabel(s.key, by), value: s.netInCents, partial: s.partial, detail: [`${s.sales} sale${s.sales === 1 ? '' : 's'}`] })) : []), [r, by]);
  const payTotal = r?.payments.reduce((a, p) => a + p.grossInCents, 0) ?? 0;
  const c = r?.costOfGoods;

  return (
    <div>
      <DateRangeBar preset={preset} onPreset={setPreset} custom={custom} onCustom={setCustom} problem={problem}>
        <Button variant="outline" size="sm" leftIcon={<Download className="h-4 w-4" />} disabled={!r} onClick={() => r && exportFinancial(r)}>Export CSV</Button>
      </DateRangeBar>
      {loading && !r ? <div className="p-6"><TableSkeleton rows={4} columns={4} /></div> : !r ? <p className="p-6 text-sm text-neutral-500">{problem ?? 'Nothing to show.'}</p> : (
        <div className={`space-y-6 p-6 ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
          <p className="text-xs text-neutral-500">{r.from} to {r.to} ({r.days} day{r.days === 1 ? '' : 's'}), the store&apos;s own days ({r.timezone}).</p>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Net revenue" value={money(r.revenue.netAfterRefundsInCents, cur)} change={r.revenue.changePercent} changeLabel="vs before" hint="after refunds, without tax" />
            <StatCard label="Sales with tax" value={money(r.revenue.grossInCents, cur)} hint={`${r.revenue.sales} sale${r.revenue.sales === 1 ? '' : 's'}`} />
            <StatCard label="Tax kept" value={money(r.tax.netInCents, cur)} hint={`${money(r.tax.collectedInCents, cur)} collected, ${money(r.tax.refundedInCents, cur)} refunded`} />
            <StatCard label="Refunds" value={money(r.refunds.totalInCents, cur)} hint={`${r.refunds.count} refund${r.refunds.count === 1 ? '' : 's'}${r.refunds.ratePercent !== null ? `, ${r.refunds.ratePercent}% of sales` : ''}`} />
            {c && <StatCard label="Cost of goods" value={money(c.cogsInCents, cur)} hint="of items that have a cost price" />}
            {c && <StatCard label="Gross profit" value={money(c.grossProfitInCents, cur)} tone={c.coveragePercent !== null && c.coveragePercent < 100 ? 'warning' : 'default'}
              hint={c.marginPercent === null ? 'No costs entered for these items' : `${c.marginPercent}% margin on ${c.coveragePercent}% of revenue`} />}
          </div>
          {c && c.uncoveredRevenueInCents > 0 && <p className="text-xs text-neutral-500">{money(c.uncoveredRevenueInCents, cur)} of revenue is from items with no cost price, so it has no cost of goods and is left out of the profit above. {c.note}</p>}

          <section aria-label="Net revenue over time">
            <h2 className="mb-2 text-sm font-semibold text-neutral-900 dark:text-white">Net revenue by {by}</h2>
            <BarChart data={bars} ariaLabel={`Net revenue by ${by}`} format={(v) => money(v, cur)} labelEvery={Math.max(1, Math.ceil(bars.length / 12))} />
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section aria-label="Tax by rate">
              <h2 className="mb-2 text-sm font-semibold text-neutral-900 dark:text-white">Tax by rate</h2>
              {r.tax.byRate.length === 0 ? <p className="text-sm text-neutral-500">No sales in this period.</p> : (
                <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800">
                  <table className="w-full text-sm">
                    <thead><tr className="bg-neutral-50 text-right dark:bg-neutral-800/50"><th className={`${TH} text-left`}>Rate</th><th className={TH}>Taxable</th><th className={TH}>Tax</th></tr></thead>
                    <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                      {r.tax.byRate.map((t) => (
                        <tr key={`${t.rateId ?? 'none'}-${t.ratePercent}`} className="text-right tabular-nums">
                          <td className="px-4 py-2 text-left font-medium text-neutral-900 dark:text-white">{t.name}<span className="ml-2 text-xs font-normal text-neutral-500">{t.ratePercent}%{t.jurisdiction ? `, ${t.jurisdiction}` : ''}</span></td>
                          <td className="px-4 py-2">{money(t.taxableInCents, cur)}</td><td className="px-4 py-2">{money(t.taxInCents, cur)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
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

          <section aria-label="Refunds by reason">
            <h2 className="mb-2 text-sm font-semibold text-neutral-900 dark:text-white">Refunds by reason</h2>
            {r.refunds.count === 0 ? <p className="text-sm text-neutral-500">No refunds in this period.</p> : (
              <ul>{r.refunds.byReason.map((x) => (
                <ShareRow key={x.reason} name={x.reason} value={money(x.totalInCents, cur)} share={r.refunds.totalInCents > 0 ? (x.totalInCents / r.refunds.totalInCents) * 100 : 0} sub={`${x.count} refund${x.count === 1 ? '' : 's'}`} />
              ))}</ul>
            )}
            {r.refunds.count > 0 && <p className="mt-1 text-xs text-neutral-500">{r.refunds.restocked} of {r.refunds.count} refund{r.refunds.count === 1 ? '' : 's'} put the items back into stock.</p>}
          </section>
          <p className="text-xs text-neutral-500">{r.invoices.note}</p>
          {r.excluded.otherCurrencySales > 0 && <p className="text-xs text-neutral-500">{r.excluded.otherCurrencySales} sale(s) recorded in another currency are not included.</p>}
        </div>
      )}
    </div>
  );
}
