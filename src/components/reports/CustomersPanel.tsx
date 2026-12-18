'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { TableSkeleton } from '@/components/ui/Loading';
import { reportsApi, type CustomerReport } from '@/lib/api/reports';
import { formatMoney } from '@/lib/currency';
import { downloadCsv } from '@/lib/csv';
import { plainMoney, rangeFor, rangeProblem, type Preset } from '@/lib/reportFormat';
import { BarChart, ShareRow, StatCard, type BarDatum } from './charts';
import { DateRangeBar } from './DateRangeBar';
import { useReport } from './useReport';

const money = (cents: number, currency: string) => formatMoney((cents / 100).toFixed(2), currency);
const TH = 'px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-neutral-500 whitespace-nowrap';
const pct = (v: number | null) => (v === null ? '—' : `${v}%`);
const tierName = (t: string | null) => (!t || t === 'none' ? 'No tier' : t.charAt(0).toUpperCase() + t.slice(1));

function exportCustomers(r: CustomerReport) {
  downloadCsv(`customers-${r.from}-to-${r.to}.csv`, [
    ['Customer', 'Tier', 'Sales', 'Spent (with tax)', 'Refunded', 'Net', 'Average sale', 'Last purchase', 'Currency'],
    ...r.top.map((c) => [c.name, c.tier ?? '', c.sales, plainMoney(c.grossInCents), plainMoney(c.refundedInCents), plainMoney(c.netInCents), plainMoney(c.averageSaleInCents), c.lastPurchase ?? '', r.currency]),
  ]);
}

