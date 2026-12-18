'use client';

import { useEffect, useState } from 'react';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { storeApi } from '@/lib/api/stores';
import { CUSTOMER_TYPES, DAY_NAMES, TYPE_LABEL, type BookForm } from '@/lib/pricing';
import type { PriceBookType } from '@/lib/api/pricing';

const Section = ({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) => (
  <fieldset className="space-y-3 rounded-xl border border-neutral-200 dark:border-neutral-700 p-4">
    <legend className="px-2 text-sm font-semibold text-neutral-800 dark:text-neutral-100">{title}</legend>
    {hint && <p className="text-xs text-neutral-500 dark:text-neutral-400">{hint}</p>}
    {children}
  </fieldset>
);

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export function PriceBookForm({ form, set, error, editing }: { form: BookForm; set: (p: Partial<BookForm>) => void; error?: string | null; editing: boolean }) {
  const [storeList, setStoreList] = useState<Array<{ id: string; label: string }>>([]);
  useEffect(() => { storeApi.getAll({ limit: 100, isActive: true }).then((r) => setStoreList((r.data?.data ?? []).map((s) => ({ id: s.id, label: s.displayName || s.name })))).catch(() => undefined); }, []);
  return (
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-lg bg-red-50 dark:bg-red-950/40 px-3 py-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
      <Section title="What it is">
        <div className="grid sm:grid-cols-2 gap-3">
          <Input label="Name" value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="Wholesale prices" />
          <Input label="Code" value={form.code} onChange={(e) => set({ code: e.target.value.toUpperCase() })} placeholder="WHOLESALE" helperText="Letters, numbers, - or _. Must be unique." />
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <Select label="Type" value={form.type} onChange={(e) => set({ type: e.target.value as PriceBookType })}>
            {(Object.keys(TYPE_LABEL) as PriceBookType[]).map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
          </Select>
          <Input label="Priority" inputMode="numeric" value={form.priority} onChange={(e) => set({ priority: e.target.value })} helperText="When two books price the same product, the higher number wins." />
        </div>
        <Input label="Default discount % (optional)" inputMode="decimal" value={form.defaultDiscount} onChange={(e) => set({ defaultDiscount: e.target.value })} placeholder="e.g. 10" helperText="Taken off every product this book has no price for." />
        <Input label="Description (optional)" value={form.description} onChange={(e) => set({ description: e.target.value })} />
        {editing && <p className="text-xs text-neutral-500">The currency of a book cannot change. It only prices stores that sell in its currency.</p>}
      </Section>

      <Section title="Who gets it" hint="Leave all empty for everyone, including walk-in sales with no customer. When you choose customer types and groups, a customer must match both.">
        <div>
          <p className="mb-1.5 text-sm font-medium text-neutral-700 dark:text-neutral-300">Customer types</p>
          <div className="flex flex-wrap gap-4">
            {CUSTOMER_TYPES.map((t) => (
              <label key={t.key} className="flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-200">
                <input type="checkbox" className="h-4 w-4 rounded border-neutral-300" checked={form.customerTypes.includes(t.key)} onChange={() => set({ customerTypes: toggle(form.customerTypes, t.key) })} />{t.label}
              </label>
            ))}
          </div>
        </div>
        <Input label="Customer groups (optional)" value={form.groups} onChange={(e) => set({ groups: e.target.value })} placeholder="staff, partners" helperText="Separate with commas. A customer's group is set on their profile." />
        {storeList.length > 1 && (
          <div>
            <p className="mb-1.5 text-sm font-medium text-neutral-700 dark:text-neutral-300">Only these stores</p>
            <div className="max-h-32 overflow-auto rounded-lg border border-neutral-200 dark:border-neutral-700 p-2 grid sm:grid-cols-2 gap-1">
              {storeList.map((s) => (
                <label key={s.id} className="flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-200">
                  <input type="checkbox" className="h-4 w-4 rounded border-neutral-300" checked={form.stores.includes(s.id)} onChange={() => set({ stores: toggle(form.stores, s.id) })} />{s.label}
                </label>
              ))}
            </div>
            <p className="mt-1 text-xs text-neutral-500">None ticked = every store.</p>
          </div>
        )}
      </Section>

      <Section title="When" hint="Dates and times use the store's own time zone. Leave empty for always.">
        <div className="grid sm:grid-cols-2 gap-3">
          <Input label="From (date)" type="date" value={form.from} onChange={(e) => set({ from: e.target.value })} />
          <Input label="Until (date, included)" type="date" value={form.until} onChange={(e) => set({ until: e.target.value })} />
        </div>
        <div>
          <p className="mb-1.5 text-sm font-medium text-neutral-700 dark:text-neutral-300">Days of the week</p>
          <div className="flex flex-wrap gap-3">
            {DAY_NAMES.map((d, i) => (
              <label key={d} className="flex items-center gap-1.5 text-sm text-neutral-700 dark:text-neutral-200">
                <input type="checkbox" className="h-4 w-4 rounded border-neutral-300" checked={form.days.includes(i)} onChange={() => set({ days: toggle(form.days, i) })} />{d}
              </label>
            ))}
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <Input label="From time" type="time" value={form.timeStart} onChange={(e) => set({ timeStart: e.target.value })} />
          <Input label="Until time (not included)" type="time" value={form.timeEnd} onChange={(e) => set({ timeEnd: e.target.value })} />
        </div>
      </Section>

      <label className="flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-200">
        <input type="checkbox" className="h-4 w-4 rounded border-neutral-300" checked={form.isActive} onChange={(e) => set({ isActive: e.target.checked })} />Switched on
      </label>
      <Input label="Internal notes (optional)" value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
    </div>
  );
}
