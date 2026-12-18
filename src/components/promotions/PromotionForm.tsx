'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { productApi } from '@/lib/api/products';
import { categoryApi, flattenCategoryTree } from '@/lib/api/categories';
import { storeApi } from '@/lib/api/stores';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { DAY_NAMES, KIND_LABEL, type PromoForm } from '@/lib/promotions';
import type { PromotionKind } from '@/lib/api/promotions';
import { X } from 'lucide-react';

type Named = { id: string; name: string };

const Section = ({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) => (
  <fieldset className="space-y-3 rounded-xl border border-neutral-200 dark:border-neutral-700 p-4">
    <legend className="px-2 text-sm font-semibold text-neutral-800 dark:text-neutral-100">{title}</legend>
    {hint && <p className="text-xs text-neutral-500 dark:text-neutral-400">{hint}</p>}
    {children}
  </fieldset>
);

const Check = ({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) => (
  <label className="flex items-start gap-2 text-sm text-neutral-700 dark:text-neutral-200">
    <input type="checkbox" className="mt-0.5 h-4 w-4 rounded border-neutral-300" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    <span>{label}{hint && <span className="block text-xs text-neutral-500 dark:text-neutral-400">{hint}</span>}</span>
  </label>
);

/** Search products, add them as chips. Names of chosen products are remembered so chips stay readable. */
function ProductPicker({ label, value, onChange, names }: { label: string; value: string[]; onChange: (v: string[]) => void; names: React.MutableRefObject<Map<string, string>> }) {
  const [q, setQ] = useState('');
  const dq = useDebouncedValue(q, 300);
  const [found, setFound] = useState<Named[]>([]);
  useEffect(() => {
    let alive = true;
    if (!dq.trim()) { setFound([]); return; }
    productApi.getAll({ search: dq.trim(), limit: 8, isActive: true }).then((r) => { if (alive) setFound((r.data?.data ?? []).map((p) => ({ id: p.id, name: p.name }))); }).catch(() => { if (alive) setFound([]); });
    return () => { alive = false; };
  }, [dq]);
  // Chips for products we only know by id (editing an old promotion): look their names up once.
  useEffect(() => {
    const missing = value.filter((id) => !names.current.has(id));
    if (!missing.length) return;
    let alive = true;
    Promise.all(missing.map((id) => productApi.getById(id).then((r) => [id, r.data?.product?.name ?? 'Product'] as const).catch(() => [id, 'Unknown product'] as const)))
      .then((pairs) => { if (!alive) return; pairs.forEach(([id, n]) => names.current.set(id, n)); setQ((x) => x); });
    return () => { alive = false; };
  }, [value, names]);
  return (
    <div>
      <Input label={label} placeholder="Search products by name or SKU…" value={q} onChange={(e) => setQ(e.target.value)} />
      {found.length > 0 && (
        <ul className="mt-1 max-h-40 overflow-auto rounded-lg border border-neutral-200 dark:border-neutral-700 divide-y divide-neutral-100 dark:divide-neutral-800">
          {found.filter((p) => !value.includes(p.id)).map((p) => (
            <li key={p.id}>
              <button type="button" className="w-full text-left px-3 py-2 text-sm hover:bg-neutral-50 dark:hover:bg-neutral-800" onClick={() => { names.current.set(p.id, p.name); onChange([...value, p.id]); setQ(''); }}>{p.name}</button>
            </li>
          ))}
        </ul>
      )}
      {value.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {value.map((id) => (
            <span key={id} className="inline-flex items-center gap-1 rounded-full bg-neutral-100 dark:bg-neutral-800 px-3 py-1 text-xs text-neutral-700 dark:text-neutral-200">
              {names.current.get(id) ?? '…'}
              <button type="button" aria-label={`Remove ${names.current.get(id) ?? 'product'}`} onClick={() => onChange(value.filter((x) => x !== id))}><X className="h-3 w-3" /></button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function Checklist({ label, items, value, onChange }: { label: string; items: Array<{ id: string; label: string }>; value: string[]; onChange: (v: string[]) => void }) {
  if (!items.length) return null;
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-neutral-700 dark:text-neutral-300">{label}</p>
      <div className="max-h-36 overflow-auto rounded-lg border border-neutral-200 dark:border-neutral-700 p-2 grid sm:grid-cols-2 gap-1">
        {items.map((i) => (
          <label key={i.id} className="flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-200 whitespace-pre">
            <input type="checkbox" className="h-4 w-4 rounded border-neutral-300" checked={value.includes(i.id)} onChange={(e) => onChange(e.target.checked ? [...value, i.id] : value.filter((x) => x !== i.id))} />
            {i.label}
          </label>
        ))}
      </div>
    </div>
  );
}

export function PromotionForm({ form, set, kindLocked, errors }: { form: PromoForm; set: (patch: Partial<PromoForm>) => void; kindLocked: boolean; errors?: string | null }) {
  const names = useRef(new Map<string, string>());
  const [cats, setCats] = useState<Array<{ id: string; label: string }>>([]);
  const [storeList, setStoreList] = useState<Array<{ id: string; label: string }>>([]);
  useEffect(() => {
    categoryApi.getTree(true).then((r) => setCats(flattenCategoryTree(r.data?.categories ?? []).map((c) => ({ id: c.id, label: c.label })))).catch(() => undefined);
    storeApi.getAll({ limit: 100, isActive: true }).then((r) => setStoreList((r.data?.data ?? []).map((s) => ({ id: s.id, label: s.displayName || s.name })))).catch(() => undefined);
  }, []);
  const isDeal = form.kind === 'buy_x_get_y' || form.kind === 'bundle';
  const needsTargets = isDeal;
  const days = useMemo(() => new Set(form.days), [form.days]);

  return (
    <div className="space-y-4">
      {errors && <p role="alert" className="rounded-lg bg-red-50 dark:bg-red-950/40 px-3 py-2 text-sm text-red-700 dark:text-red-300">{errors}</p>}

      <Section title="What it is">
        <Input label="Name" value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="Spring sale" />
        <Select label="Kind" value={form.kind} disabled={kindLocked} onChange={(e) => set({ kind: e.target.value as PromotionKind })}>
          {(Object.keys(KIND_LABEL) as PromotionKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
        </Select>
        {kindLocked && <p className="text-xs text-neutral-500">This promotion has been used on sales, so its kind cannot change. Switch it off and create a new one.</p>}
        {form.kind === 'percentage' && (
          <div className="grid sm:grid-cols-2 gap-3">
            <Input label="Percent off" inputMode="decimal" value={form.percent} onChange={(e) => set({ percent: e.target.value })} />
            <Input label="Most it can take off (optional)" inputMode="decimal" value={form.maximumDiscount} onChange={(e) => set({ maximumDiscount: e.target.value })} placeholder="e.g. 20.00" />
          </div>
        )}
        {form.kind === 'fixed_amount' && (
          <div className="grid sm:grid-cols-2 gap-3">
            <Input label="Amount off" inputMode="decimal" value={form.amount} onChange={(e) => set({ amount: e.target.value })} placeholder="e.g. 5.00" />
            <Input label="Most it can take off (optional)" inputMode="decimal" value={form.maximumDiscount} onChange={(e) => set({ maximumDiscount: e.target.value })} />
          </div>
        )}
        {form.kind === 'buy_x_get_y' && (
          <div className="grid sm:grid-cols-3 gap-3">
            <Input label="Customer buys" inputMode="numeric" value={form.buyQuantity} onChange={(e) => set({ buyQuantity: e.target.value })} />
            <Input label="and gets" inputMode="numeric" value={form.getQuantity} onChange={(e) => set({ getQuantity: e.target.value })} />
            <Input label="% off those (100 = free)" inputMode="decimal" value={form.getPercent} onChange={(e) => set({ getPercent: e.target.value })} />
          </div>
        )}
        {form.kind === 'bundle' && (
          <div className="grid sm:grid-cols-2 gap-3">
            <Input label="Number of items" inputMode="numeric" value={form.bundleQuantity} onChange={(e) => set({ bundleQuantity: e.target.value })} />
            <Input label="Price for the group" inputMode="decimal" value={form.bundlePrice} onChange={(e) => set({ bundlePrice: e.target.value })} placeholder="e.g. 12.00" />
          </div>
        )}
        {isDeal && <p className="text-xs text-neutral-500">The deal works on the cheapest or dearest matching items in the cart, as many times as they fit.</p>}
        <Input label="Coupon code (optional)" value={form.code} onChange={(e) => set({ code: e.target.value.toUpperCase() })} placeholder="Leave empty to apply automatically" helperText="With a code, the cashier types it in; without one the promotion applies by itself." />
        <Input label="Description (optional)" value={form.description} onChange={(e) => set({ description: e.target.value })} />
      </Section>

      <Section title="What it covers" hint={needsTargets ? 'A deal needs at least one product or category.' : 'Leave both empty to cover everything in the cart.'}>
        <ProductPicker label="Only these products" value={form.products} onChange={(v) => set({ products: v })} names={names} />
        <Checklist label="Only these categories (includes sub-categories)" items={cats} value={form.categories} onChange={(v) => set({ categories: v })} />
        <ProductPicker label="Never these products" value={form.excludedProducts} onChange={(v) => set({ excludedProducts: v })} names={names} />
        <Checklist label="Never these categories" items={cats} value={form.excludedCategories} onChange={(v) => set({ excludedCategories: v })} />
        <Checklist label="Only in these stores (none ticked = every store)" items={storeList} value={form.stores} onChange={(v) => set({ stores: v })} />
      </Section>

      <Section title="When it applies">
        <div className="grid sm:grid-cols-2 gap-3">
          <Input label="Starts" type="datetime-local" value={form.start} onChange={(e) => set({ start: e.target.value })} />
          <Input label="Ends" type="datetime-local" value={form.end} onChange={(e) => set({ end: e.target.value })} />
        </div>
        <div>
          <p className="mb-1.5 text-sm font-medium text-neutral-700 dark:text-neutral-300">Days of the week (none ticked = every day)</p>
          <div className="flex flex-wrap gap-2">
            {DAY_NAMES.map((n, d) => (
              <label key={n} className={`cursor-pointer rounded-full border px-3 py-1 text-sm ${days.has(d) ? 'border-primary-500 bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300' : 'border-neutral-300 dark:border-neutral-600 text-neutral-700 dark:text-neutral-300'}`}>
                <input type="checkbox" className="sr-only" checked={days.has(d)} onChange={(e) => set({ days: e.target.checked ? [...form.days, d] : form.days.filter((x) => x !== d) })} />
                {n}
              </label>
            ))}
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <Input label="From time (optional)" type="time" value={form.timeStart} onChange={(e) => set({ timeStart: e.target.value })} />
          <Input label="Until time (optional)" type="time" value={form.timeEnd} onChange={(e) => set({ timeEnd: e.target.value })} helperText="The store's local time. A window cannot cross midnight." />
        </div>
      </Section>

      <Section title="Limits and rules">
        <div className="grid sm:grid-cols-2 gap-3">
          <Input label="Minimum spend (optional)" inputMode="decimal" value={form.minimumPurchase} onChange={(e) => set({ minimumPurchase: e.target.value })} />
          {!isDeal && <Input label="Minimum items (optional)" inputMode="numeric" value={form.minimumQuantity} onChange={(e) => set({ minimumQuantity: e.target.value })} />}
          <Input label="Total uses (optional)" inputMode="numeric" value={form.usageLimit} onChange={(e) => set({ usageLimit: e.target.value })} />
          <Input label="Uses per customer (optional)" inputMode="numeric" value={form.usageLimitPerCustomer} onChange={(e) => set({ usageLimitPerCustomer: e.target.value })} helperText="Needs a customer on the sale." />
        </div>
        <Check label="Needs a customer on the sale" checked={form.requiresCustomer} onChange={(v) => set({ requiresCustomer: v })} />
        <Check label="First-time customers only" checked={form.firstTimeCustomerOnly} onChange={(v) => set({ firstTimeCustomerOnly: v })} />
        <Check label="Can be combined with other promotions" hint="Off: if this one applies, no other promotion joins it on the same sale." checked={form.canCombine} onChange={(v) => set({ canCombine: v })} />
        <Input label="Priority" inputMode="numeric" value={form.priority} onChange={(e) => set({ priority: e.target.value })} helperText="Higher goes first when several apply." />
      </Section>

      <Section title="Notes">
        <Input label="Terms shown to staff (optional)" value={form.terms} onChange={(e) => set({ terms: e.target.value })} />
        <Input label="Internal notes (optional)" value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
        <Check label="Switched on" checked={form.isActive} onChange={(v) => set({ isActive: v })} />
      </Section>
    </div>
  );
}
