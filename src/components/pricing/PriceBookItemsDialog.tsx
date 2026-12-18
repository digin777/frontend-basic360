'use client';

import { useCallback, useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { useToast } from '@/components/ui/Toast';
import { pricingApi, type PriceBook, type PriceBookItem, type PriceMethod } from '@/lib/api/pricing';
import { productApi } from '@/lib/api/products';
import { categoryApi, flattenCategoryTree } from '@/lib/api/categories';
import { getErrorMessage } from '@/lib/api/index';
import { formatMoney } from '@/lib/currency';
import { describeItem, emptyItemForm, toItemForm, toItemInput, type ItemForm } from '@/lib/pricing';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { Pencil, Trash2 } from 'lucide-react';

const PAGE = 50;

export function PriceBookItemsDialog({ book, canManage, onClose, onChanged }: { book: PriceBook; canManage: boolean; onClose: () => void; onChanged: () => void }) {
  const { success, error: showError } = useToast();
  const fmt = useCallback((c: number) => formatMoney(c / 100, book.currency), [book.currency]);
  const [items, setItems] = useState<PriceBookItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const dq = useDebouncedValue(q, 300);
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [form, setForm] = useState<ItemForm>(emptyItemForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [cats, setCats] = useState<Array<{ id: string; label: string }>>([]);
  const [pq, setPq] = useState('');
  const dpq = useDebouncedValue(pq, 300);
  const [found, setFound] = useState<Array<{ id: string; name: string }>>([]);
  const [pickedName, setPickedName] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await pricingApi.items(book.id, { q: dq.trim() || undefined, limit: PAGE, offset: page * PAGE }); setItems(r.data?.items ?? []); setTotal(r.data?.total ?? 0); }
    catch (e) { showError('Could not load the prices', getErrorMessage(e)); }
    finally { setLoading(false); }
  }, [book.id, dq, page, showError]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { setPage(0); }, [dq]);
  useEffect(() => { categoryApi.getTree(true).then((r) => setCats(flattenCategoryTree(r.data?.categories ?? []).map((c) => ({ id: c.id, label: c.label })))).catch(() => undefined); }, []);
  useEffect(() => {
    let alive = true;
    if (!dpq.trim()) { setFound([]); return; }
    productApi.getAll({ search: dpq.trim(), limit: 8, isActive: true }).then((r) => { if (alive) setFound((r.data?.data ?? []).map((p) => ({ id: p.id, name: p.name }))); }).catch(() => { if (alive) setFound([]); });
    return () => { alive = false; };
  }, [dpq]);

  const startNew = () => { setForm(emptyItemForm()); setPickedName(''); setPq(''); setFormError(null); setEditing('new'); };
  const startEdit = (i: PriceBookItem) => { setForm(toItemForm(i)); setPickedName(i.productName ?? ''); setPq(''); setFormError(null); setEditing(i.id); };
  const save = async () => {
    const r = toItemInput(form);
    if (!r.ok) { setFormError(r.error); return; }
    setSaving(true); setFormError(null);
    try {
      if (editing === 'new') await pricingApi.addItem(book.id, r.input); else if (editing) await pricingApi.updateItem(book.id, editing, r.input);
      success('Price saved'); setEditing(null); await load(); onChanged();
    } catch (e) { setFormError(getErrorMessage(e)); }
    finally { setSaving(false); }
  };
  const remove = async (i: PriceBookItem) => {
    try { await pricingApi.removeItem(book.id, i.id); success('Price removed', i.productName ?? i.categoryName ?? ''); await load(); onChanged(); }
    catch (e) { showError('Could not remove it', getErrorMessage(e)); }
  };
  const set = (p: Partial<ItemForm>) => setForm((f) => ({ ...f, ...p }));
  const pages = Math.max(1, Math.ceil(total / PAGE));

  return (
    <Modal isOpen onClose={onClose} title={`Prices in ${book.name}`} description="A product price beats a category price. Anything not listed keeps its store price (or the book's default discount)." size="xl"
      footer={<div className="flex justify-end"><Button variant="outline" onClick={onClose}>Close</Button></div>}>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1"><Input placeholder="Search by product, SKU or category…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search prices" /></div>
          {canManage && editing === null && <Button onClick={startNew}>Add a price</Button>}
        </div>

        {editing !== null && (
          <div className="space-y-3 rounded-xl border border-neutral-200 dark:border-neutral-700 p-4">
            {formError && <p role="alert" className="rounded-lg bg-red-50 dark:bg-red-950/40 px-3 py-2 text-sm text-red-700 dark:text-red-300">{formError}</p>}
            <div className="grid sm:grid-cols-2 gap-3">
              <Select label="Applies to" value={form.target} disabled={editing !== 'new'} onChange={(e) => set({ target: e.target.value as 'product' | 'category', productId: '', categoryId: '' })}>
                <option value="product">One product</option><option value="category">A whole category</option>
              </Select>
              {form.target === 'category' ? (
                <Select label="Category" value={form.categoryId} disabled={editing !== 'new'} onChange={(e) => set({ categoryId: e.target.value })}>
                  <option value="">Choose…</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                </Select>
              ) : (
                <div>
                  <Input label="Product" value={form.productId ? pickedName : pq} disabled={editing !== 'new'} placeholder="Search by name or SKU…" onChange={(e) => { setPq(e.target.value); set({ productId: '' }); setPickedName(''); }} />
                  {!form.productId && found.length > 0 && (
                    <ul className="mt-1 max-h-36 overflow-auto rounded-lg border border-neutral-200 dark:border-neutral-700 divide-y divide-neutral-100 dark:divide-neutral-800">
                      {found.map((p) => <li key={p.id}><button type="button" className="w-full text-left px-3 py-2 text-sm hover:bg-neutral-50 dark:hover:bg-neutral-800" onClick={() => { set({ productId: p.id }); setPickedName(p.name); setFound([]); }}>{p.name}</button></li>)}
                    </ul>
                  )}
                </div>
              )}
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <Select label="How the price is set" value={form.method} onChange={(e) => set({ method: e.target.value as PriceMethod })}>
                <option value="fixed">A fixed price</option><option value="discount_percent">A percentage off the store price</option>
              </Select>
              {form.method === 'fixed'
                ? <Input label="Price" inputMode="decimal" value={form.price} onChange={(e) => set({ price: e.target.value })} placeholder="8.50" />
                : <Input label="Percent off" inputMode="decimal" value={form.percent} onChange={(e) => set({ percent: e.target.value })} placeholder="20" />}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Input label="Lowest price" inputMode="decimal" value={form.minPrice} onChange={(e) => set({ minPrice: e.target.value })} />
              <Input label="Highest price" inputMode="decimal" value={form.maxPrice} onChange={(e) => set({ maxPrice: e.target.value })} />
              <Input label="From quantity" inputMode="numeric" value={form.minQty} onChange={(e) => set({ minQty: e.target.value })} />
              <Input label="Up to quantity" inputMode="numeric" value={form.maxQty} onChange={(e) => set({ maxQty: e.target.value })} />
            </div>
            <p className="text-xs text-neutral-500">The quantity range is for the quantity of that product on one sale line, for example a bulk price from 10.</p>
            <div className="flex justify-end gap-3"><Button variant="outline" onClick={() => setEditing(null)} disabled={saving}>Cancel</Button><Button onClick={save} isLoading={saving}>Save price</Button></div>
          </div>
        )}

        {loading ? <p className="text-sm text-neutral-500">Loading…</p> : items.length === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-600 dark:text-neutral-400">{dq ? 'No prices match.' : 'No prices yet. Add one for a product or a whole category.'}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-neutral-500"><th className="py-2 pr-3 font-medium">For</th><th className="py-2 pr-3 font-medium">Store price</th><th className="py-2 pr-3 font-medium">In this book</th>{canManage && <th className="py-2 font-medium"><span className="sr-only">Actions</span></th>}</tr></thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                {items.map((i) => (
                  <tr key={i.id}>
                    <td className="py-2 pr-3">{i.productName ?? i.categoryName ?? '—'} {!i.productId && <Badge size="sm">Category</Badge>}{i.sku && <span className="ml-1 text-xs text-neutral-500">{i.sku}</span>}</td>
                    <td className="py-2 pr-3 whitespace-nowrap">{i.listPriceInCents === null ? '—' : fmt(i.listPriceInCents)}</td>
                    <td className="py-2 pr-3">{describeItem(i, fmt)}</td>
                    {canManage && (
                      <td className="py-2 text-right whitespace-nowrap">
                        <Button variant="ghost" size="sm" aria-label="Edit price" onClick={() => startEdit(i)}><Pencil className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="sm" aria-label="Remove price" onClick={() => remove(i)}><Trash2 className="h-4 w-4" /></Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pages > 1 && (
          <div className="flex items-center justify-between text-sm text-neutral-600 dark:text-neutral-400">
            <span>{total} prices</span>
            <div className="flex gap-2"><Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button><Button variant="outline" size="sm" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</Button></div>
          </div>
        )}
      </div>
    </Modal>
  );
}
