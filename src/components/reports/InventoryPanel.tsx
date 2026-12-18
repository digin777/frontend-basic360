'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { TableSkeleton } from '@/components/ui/Loading';
import { reportsApi, type InventoryReport } from '@/lib/api/reports';
import { formatMoney } from '@/lib/currency';
import { downloadCsv } from '@/lib/csv';
import { plainMoney } from '@/lib/reportFormat';
import { BarChart, StatCard, type BarDatum } from './charts';
import { useReport } from './useReport';

const money = (cents: number, currency: string) => formatMoney((cents / 100).toFixed(2), currency);
const TH = 'px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-neutral-500 whitespace-nowrap';
const TD = 'px-4 py-2 tabular-nums';
const MOVE_LABEL: Record<string, string> = { receive: 'Received', pick: 'Sold / picked', adjustment: 'Adjusted', transfer: 'Transferred', transfer_out: 'Transferred out', transfer_in: 'Transferred in', putaway: 'Put away', ship: 'Shipped' };
const moveLabel = (type: string, dir: string | null) => `${MOVE_LABEL[type] ?? type.charAt(0).toUpperCase() + type.slice(1)}${dir ? ` (${dir})` : ''}`;
const num = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">{title}</h2>
      {hint && <p className="mb-2 text-xs text-neutral-500">{hint}</p>}
      <div className={hint ? '' : 'mt-2'}>{children}</div>
    </section>
  );
}

function exportInventory(r: InventoryReport) {
  const profit = r.summary.valueInCents !== undefined;
  downloadCsv(`inventory-${r.asOf}.csv`, [
    ['Section', 'Product', 'SKU', 'Lot', 'Quantity', 'Detail', ...(profit ? ['Value'] : []), 'Currency'],
    ...r.outOfStock.map((x) => ['Out of stock', x.name, x.sku ?? '', '', x.quantity, '', ...(profit ? [''] : []), r.currency]),
    ...r.lowStock.map((x) => ['Low stock', x.name, x.sku ?? '', '', x.quantity, `reorder at ${x.threshold}`, ...(profit ? [''] : []), r.currency]),
    ...r.deadStock.items.map((x) => ['Not selling', x.name, x.sku ?? '', '', x.quantity, x.lastSold ? `last sold ${x.lastSold}` : 'never sold here', ...(profit ? [plainMoney(x.valueInCents ?? 0)] : []), r.currency]),
    ...r.expiring.items.map((x) => [x.daysLeft < 0 ? 'Expired' : 'Expiring', x.name, x.sku ?? '', x.lot ?? '', x.quantity, `expires ${x.expires}`, ...(profit ? [plainMoney(x.valueInCents ?? 0)] : []), r.currency]),
  ]);
}

