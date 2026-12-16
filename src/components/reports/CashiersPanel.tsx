'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { TableSkeleton } from '@/components/ui/Loading';
import { reportsApi, type CashierReport } from '@/lib/api/reports';
import { formatMoney } from '@/lib/currency';
import { downloadCsv } from '@/lib/csv';
import { plainMoney, rangeFor, rangeProblem, type Preset } from '@/lib/reportFormat';
import { DateRangeBar } from './DateRangeBar';
import { useReport } from './useReport';

const money = (cents: number, currency: string) => formatMoney((cents / 100).toFixed(2), currency);
const TH = 'px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-neutral-500 whitespace-nowrap';
const hoursText = (h: number) => (h > 0 ? `${h.toFixed(1)} h` : '—');

function exportCashiers(r: CashierReport) {
  downloadCsv(`cashiers-${r.from}-to-${r.to}.csv`, [
    ['Cashier', 'Sales', 'Takings (with tax)', 'Average sale', 'Items per sale', 'Refunds', 'Refunded', 'Voided sales', 'Void rate %', 'Hours worked', 'Sales per hour', 'Drawers closed', 'Drawers off', 'Cash difference', 'Currency'],
    ...r.cashiers.map((c) => [c.name, c.sales, plainMoney(c.grossInCents), plainMoney(c.averageSaleInCents), c.itemsPerSale, c.refunds, plainMoney(c.refundsInCents), c.voids, c.voidRatePercent ?? '',
      c.hoursWorked, c.salesPerHourInCents === null ? '' : plainMoney(c.salesPerHourInCents), c.drawersClosed, c.drawersOff, plainMoney(c.cashVarianceInCents), r.currency]),
  ]);
}

export function CashiersPanel({ storeId, today }: { storeId: string; today: string }) {
  const [preset, setPreset] = useState<Preset>('last7');
  const [custom, setCustom] = useState(() => rangeFor('last7', today));
  const range = preset === 'custom' ? custom : rangeFor(preset, today);
  const problem = rangeProblem(range.from, range.to);
  const { data: r, loading } = useReport(() => reportsApi.cashiers(storeId, { from: range.from, to: range.to }), [storeId, range.from, range.to], { skip: !!problem });
  const cur = r?.currency ?? 'USD';

  return (
    <div>
      <DateRangeBar preset={preset} onPreset={setPreset} custom={custom} onCustom={setCustom} problem={problem}>
        <Button variant="outline" size="sm" leftIcon={<Download className="h-4 w-4" />} disabled={!r} onClick={() => r && exportCashiers(r)}>Export CSV</Button>
      </DateRangeBar>
      {loading && !r ? <div className="p-6"><TableSkeleton rows={5} columns={6} /></div> : !r ? <p className="p-6 text-sm text-neutral-500">{problem ?? 'Nothing to show.'}</p> : (
        <div className={`space-y-4 p-6 ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
          {r.cashiers.length === 0 ? <p className="text-sm text-neutral-500">Nobody rang up a sale in this period.</p> : (
            <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800">
              <table className="w-full text-sm">
                <thead><tr className="bg-neutral-50 text-right dark:bg-neutral-800/50">
                  <th className={`${TH} text-left`}>Cashier</th><th className={TH}>Sales</th><th className={TH}>Takings</th><th className={TH}>Average</th><th className={TH}>Items / sale</th>
                  <th className={TH}>Refunds</th><th className={TH}>Voids</th><th className={TH}>Hours</th><th className={TH}>Per hour</th><th className={TH}>Drawers off</th><th className={TH}>Cash difference</th>
                </tr></thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {r.cashiers.map((c) => (
                    <tr key={c.userId} className="text-right tabular-nums">
                      <td className="px-4 py-2 text-left font-medium text-neutral-900 dark:text-white whitespace-nowrap">{c.name}</td>
                      <td className="px-4 py-2">{c.sales}</td><td className="px-4 py-2">{money(c.grossInCents, cur)}</td><td className="px-4 py-2">{money(c.averageSaleInCents, cur)}</td><td className="px-4 py-2">{c.itemsPerSale}</td>
                      <td className="px-4 py-2">{c.refunds ? `${c.refunds} (${money(c.refundsInCents, cur)})` : '0'}</td>
                      <td className="px-4 py-2">{c.voids ? `${c.voids}${c.voidRatePercent !== null ? ` (${c.voidRatePercent}%)` : ''}` : '0'}</td>
                      <td className="px-4 py-2">{hoursText(c.hoursWorked)}</td>
                      <td className="px-4 py-2">{c.salesPerHourInCents === null ? '—' : money(c.salesPerHourInCents, cur)}</td>
                      <td className="px-4 py-2">{c.drawersClosed ? `${c.drawersOff} of ${c.drawersClosed}` : '—'}</td>
                      <td className="px-4 py-2">{c.drawersClosed ? `${c.cashVarianceInCents > 0 ? '+' : ''}${money(c.cashVarianceInCents, cur)}` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-xs text-neutral-500">
            Takings are with tax. Voids are sales cancelled before they were finished. Hours and per-hour come from clocked shifts; a cashier with no clocked hours shows a dash.
            Cash difference is what the closed drawers were over (+) or short (-). Use these figures to start a conversation, not to judge on their own.
          </p>
          {r.excluded.otherCurrencySales > 0 && <p className="text-xs text-neutral-500">{r.excluded.otherCurrencySales} sale(s) recorded in another currency are not included.</p>}
        </div>
      )}
    </div>
  );
}
