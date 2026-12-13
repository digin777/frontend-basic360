'use client';

import { formatMoney } from '@/lib/currency';
import { useStoreCurrency } from '@/context/StoreContext';
import { use, useCallback, useEffect, useState } from 'react';
import { Receipt, Search, TrendingUp, ShoppingBag, Percent, Eye } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { TableSkeleton } from '@/components/ui/Loading';
import { useToast } from '@/components/ui/Toast';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { getErrorMessage } from '@/lib/api/index';
import {
  salesApi,
  type SaleDetail,
  type SaleSummary,
  type SalesStats,
} from '@/lib/api/sales';
import type { PaginationMeta } from '@/lib/api/pagination';

const PAGE_SIZE = 20;

const STATUS: Record<string, { label: string; variant: BadgeVariant }> = {
  completed: { label: 'Completed', variant: 'success' },
  voided: { label: 'Voided', variant: 'error' },
  refunded: { label: 'Refunded', variant: 'warning' },
  partially_refunded: { label: 'Part refunded', variant: 'warning' },
  on_hold: { label: 'On hold', variant: 'info' },
  pending: { label: 'Pending', variant: 'default' },
  draft: { label: 'Draft', variant: 'default' },
};

const PAYMENT_LABEL: Record<string, string> = {
  cash: 'Cash',
  credit_card: 'Credit card',
  debit_card: 'Debit card',
  digital_wallet: 'UPI / Wallet',
  other: 'Other',
};

function money(value: string | number, currency: string) {
  return formatMoney(value, currency);
}

function dateTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const todayStr = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local time

