import type { PriceBook, PriceBookInput, PriceBookItem, PriceBookItemInput, PriceBookType, PriceMethod } from './api/pricing';
import { parseCents } from './promotions';

export const TYPE_LABEL: Record<PriceBookType, string> = { standard: 'Standard', wholesale: 'Wholesale', employee: 'Employee', vip: 'VIP', seasonal: 'Seasonal', promotional: 'Promotional' };
export const CUSTOMER_TYPES: Array<{ key: string; label: string }> = [{ key: 'retail', label: 'Retail' }, { key: 'wholesale', label: 'Wholesale' }, { key: 'b2b', label: 'Business (B2B)' }, { key: 'vip', label: 'VIP' }];
export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export interface BookForm {
  code: string; name: string; description: string; type: PriceBookType; customerTypes: string[]; groups: string; stores: string[];
  from: string; until: string; days: number[]; timeStart: string; timeEnd: string; priority: string; defaultDiscount: string; isActive: boolean; notes: string;
}

export const emptyBookForm = (): BookForm => ({ code: '', name: '', description: '', type: 'wholesale', customerTypes: ['wholesale'], groups: '', stores: [], from: '', until: '', days: [], timeStart: '', timeEnd: '', priority: '0', defaultDiscount: '', isActive: true, notes: '' });

export const toBookForm = (b: PriceBook): BookForm => ({
  code: b.code, name: b.name, description: b.description ?? '', type: b.type, customerTypes: b.customerTypes, groups: b.customerGroups.join(', '), stores: b.applicableStores,
  from: b.effectiveFrom ?? '', until: b.effectiveUntil ?? '', days: b.validDays ?? [], timeStart: b.timeStart ?? '', timeEnd: b.timeEnd ?? '', priority: String(b.priority),
  defaultDiscount: b.defaultDiscountPercent === null ? '' : String(b.defaultDiscountPercent), isActive: b.isActive, notes: b.notes ?? '',
});

export type BookResult = { ok: true; input: PriceBookInput } | { ok: false; error: string };

/** The screen's checks, in plain words. The API repeats them: this only saves a round trip. */
export function toBookInput(f: BookForm): BookResult {
  if (!f.name.trim()) return { ok: false, error: 'Give the price book a name' };
  if (!/^[A-Za-z0-9_-]{3,50}$/.test(f.code.trim())) return { ok: false, error: 'A code is 3 to 50 letters, numbers, - or _' };
  if (f.from && f.until && f.until < f.from) return { ok: false, error: 'The end date is before the start date' };
  if (Boolean(f.timeStart) !== Boolean(f.timeEnd)) return { ok: false, error: 'Give both a start and an end time, or neither' };
  if (f.timeStart && f.timeEnd && f.timeStart >= f.timeEnd) return { ok: false, error: 'The time window cannot cross midnight: the start must be before the end' };
  const priority = Number(f.priority || '0');
  if (!Number.isInteger(priority)) return { ok: false, error: 'Priority is a whole number' };
  let def: number | null = null;
  if (f.defaultDiscount.trim()) {
    def = Number(f.defaultDiscount);
    if (!Number.isFinite(def) || def <= 0 || def > 100 || Math.abs(def * 100 - Math.round(def * 100)) > 1e-6) return { ok: false, error: 'The default discount is above 0 and at most 100, with up to 2 decimals' };
  }
  return {
    ok: true,
    input: {
      code: f.code.trim(), name: f.name.trim(), description: f.description.trim() || null, type: f.type, customerTypes: f.customerTypes,
      customerGroups: f.groups.split(',').map((g) => g.trim()).filter(Boolean), applicableStores: f.stores, effectiveFrom: f.from || null, effectiveUntil: f.until || null,
      validDays: f.days.length ? [...f.days].sort() : null, timeStart: f.timeStart || null, timeEnd: f.timeEnd || null, priority, defaultDiscountPercent: def, isActive: f.isActive, notes: f.notes.trim() || null,
    },
  };
}

/** Who a book is for, in one line. */
export function describeAudience(b: Pick<PriceBook, 'customerTypes' | 'customerGroups'>): string {
  const parts = [...b.customerTypes.map((t) => CUSTOMER_TYPES.find((c) => c.key === t)?.label ?? t), ...b.customerGroups.map((g) => `group "${g}"`)];
  return parts.length ? parts.join(', ') : 'Everyone';
}