/** Who buys: new and returning customers, who spends the most and how loyalty tiers split. Shows names, so it needs the customers permission too. */
export function CustomersPanel({ storeId, today }: { storeId: string; today: string }) {
  const [preset, setPreset] = useState<Preset>('last30');
  const [custom, setCustom] = useState(() => rangeFor('last30', today));
  const range = preset === 'custom' ? custom : rangeFor(preset, today);
  const problem = rangeProblem(range.from, range.to);
  const { data: r, loading } = useReport(() => reportsApi.customers(storeId, { from: range.from, to: range.to }), [storeId, range.from, range.to], { skip: !!problem });
  const cur = r?.currency ?? 'USD';
  const bands: BarDatum[] = r ? r.lifetime.bands.map((b) => ({
    key: b.label, label: b.label.replace('Lowest quarter', 'Lowest 25%'), value: b.customers,
    detail: [`${b.customers} customer${b.customers === 1 ? '' : 's'}`, b.upToInCents === null ? 'Above the 90th percentile' : `Up to ${money(b.upToInCents, cur)} spent in total`],
  })) : [];
  const tierTotal = r?.loyaltyTiers.reduce((a, t) => a + t.buyers, 0) ?? 0;

  return (
    <div>
      <DateRangeBar preset={preset} onPreset={setPreset} custom={custom} onCustom={setCustom} problem={problem}>
        <Button variant="outline" size="sm" leftIcon={<Download className="h-4 w-4" />} disabled={!r} onClick={() => r && exportCustomers(r)}>Export CSV</Button>
      </DateRangeBar>
      {loading && !r ? <div className="p-6"><TableSkeleton rows={5} columns={5} /></div> : !r ? <p className="p-6 text-sm text-neutral-500">{problem ?? 'Nothing to show.'}</p> : (
        <div className={`space-y-6 p-6 ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
          <p className="text-xs text-neutral-500">{r.from} to {r.to} ({r.days} day{r.days === 1 ? '' : 's'}), the store&apos;s own days ({r.timezone}).</p>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Customers who bought" value={String(r.buyers.total)} hint={`${r.buyers.new} new, ${r.buyers.returning} returning`} />
            <StatCard label="Repeat rate" value={pct(r.buyers.repeatRatePercent)} hint="bought two or more times in the period" />
            <StatCard label="Sales to named customers" value={pct(r.sales.identifiedSharePercent)} hint={`${r.sales.withCustomer} of ${r.sales.withCustomer + r.sales.walkIn} sales (${money(r.sales.walkInInCents, cur)} was walk-in)`} />
            <StatCard label="New sign-ups" value={String(r.signups.total)} hint={r.signups.bySource.length ? r.signups.bySource.map((s) => `${s.source} ${s.customers}`).join(', ') : 'in this period'} />
          </div>

          <section aria-label="Top customers">
            <h2 className="mb-2 text-sm font-semibold text-neutral-900 dark:text-white">Top customers by spend</h2>
            {r.top.length === 0 ? <p className="text-sm text-neutral-500">No sale in this period was linked to a customer.</p> : (
              <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800">
                <table className="w-full text-sm">
                  <thead><tr className="bg-neutral-50 text-right dark:bg-neutral-800/50"><th className={`${TH} text-left`}>Customer</th><th className={TH}>Sales</th><th className={TH}>Spent</th><th className={TH}>Refunded</th><th className={TH}>Net</th><th className={TH}>Average</th><th className={TH}>Last bought</th></tr></thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                    {r.top.map((c) => (
                      <tr key={c.customerId} className="text-right tabular-nums">
                        <td className="px-4 py-2 text-left font-medium text-neutral-900 dark:text-white whitespace-nowrap">{c.name}{c.tier && <span className="ml-2 text-xs font-normal text-neutral-500">{tierName(c.tier)}</span>}</td>
                        <td className="px-4 py-2">{c.sales}</td><td className="px-4 py-2">{money(c.grossInCents, cur)}</td><td className="px-4 py-2">{c.refundedInCents ? money(c.refundedInCents, cur) : '—'}</td>
                        <td className="px-4 py-2 font-medium">{money(c.netInCents, cur)}</td><td className="px-4 py-2">{money(c.averageSaleInCents, cur)}</td><td className="px-4 py-2">{c.lastPurchase ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section aria-label="Lifetime spend">
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">Lifetime spend</h2>
              <p className="mb-2 text-xs text-neutral-500">
                {r.lifetime.customers} customers have spent {money(r.lifetime.totalInCents, cur)} here (about {money(r.lifetime.meanInCents, cur)} each, middle {money(r.lifetime.medianInCents, cur)}).
                {r.lifetime.top10PercentShare !== null && ` The top 10% account for ${r.lifetime.top10PercentShare}% of it.`}
              </p>
              {r.lifetime.customers === 0 ? <p className="text-sm text-neutral-500">No customer has bought here yet.</p> : <BarChart data={bands} ariaLabel="Customers by lifetime spend" format={(v) => `${v} customer${v === 1 ? '' : 's'}`} height={140} />}
            </section>
            <section aria-label="Loyalty tiers">
              <h2 className="mb-1 text-sm font-semibold text-neutral-900 dark:text-white">Loyalty tiers of buyers</h2>
              {r.loyaltyTiers.length === 0 ? <p className="text-sm text-neutral-500">No named customers bought in this period.</p> : (
                <ul>{r.loyaltyTiers.map((t) => (
                  <ShareRow key={t.tier} name={tierName(t.tier)} value={`${t.buyers} buyer${t.buyers === 1 ? '' : 's'}`} share={tierTotal > 0 ? (t.buyers / tierTotal) * 100 : 0} sub={`${money(t.grossInCents, cur)} spent`} />
                ))}</ul>
              )}
            </section>
          </div>
          <p className="text-xs text-neutral-500">New means their first ever purchase here fell in this period. Spend is sales with tax; refunds are taken off for the ranking. Walk-in sales have no customer and are not part of these figures.</p>
          {r.excluded.otherCurrencySales > 0 && <p className="text-xs text-neutral-500">{r.excluded.otherCurrencySales} sale(s) recorded in another currency are not included.</p>}
        </div>
      )}
    </div>
  );
}