export default function StoreSalesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: storeId } = use(params);
  const { success, error: showError } = useToast();

  const [sales, setSales] = useState<SaleSummary[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>();
  const [stats, setStats] = useState<SalesStats>();
  const [isLoading, setIsLoading] = useState(true);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const [status, setStatus] = useState('');
  const [payment, setPayment] = useState('');
  const [from, setFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 29);
    return d.toLocaleDateString('en-CA');
  });
  const [to, setTo] = useState(todayStr);
  const [page, setPage] = useState(1);

  const [selected, setSelected] = useState<SaleDetail | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);

  // Any filter change goes back to page 1.
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, status, payment, from, to]);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await salesApi.list(storeId, {
        page,
        limit: PAGE_SIZE,
        search: debouncedSearch || undefined,
        status: status || undefined,
        paymentMethod: payment || undefined,
        from: from || undefined,
        to: to || undefined,
      });
      setSales(res.data?.data ?? []);
      setPagination(res.data?.pagination);
      setStats(res.data?.stats);
    } catch (err) {
      showError('Failed to load sales', getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, [storeId, page, debouncedSearch, status, payment, from, to, showError]);

  useEffect(() => {
    load();
  }, [load]);

  const openSale = async (sale: SaleSummary) => {
    setOpeningId(sale.id);
    try {
      const res = await salesApi.get(storeId, sale.id);
      if (res.data?.order) setSelected(res.data.order);
    } catch (err) {
      showError('Failed to load order', getErrorMessage(err));
    } finally {
      setOpeningId(null);
    }
  };

  // Totals are in the store's currency: prefer what the API says (always current), else the shared store info.
  const storeCurrency = useStoreCurrency();
  const currency = stats?.currency ?? storeCurrency;
  const filtersActive = !!debouncedSearch || !!status || !!payment;
  const setRange = (days: number) => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - days);
    setFrom(start.toLocaleDateString('en-CA'));
    setTo(end.toLocaleDateString('en-CA'));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white">Sales</h1>
        <p className="mt-1 text-neutral-600 dark:text-neutral-400">
          Manage sales transactions and orders.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={TrendingUp} label="Revenue" value={stats ? money(stats.revenue, currency) : '—'} />
        <StatCard icon={ShoppingBag} label="Completed orders" value={stats ? String(stats.completedCount) : '—'} />
        <StatCard icon={Receipt} label="Avg. order value" value={stats ? money(stats.averageOrderValue, currency) : '—'} />
        <StatCard icon={Percent} label="Tax collected" value={stats ? money(stats.tax, currency) : '—'} />
      </div>

      <Card>
        <CardContent>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="flex-1">
                <Input
                  placeholder="Search order #, receipt # or notes..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  leftIcon={<Search className="h-5 w-5" />}
                  aria-label="Search sales"
                />
              </div>
              <div className="md:w-44">
                <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="">All statuses</option>
                  <option value="completed">Completed</option>
                  <option value="voided">Voided</option>
                  <option value="refunded">Refunded</option>
                  <option value="on_hold">On hold</option>
                </Select>
              </div>
              <div className="md:w-44">
                <Select aria-label="Payment method" value={payment} onChange={(e) => setPayment(e.target.value)}>
                  <option value="">All payments</option>
                  {Object.entries(PAYMENT_LABEL).map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </Select>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                aria-label="From date"
                value={from}
                max={to || undefined}
                onChange={(e) => setFrom(e.target.value)}
                className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-sm text-neutral-900 dark:text-white"
              />
              <span className="text-neutral-400">to</span>
              <input
                type="date"
                aria-label="To date"
                value={to}
                min={from || undefined}
                onChange={(e) => setTo(e.target.value)}
                className="px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-sm text-neutral-900 dark:text-white"
              />
              <Button variant="outline" size="sm" onClick={() => setRange(0)}>Today</Button>
              <Button variant="outline" size="sm" onClick={() => setRange(6)}>Last 7 days</Button>
              <Button variant="outline" size="sm" onClick={() => setRange(29)}>Last 30 days</Button>
              <Button variant="ghost" size="sm" onClick={() => { setFrom(''); setTo(''); }}>All time</Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent padding="none">
          {isLoading ? (
            <div className="p-6"><TableSkeleton rows={6} columns={6} /></div>
          ) : sales.length === 0 ? (
            <div className="p-12 text-center">
              <div className="mx-auto h-12 w-12 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center mb-4">
                <Receipt className="h-6 w-6 text-neutral-400" />
              </div>
              <h3 className="text-lg font-medium text-neutral-900 dark:text-white">No sales found</h3>
              <p className="mt-1 text-neutral-500">
                {filtersActive || from || to
                  ? 'Try a wider date range or different filters'
                  : 'Orders created from the POS app will appear here'}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-neutral-200 dark:border-neutral-700">
                      {['Order', 'Date', 'Cashier', 'Payment', 'Items', 'Status', 'Total'].map((h) => (
                        <th
                          key={h}
                          className={`px-6 py-4 text-xs font-semibold uppercase tracking-wider text-neutral-500 ${h === 'Total' ? 'text-right' : 'text-left'}`}
                        >
                          {h}
                        </th>
                      ))}
                      <th className="px-6 py-4"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
                    {sales.map((s) => {
                      const refunded = Number(s.refundedAmount ?? 0);
                      const st = STATUS[s.isVoided ? 'voided' : refunded >= Number(s.totalAmount) && refunded > 0 ? 'refunded' : refunded > 0 ? 'partially_refunded' : s.status] ?? { label: s.status, variant: 'default' as const };
                      return (
                        <tr
                          key={s.id}
                          onClick={() => openSale(s)}
                          className="cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors"
                        >
                          <td className="px-6 py-4">
                            <p className="font-medium text-neutral-900 dark:text-white">{s.transactionNumber}</p>
                            {s.receiptNumber && <p className="text-xs text-neutral-400">{s.receiptNumber}</p>}
                          </td>
                          <td className="px-6 py-4 text-sm text-neutral-600 dark:text-neutral-400 whitespace-nowrap">{dateTime(s.createdAt)}</td>
                          <td className="px-6 py-4 text-sm text-neutral-600 dark:text-neutral-400">{s.cashierName ?? '—'}</td>
                          <td className="px-6 py-4 text-sm text-neutral-600 dark:text-neutral-400">
                            {PAYMENT_LABEL[s.paymentMethod] ?? s.paymentMethod}
                            {s.fulfillment && <p className="text-xs text-neutral-400">{s.fulfillment}</p>}
                          </td>
                          <td className="px-6 py-4 text-sm text-neutral-600 dark:text-neutral-400">{s.itemCount}</td>
                          <td className="px-6 py-4"><Badge variant={st.variant} size="sm" dot>{st.label}</Badge></td>
                          <td className="px-6 py-4 text-right font-medium text-neutral-900 dark:text-white tabular-nums">
                            {money(s.totalAmount, s.currency)}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`View order ${s.transactionNumber}`}
                              isLoading={openingId === s.id}
                              onClick={(e) => { e.stopPropagation(); openSale(s); }}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pagination pagination={pagination} onPageChange={setPage} />
            </>
          )}
        </CardContent>
      </Card>

      <Modal
        isOpen={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `Order ${selected.transactionNumber}` : 'Order'}
        description={selected ? dateTime(selected.createdAt) : undefined}
        size="lg"
      >
        {selected && (
          <SaleDetailView
            sale={selected}
            storeId={storeId}
            onRefunded={async (message) => {
              success('Refund recorded', message);
              try {
                const res = await salesApi.get(storeId, selected.id);
                if (res.data?.order) setSelected(res.data.order);
              } catch { /* the list below still reloads */ }
              void load();
            }}
          />
        )}
      </Modal>
    </div>
  );
}

function StatCard({ icon: Icon, label, value }: { icon: typeof Receipt; label: string; value: string }) {
  return (
    <Card>
      <CardContent>
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 shrink-0 rounded-xl bg-primary-50 dark:bg-primary-500/20 flex items-center justify-center">
            <Icon className="h-5 w-5 text-primary-600 dark:text-primary-300" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-neutral-500">{label}</p>
            <p className="text-lg font-semibold text-neutral-900 dark:text-white truncate tabular-nums">{value}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function SaleDetailView({ sale, storeId, onRefunded }: { sale: SaleDetail; storeId: string; onRefunded: (message: string) => void }) {
  const c = sale.currency;
  const refunded = Number(sale.refundedAmount ?? 0);
  const left = Math.max(0, Number(sale.totalAmount) - refunded);
  const st = STATUS[refunded >= Number(sale.totalAmount) && refunded > 0 ? 'refunded' : refunded > 0 ? 'partially_refunded' : sale.status] ?? { label: sale.status, variant: 'default' as const };
  const { error: showError } = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [restock, setRestock] = useState(true);
  const [busy, setBusy] = useState(false);
  const refund = async () => {
    setBusy(true);
    try {
      const res = await salesApi.refund(storeId, sale.id, { reason: reason.trim(), restock });
      setOpen(false);
      setReason('');
      onRefunded(`${res.data?.refund.refundNumber ?? 'Refund'} · ${money(res.data?.refund.amount ?? '0', c)}`);
    } catch (err) {
      showError('Refund failed', getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
        <Badge variant={st.variant} size="sm" dot>{st.label}</Badge>
        <span>{PAYMENT_LABEL[sale.paymentMethod] ?? sale.paymentMethod}</span>
        {sale.fulfillment && <span>· {sale.fulfillment}</span>}
        {sale.receiptNumber && <span>· Receipt {sale.receiptNumber}</span>}
      </div>

      <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-700">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-neutral-200 dark:border-neutral-700 text-xs uppercase text-neutral-500">
              <th className="px-4 py-2 text-left">#</th>
              <th className="px-4 py-2 text-left">Item</th>
              <th className="px-4 py-2 text-right">Qty</th>
              <th className="px-4 py-2 text-right">Price</th>
              <th className="px-4 py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
            {sale.items.map((i) => (
              <tr key={i.id}>
                <td className="px-4 py-2 text-neutral-400">{i.lineNumber}</td>
                <td className="px-4 py-2">
                  <p className="text-neutral-900 dark:text-white">{i.productName}</p>
                  <p className="text-xs text-neutral-400">
                    {[i.sku, i.lotNumber && `Lot ${i.lotNumber}`].filter(Boolean).join(' · ')}
                  </p>
                </td>
                <td className="px-4 py-2 text-right tabular-nums">{i.quantity}</td>
                <td className="px-4 py-2 text-right tabular-nums">{money(i.unitPrice, c)}</td>
                <td className="px-4 py-2 text-right tabular-nums">{money(i.totalAmount, c)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <dl className="ml-auto w-full max-w-xs space-y-1 text-sm tabular-nums">
        <Row label={sale.pricesIncludeTax ? 'Net amount (before tax)' : 'Subtotal'} value={money(sale.subtotalAmount, c)} />
        {Number(sale.discountAmount) > 0 && <Row label="Discount" value={`− ${money(sale.discountAmount, c)}`} />}
        <Row label={sale.pricesIncludeTax ? 'Tax (included in prices)' : 'Tax'} value={money(sale.taxAmount, c)} />
        <div className="flex justify-between border-t border-neutral-200 dark:border-neutral-700 pt-2 text-base font-semibold text-neutral-900 dark:text-white">
          <dt>Total</dt>
          <dd>{money(sale.totalAmount, c)}</dd>
        </div>
        {refunded > 0 && <Row label="Refunded" value={`− ${money(refunded.toFixed(2), c)}`} />}
      </dl>

      {sale.status === 'completed' && left > 0 && (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-700 p-4 text-sm">
          {!open ? (
            <div className="flex items-center justify-between gap-3">
              <span className="text-neutral-600 dark:text-neutral-400">Need to give money back? The rest of this sale ({money(left.toFixed(2), c)}) can be refunded. For a few items, use the POS.</span>
              <Button variant="outline" size="sm" onClick={() => setOpen(true)}>Refund…</Button>
            </div>
          ) : (
            <div className="space-y-3">
              <Input label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Damaged, wrong item" maxLength={300} />
              <label className="flex items-start gap-2">
                <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} className="mt-0.5 h-4 w-4" />
                <span>Put the items back in stock</span>
              </label>
              <div className="flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
                <Button size="sm" onClick={refund} isLoading={busy} disabled={reason.trim().length < 2}>Refund {money(left.toFixed(2), c)}</Button>
              </div>
            </div>
          )}
        </div>
      )}

      {sale.notes && (
        <p className="rounded-xl bg-neutral-50 dark:bg-neutral-800 px-4 py-3 text-sm text-neutral-600 dark:text-neutral-300">
          {sale.notes}
        </p>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
