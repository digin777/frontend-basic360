'use client';

import { use, useCallback, useEffect, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { TableSkeleton } from '@/components/ui/Loading';
import { Pagination } from '@/components/ui/Pagination';
import { ReadOnlyNotice } from '@/components/ui/ReadOnlyNotice';
import { storePriceApi, type StorePriceRow } from '@/lib/api/storePrices';
import { getErrorMessage } from '@/lib/api/index';
import type { PaginationMeta } from '@/lib/api/pagination';
import { formatMoney } from '@/lib/currency';
import { useStoreCurrency } from '@/context/StoreContext';
import { useCanManage } from '@/hooks/useCanManage';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { Search, Tags, Check, X, AlertTriangle } from 'lucide-react';

const SOURCE_LABEL = {
  store: { text: 'Store price', variant: 'primary' },
  base: { text: 'Base price', variant: 'secondary' },
  none: { text: 'Not for sale', variant: 'error' },
} as const;

export default function StorePricesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { success, error: showError } = useToast();
  const canManage = useCanManage('prices.manage');

  const [rows, setRows] = useState<StorePriceRow[]>([]);
  const currency = useStoreCurrency();
  const [pagination, setPagination] = useState<PaginationMeta>();
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search);
  const [page, setPage] = useState(1);
  const [onlyMissing, setOnlyMissing] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [draftError, setDraftError] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await storePriceApi.list(id, { page, limit: 20, search: debounced || undefined });
      setRows(res.data?.data ?? []);
      setPagination(res.data?.pagination);
    } catch (err) {
      showError('Failed to load prices', getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, [id, page, debounced, showError]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [debounced]);

  const startEdit = (r: StorePriceRow) => {
    setEditingId(r.productId);
    setDraft(r.storePrice ?? (r.source === 'base' ? r.basePrice : ''));
    setDraftError('');
  };

  const save = async (r: StorePriceRow) => {
    const n = Number(draft);
    if (draft.trim() === '' || !Number.isFinite(n) || n < 0) { setDraftError('Enter a price of 0 or more'); return; }
    setSavingId(r.productId);
    try {
      await storePriceApi.set(id, r.productId, Math.round(n * 100) / 100);
      success('Price saved', `${r.name}: ${formatMoney(n, currency)}`);
      setEditingId(null);
      await load();
    } catch (err) {
      setDraftError(getErrorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  const clear = async (r: StorePriceRow) => {
    setSavingId(r.productId);
    try {
      await storePriceApi.clear(id, r.productId);
      success('Store price removed', `${r.name} now uses its base price when the currency matches`);
      await load();
    } catch (err) {
      showError('Could not remove price', getErrorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  const visible = onlyMissing ? rows.filter((r) => r.source === 'none') : rows;
  const missingCount = rows.filter((r) => r.source === 'none').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Store Prices</h1>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          Prices charged at this store, in <strong>{currency}</strong>. A product without a store price is sold at its
          base price only if that is also in {currency}.
        </p>
      </div>

      {!canManage && <ReadOnlyNotice what="store prices" />}

      <Card>
        <CardContent>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1">
              <Input placeholder="Search products by name, SKU or barcode..." value={search} onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search className="h-5 w-5" />} aria-label="Search products" />
            </div>
            <label className="flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-300">
              <input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} />
              Only products with no price here{missingCount > 0 && ` (${missingCount} on this page)`}
            </label>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent padding="none">
          {isLoading ? (
            <div className="p-6"><TableSkeleton rows={5} columns={5} /></div>
          ) : visible.length === 0 ? (
            <div className="p-12 text-center">
              <div className="mx-auto h-12 w-12 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center mb-4">
                <Tags className="h-6 w-6 text-neutral-400" />
              </div>
              <h3 className="text-lg font-medium text-neutral-900 dark:text-white">{onlyMissing ? 'Every product on this page has a price' : 'No products found'}</h3>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-neutral-200 dark:border-neutral-700">
                      {['Product', 'Base price', `Price at this store (${currency})`, 'Status'].map((h) => (
                        <th key={h} className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500">{h}</th>
                      ))}
                      {canManage && <th className="px-6 py-4 text-right text-xs font-semibold uppercase tracking-wider text-neutral-500">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
                    {visible.map((r) => {
                      const editing = editingId === r.productId;
                      const src = SOURCE_LABEL[r.source];
                      return (
                        <tr key={r.productId} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors">
                          <td className="px-6 py-4">
                            <p className="font-medium text-neutral-900 dark:text-white">{r.name}</p>
                            {r.sku && <p className="text-xs font-mono text-neutral-400">{r.sku}</p>}
                          </td>
                          <td className="px-6 py-4 text-sm text-neutral-600 dark:text-neutral-400">
                            {formatMoney(r.basePrice, r.baseCurrency)}
                            {r.baseCurrency !== currency && <p className="text-xs text-warning-600">Different currency</p>}
                          </td>
                          <td className="px-6 py-4 text-sm">
                            {editing ? (
                              <div className="max-w-[10rem]">
                                <Input aria-label={`Price for ${r.name} in ${currency}`} value={draft} inputMode="decimal" autoFocus error={draftError}
                                  leftIcon={<span className="text-xs font-semibold">{currency}</span>}
                                  onChange={(e) => { setDraft(e.target.value); setDraftError(''); }}
                                  onKeyDown={(e) => { if (e.key === 'Enter') save(r); if (e.key === 'Escape') setEditingId(null); }} />
                              </div>
                            ) : r.effectivePrice !== null ? (
                              <span className="font-medium text-neutral-900 dark:text-white">{formatMoney(r.effectivePrice, currency)}</span>
                            ) : (
                              <span className="flex items-center gap-1 text-error-600"><AlertTriangle className="h-4 w-4" /> No price</span>
                            )}
                          </td>
                          <td className="px-6 py-4"><Badge variant={src.variant} size="sm">{src.text}</Badge></td>
                          {canManage && (
                            <td className="px-6 py-4 text-right">
                              {editing ? (
                                <div className="inline-flex gap-1">
                                  <Button size="sm" aria-label="Save price" onClick={() => save(r)} isLoading={savingId === r.productId}><Check className="h-4 w-4" /></Button>
                                  <Button size="sm" variant="ghost" aria-label="Cancel" onClick={() => setEditingId(null)} disabled={savingId === r.productId}><X className="h-4 w-4" /></Button>
                                </div>
                              ) : (
                                <div className="inline-flex gap-1">
                                  <Button size="sm" variant="outline" onClick={() => startEdit(r)}>{r.storePrice !== null ? 'Edit' : 'Set price'}</Button>
                                  {r.storePrice !== null && (
                                    <Button size="sm" variant="ghost" onClick={() => clear(r)} isLoading={savingId === r.productId}>Remove</Button>
                                  )}
                                </div>
                              )}
                            </td>
                          )}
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
    </div>
  );
}