/** When a book applies, in one line. */
export function describeWindow(b: Pick<PriceBook, 'effectiveFrom' | 'effectiveUntil' | 'validDays' | 'timeStart' | 'timeEnd'>): string {
  const parts: string[] = [];
  if (b.effectiveFrom && b.effectiveUntil) parts.push(`${b.effectiveFrom} to ${b.effectiveUntil}`);
  else if (b.effectiveFrom) parts.push(`from ${b.effectiveFrom}`);
  else if (b.effectiveUntil) parts.push(`until ${b.effectiveUntil}`);
  if (b.validDays?.length) parts.push(b.validDays.map((d) => DAY_NAMES[d]).join(', '));
  if (b.timeStart && b.timeEnd) parts.push(`${b.timeStart}–${b.timeEnd}`);
  return parts.length ? parts.join(' · ') : 'Always';
}

export interface ItemForm { target: 'product' | 'category'; productId: string; categoryId: string; method: PriceMethod; price: string; percent: string; minPrice: string; maxPrice: string; minQty: string; maxQty: string }
export const emptyItemForm = (): ItemForm => ({ target: 'product', productId: '', categoryId: '', method: 'fixed', price: '', percent: '', minPrice: '', maxPrice: '', minQty: '', maxQty: '' });
export const toItemForm = (i: PriceBookItem): ItemForm => ({
  target: i.productId ? 'product' : 'category', productId: i.productId ?? '', categoryId: i.categoryId ?? '', method: i.method,
  price: i.fixedPriceInCents === null ? '' : (i.fixedPriceInCents / 100).toFixed(2), percent: i.discountPercent === null ? '' : String(i.discountPercent),
  minPrice: i.minPriceInCents === null ? '' : (i.minPriceInCents / 100).toFixed(2), maxPrice: i.maxPriceInCents === null ? '' : (i.maxPriceInCents / 100).toFixed(2),
  minQty: i.minQuantity === null ? '' : String(i.minQuantity), maxQty: i.maxQuantity === null ? '' : String(i.maxQuantity),
});

export type ItemResult = { ok: true; input: PriceBookItemInput } | { ok: false; error: string };

export function toItemInput(f: ItemForm): ItemResult {
  if (f.target === 'product' ? !f.productId : !f.categoryId) return { ok: false, error: f.target === 'product' ? 'Choose a product' : 'Choose a category' };
  let fixed: number | null = null, percent: number | null = null;
  if (f.method === 'fixed') {
    fixed = parseCents(f.price);
    if (fixed === null || Number.isNaN(fixed)) return { ok: false, error: 'Enter the fixed price, like 8.50' };
  } else {
    percent = Number(f.percent);
    if (!f.percent.trim() || !Number.isFinite(percent) || percent <= 0 || percent > 100 || Math.abs(percent * 100 - Math.round(percent * 100)) > 1e-6) return { ok: false, error: 'The discount is above 0 and at most 100, with up to 2 decimals' };
  }
  const min = parseCents(f.minPrice), max = parseCents(f.maxPrice);
  if (Number.isNaN(min) || Number.isNaN(max)) return { ok: false, error: 'The lowest and highest price are amounts, like 2.50' };
  if (min !== null && max !== null && min > max) return { ok: false, error: 'The lowest price is above the highest price' };
  const q = (t: string) => (t.trim() ? Number(t) : null);
  const minQ = q(f.minQty), maxQ = q(f.maxQty);
  for (const v of [minQ, maxQ]) if (v !== null && (!Number.isInteger(v) || v < 1)) return { ok: false, error: 'Quantities are whole numbers from 1' };
  if (minQ !== null && maxQ !== null && maxQ < minQ) return { ok: false, error: 'The largest quantity is below the smallest' };
  return { ok: true, input: { productId: f.target === 'product' ? f.productId : null, categoryId: f.target === 'category' ? f.categoryId : null, method: f.method, fixedPriceInCents: fixed, discountPercent: percent, minPriceInCents: min, maxPriceInCents: max, minQuantity: minQ, maxQuantity: maxQ } };
}

/** What a price item does, in one line. */
export function describeItem(i: PriceBookItem, fmt: (cents: number) => string): string {
  const base = i.method === 'fixed' ? `${fmt(i.fixedPriceInCents ?? 0)}` : `${i.discountPercent}% off`;
  const q = i.minQuantity || i.maxQuantity ? ` · quantity ${i.minQuantity ?? 1}${i.maxQuantity ? `–${i.maxQuantity}` : '+'}` : '';
  const clamp = i.minPriceInCents !== null || i.maxPriceInCents !== null ? ` · ${i.minPriceInCents !== null ? `not below ${fmt(i.minPriceInCents)}` : ''}${i.minPriceInCents !== null && i.maxPriceInCents !== null ? ', ' : ''}${i.maxPriceInCents !== null ? `not above ${fmt(i.maxPriceInCents)}` : ''}` : '';
  return base + q + clamp;
}
