'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { TableSkeleton } from '@/components/ui/Loading';
import { useCan } from '@/context/PermissionsContext';
import { reportsApi, type ProductReport } from '@/lib/api/reports';
import { formatMoney } from '@/lib/currency';
import { downloadCsv } from '@/lib/csv';
import { plainMoney, rangeFor, rangeProblem, type Preset } from '@/lib/reportFormat';
import { ShareRow } from './charts';
import { DateRangeBar } from './DateRangeBar';
import { useReport } from './useReport';

const money = (cents: number, currency: string) => formatMoney((cents / 100).toFixed(2), currency);
const TH = 'px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-neutral-500';

function exportProducts(r: ProductReport) {
  const withProfit = r.products.some((p) => p.profitInCents !== undefined);
  downloadCsv(`products-${r.from}-to-${r.to}.csv`, [
    ['Product', 'SKU', 'Category', 'Units sold', 'Net revenue', 'Sales', ...(withProfit ? ['Profit', 'Margin %', 'Cost known'] : []), 'Currency'],
    ...r.products.map((p) => [p.name, p.sku ?? '', p.category, p.quantity, plainMoney(p.revenueInCents), p.sales,
      ...(withProfit ? [plainMoney(p.profitInCents ?? 0), p.marginPercent ?? '', p.costKnown ? 'yes' : 'no'] : []), r.currency]),
  ]);
}

export function ProductsPanel({ storeId, today }: { storeId: string; today: string }) {
  const canProfit = useCan('reports.profit');
  const [preset, setPreset] = useState<Preset>('last30');
  const [custom, setCustom] = useState(() => rangeFor('last30', today));
  const [by, setBy] = useState<'revenue' | 'quantity' | 'profit'>('revenue');
  const [order, setOrder] = useState<'top' | 'bottom'>('top');
  const [limit, setLimit] = useState(20);
  const range = preset === 'custom' ? custom : rangeFor(preset, today);
  const problem = rangeProblem(range.from, range.to);
  const rank = by === 'profit' && !canProfit ? 'revenue' : by;
  const { data: r, loading } = useReport(() => reportsApi.products(storeId, { from: range.from, to: range.to, by: rank, order, limit }), [storeId, range.from, range.to, rank, order, limit], { skip: !!problem });
  const cur = r?.currency ?? 'USD';
  const showProfit = !!r?.products.some((p) => p.profitInCents !== undefined);

  return (
    <div>
      <DateRangeBar preset={preset} onPreset={setPreset} custom={custom} onCustom={setCustom} problem={problem}>
        <div className="w-40"><Select label="Rank by" value={rank} onChange={(e) => setBy(e.target.value as typeof by)}>
          <option value="revenue">Revenue</option><option value="quantity">Units sold</option>{canProfit && <option value="profit">Profit</option>}
        </Select></div>
        <div className="w-36"><Select label="Show" value={order} onChange={(e) => setOrder(e.target.value as typeof order)}>
          <option value="top">Best first</option><option value="bottom">Worst first</option>
        </Select></div>
        <div className="w-28"><Select label="How many" value={String(limit)} onChange={(e) => setLimit(Number(e.target.value))}>
          {[10, 20, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
        </Select></div>
        <Button variant="outline" size="sm" leftIcon={<Download className="h-4 w-4" />} disabled={!r} onClick={() => r && exportProducts(r)}>Export CSV</Button>
      </DateRangeBar>
      {loading && !r ? <div className="p-6"><TableSkeleton rows={6} columns={5} /></div> : !r ? <p className="p-6 text-sm text-neutral-500">{problem ?? 'Nothing to show.'}</p> : (
        <div className={`space-y-6 p-6 ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
          {r.products.length === 0 ? <p className="text-sm text-neutral-500">No products were sold in this period.</p> : (
            <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800">
              <table className="w-full text-sm">
                <thead><tr className="bg-neutral-50 text-right dark:bg-neutral-800/50">
                  <th className={`${TH} text-left`}>Product</th><th className={`${TH} text-left`}>Category</th><th className={TH}>Units</th><th className={TH}>Net revenue</th><th className={TH}>Sales</th>
                  {showProfit && <><th className={TH}>Profit</th><th className={TH}>Margin</th></>}
                </tr></thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {r.products.map((p) => (
                    <tr key={p.productId ?? p.name} className="text-right tabular-nums">
                      <td className="px-4 py-2 text-left"><div className="font-medium text-neutral-900 dark:text-white">{p.name}</div>{p.sku && <div className="text-xs text-neutral-500">{p.sku}</div>}</td>
                      <td className="px-4 py-2 text-left text-neutral-600 dark:text-neutral-400">{p.category}</td>
                      <td className="px-4 py-2">{p.quantity}</td><td className="px-4 py-2">{money(p.revenueInCents, cur)}</td><td className="px-4 py-2">{p.sales}</td>
                      {showProfit && <>
                        <td className="px-4 py-2">{p.costKnown ? money(p.profitInCents ?? 0, cur) : <Badge variant="warning" size="sm">No cost entered</Badge>}</td>
                        <td className="px-4 py-2">{p.marginPercent === null || p.marginPercent === undefined ? '—' : `${p.marginPercent}%`}</td>
                      </>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {r.categories.length > 0 && (
            <section aria-label="Sales by category">
              <h2 className="mb-1 text-sm font-semibold text-neutral-900 dark:text-white">By category</h2>
              <ul className="max-w-xl">{r.categories.map((c) => (
                <ShareRow key={c.category} name={c.category} value={money(c.revenueInCents, cur)} share={c.sharePercent ?? 0} sub={`${c.sharePercent ?? 0}% of net sales, ${c.quantity} sold`} />
              ))}</ul>
            </section>
          )}
          {r.excluded.otherCurrencySales > 0 && <p className="text-xs text-neutral-500">{r.excluded.otherCurrencySales} sale(s) recorded in another currency are not included.</p>}
        </div>
      )}
    </div>
  );
}