/** What is on the shelves: value, what is short, how old it is, what is not selling and what is about to expire. */
export function InventoryPanel({ storeId }: { storeId: string }) {
  const [deadDays, setDeadDays] = useState(60);
  const [expiringDays, setExpiringDays] = useState(30);
  const { data: r, loading } = useReport(() => reportsApi.inventory(storeId, { deadDays, expiringDays }), [storeId, deadDays, expiringDays]);
  const cur = r?.currency ?? 'USD';
  const profit = r?.summary.valueInCents !== undefined;
  const agingBars: BarDatum[] = r ? r.aging.map((a) => ({
    key: a.label, label: a.label.replace(' days', 'd'), value: a.units,
    detail: [`${num(a.units)} units in ${a.lots} lot${a.lots === 1 ? '' : 's'}`, ...(a.valueInCents !== undefined ? [money(a.valueInCents, cur)] : [])],
  })) : [];

  return (
    <div>
      <div className="flex flex-col gap-3 border-b border-neutral-200 px-6 py-4 dark:border-neutral-700 lg:flex-row lg:items-end">
        <div className="w-full lg:w-52">
          <Select label="Not selling after" value={String(deadDays)} onChange={(e) => setDeadDays(Number(e.target.value))}>
            {[30, 60, 90, 180].map((d) => <option key={d} value={d}>{d} days</option>)}
          </Select>
        </div>
        <div className="w-full lg:w-52">
          <Select label="Expiring within" value={String(expiringDays)} onChange={(e) => setExpiringDays(Number(e.target.value))}>
            {[7, 14, 30, 60, 90].map((d) => <option key={d} value={d}>{d} days</option>)}
          </Select>
        </div>
        <div className="lg:ml-auto">
          <Button variant="outline" size="sm" leftIcon={<Download className="h-4 w-4" />} disabled={!r} onClick={() => r && exportInventory(r)}>Export CSV</Button>
        </div>
      </div>
      {loading && !r ? <div className="p-6"><TableSkeleton rows={4} columns={4} /></div> : !r ? <p className="p-6 text-sm text-neutral-500">Nothing to show.</p> : (
        <div className={`space-y-6 p-6 ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
          <p className="text-xs text-neutral-500">Stock as of {r.asOf} ({r.timezone}). Movements cover {r.settings.movementsFrom} to {r.settings.movementsTo}.</p>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Products in stock" value={String(r.summary.productsInStock)} hint={`${num(r.summary.units)} units in ${r.summary.lots} lot${r.summary.lots === 1 ? '' : 's'}`} />
            {profit && <StatCard label="Stock value" value={money(r.summary.valueInCents ?? 0, cur)}
              tone={(r.summary.unitsWithoutCost ?? 0) > 0 ? 'warning' : 'default'}
              hint={(r.summary.unitsWithoutCost ?? 0) > 0 ? `${num(r.summary.unitsWithoutCost ?? 0)} units have no cost entered, so are not counted` : 'at cost'} />}
            <StatCard label="Low stock" value={String(r.summary.lowStock)} tone={r.summary.lowStock > 0 ? 'warning' : 'default'} hint="at or under their reorder level" />
            <StatCard label="Out of stock" value={String(r.summary.outOfStock)} tone={r.summary.outOfStock > 0 ? 'warning' : 'default'} />
          </div>
          {r.costsNote && <p className="text-xs text-neutral-500">{r.costsNote}</p>}

          <div className="grid gap-6 lg:grid-cols-2">
            <Section title="Needs reordering" hint="Out of stock first, then the lowest.">
              {r.outOfStock.length + r.lowStock.length === 0 ? <p className="text-sm text-neutral-500">Nothing is short.</p> : (
                <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800">
                  <table className="w-full text-sm">
                    <thead><tr className="bg-neutral-50 text-right dark:bg-neutral-800/50"><th className={`${TH} text-left`}>Product</th><th className={TH}>On hand</th><th className={TH}>Reorder at</th></tr></thead>
                    <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                      {[...r.outOfStock, ...r.lowStock].map((x) => (
                        <tr key={x.productId} className="text-right">
                          <td className="px-4 py-2 text-left font-medium text-neutral-900 dark:text-white">{x.name}{x.quantity <= 0 && <span className="ml-2 rounded bg-error-50 px-1.5 py-0.5 text-xs font-medium text-error-700 dark:bg-error-900/30 dark:text-error-300">Out</span>}</td>
                          <td className={TD}>{num(x.quantity)}</td><td className={TD}>{x.threshold}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Section>
            <Section title="How old the stock is" hint="Units by time since they came in.">
              <BarChart data={agingBars} ariaLabel="Units on hand by age" format={(v) => `${num(v)} units`} height={140} />
            </Section>
          </div>

          <Section title={`Not selling (nothing sold in ${r.settings.deadDays} days)`}
            hint={`${r.deadStock.products} product${r.deadStock.products === 1 ? '' : 's'}, ${num(r.deadStock.units)} units${r.deadStock.valueInCents !== undefined ? `, ${money(r.deadStock.valueInCents, cur)} tied up` : ''}. Shows the biggest 50.`}>
            {r.deadStock.items.length === 0 ? <p className="text-sm text-neutral-500">Everything on the shelf has sold recently.</p> : (
              <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800">
                <table className="w-full text-sm">
                  <thead><tr className="bg-neutral-50 text-right dark:bg-neutral-800/50"><th className={`${TH} text-left`}>Product</th><th className={TH}>On hand</th><th className={TH}>Last sold</th>{profit && <th className={TH}>Value</th>}</tr></thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                    {r.deadStock.items.map((x) => (
                      <tr key={x.productId} className="text-right">
                        <td className="px-4 py-2 text-left font-medium text-neutral-900 dark:text-white">{x.name}</td><td className={TD}>{num(x.quantity)}</td>
                        <td className={TD}>{x.lastSold ? `${x.daysSinceSale} days ago` : 'Never here'}</td>
                        {profit && <td className={TD}>{money(x.valueInCents ?? 0, cur)}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Section>

          <Section title="Expired and expiring" hint={`${r.expiring.expiredLots} lot${r.expiring.expiredLots === 1 ? '' : 's'} already expired (${num(r.expiring.expiredUnits)} units), ${r.expiring.soonLots} more within ${r.settings.expiringDays} days (${num(r.expiring.soonUnits)} units).`}>
            {r.expiring.items.length === 0 ? <p className="text-sm text-neutral-500">Nothing is expired or close to it.</p> : (
              <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800">
                <table className="w-full text-sm">
                  <thead><tr className="bg-neutral-50 text-right dark:bg-neutral-800/50"><th className={`${TH} text-left`}>Product</th><th className={TH}>Lot</th><th className={TH}>Quantity</th><th className={TH}>Expires</th>{profit && <th className={TH}>Value</th>}</tr></thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                    {r.expiring.items.map((x) => (
                      <tr key={x.levelId} className="text-right">
                        <td className="px-4 py-2 text-left font-medium text-neutral-900 dark:text-white">{x.name}</td><td className={TD}>{x.lot ?? '—'}</td><td className={TD}>{num(x.quantity)}</td>
                        <td className={`${TD} ${x.daysLeft < 0 ? 'font-medium text-error-700 dark:text-error-300' : ''}`}>{x.expires} ({x.daysLeft < 0 ? `${-x.daysLeft} day${x.daysLeft === -1 ? '' : 's'} ago` : x.daysLeft === 0 ? 'today' : `in ${x.daysLeft} day${x.daysLeft === 1 ? '' : 's'}`})</td>
                        {profit && <td className={TD}>{money(x.valueInCents ?? 0, cur)}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Section>

          <Section title="Stock movements" hint="Last 30 days. Sales that take stock off the shelf show as picked.">
            {r.movements.length === 0 ? <p className="text-sm text-neutral-500">No stock moved in this period.</p> : (
              <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800">
                <table className="w-full text-sm">
                  <thead><tr className="bg-neutral-50 text-right dark:bg-neutral-800/50"><th className={`${TH} text-left`}>Movement</th><th className={TH}>Times</th><th className={TH}>Units</th>{profit && <th className={TH}>Value</th>}</tr></thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                    {r.movements.map((m) => (
                      <tr key={`${m.type}-${m.direction ?? ''}`} className="text-right">
                        <td className="px-4 py-2 text-left font-medium text-neutral-900 dark:text-white">{moveLabel(m.type, m.direction)}</td><td className={TD}>{m.count}</td><td className={TD}>{num(m.units)}</td>
                        {profit && <td className={TD}>{money(m.valueInCents ?? 0, cur)}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Section>
        </div>
      )}
    </div>
  );
}
