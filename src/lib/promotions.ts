/**
 * Pure helpers for the Promotions page: the form's shape, turning it into what the API takes (and back), a quick check with plain
 * words, and a one-line description of what a promotion does. No React here, so it is unit-tested.
 */
import type { Promotion, PromotionInput, PromotionKind, PromotionStatus } from './api/promotions';

export const KIND_LABEL: Record<PromotionKind, string> = {
  percentage: 'Percentage off',
  fixed_amount: 'Amount off',
  buy_x_get_y: 'Buy X get Y',
  bundle: 'Multi-buy (N for a price)',
};

export const STATUS_LABEL: Record<PromotionStatus, string> = {
  active: 'Active', scheduled: 'Scheduled', expired: 'Expired', used_up: 'Used up', inactive: 'Switched off',
};

export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export interface PromoForm {
  name: string; displayName: string; description: string; code: string; kind: PromotionKind;
  percent: string; amount: string; buyQuantity: string; getQuantity: string; getPercent: string; bundleQuantity: string; bundlePrice: string;
  minimumPurchase: string; maximumDiscount: string; minimumQuantity: string; usageLimit: string; usageLimitPerCustomer: string;
  products: string[]; categories: string[]; excludedProducts: string[]; excludedCategories: string[]; stores: string[];
  requiresCustomer: boolean; firstTimeCustomerOnly: boolean; canCombine: boolean; priority: string;
  start: string; end: string; days: number[]; timeStart: string; timeEnd: string; isActive: boolean; terms: string; notes: string;
}

/** "2026-12-25T09:30" for a datetime-local box, from an ISO instant (in the browser's own time zone). */
export const toLocalInput = (iso: string): string => {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

export function emptyForm(now = new Date()): PromoForm {
  const end = new Date(now.getTime() + 30 * 86_400_000);
  return {
    name: '', displayName: '', description: '', code: '', kind: 'percentage',
    percent: '10', amount: '', buyQuantity: '1', getQuantity: '1', getPercent: '100', bundleQuantity: '3', bundlePrice: '',
    minimumPurchase: '', maximumDiscount: '', minimumQuantity: '', usageLimit: '', usageLimitPerCustomer: '',
    products: [], categories: [], excludedProducts: [], excludedCategories: [], stores: [],
    requiresCustomer: false, firstTimeCustomerOnly: false, canCombine: false, priority: '0',
    start: toLocalInput(now.toISOString()), end: toLocalInput(end.toISOString()), days: [], timeStart: '', timeEnd: '', isActive: true, terms: '', notes: '',
  };
}

const money = (cents: number | null) => (cents === null ? '' : (cents / 100).toFixed(2));

export function toForm(p: Promotion): PromoForm {
  return {
    name: p.name, displayName: p.displayName ?? '', description: p.description ?? '', code: p.code ?? '', kind: p.kind,
    percent: p.percent === null ? '' : String(p.percent), amount: money(p.amountInCents), buyQuantity: p.buyQuantity === null ? '1' : String(p.buyQuantity),
    getQuantity: p.getQuantity === null ? '1' : String(p.getQuantity), getPercent: p.getPercent === null ? '100' : String(p.getPercent),
    bundleQuantity: p.bundleQuantity === null ? '3' : String(p.bundleQuantity), bundlePrice: money(p.bundlePriceInCents),
    minimumPurchase: money(p.minimumPurchaseInCents), maximumDiscount: money(p.maximumDiscountInCents),
    minimumQuantity: p.minimumQuantity === null ? '' : String(p.minimumQuantity), usageLimit: p.usageLimit === null ? '' : String(p.usageLimit),
    usageLimitPerCustomer: p.usageLimitPerCustomer === null ? '' : String(p.usageLimitPerCustomer),
    products: p.applicableProducts, categories: p.applicableCategories, excludedProducts: p.excludedProducts, excludedCategories: p.excludedCategories, stores: p.applicableStores,
    requiresCustomer: p.requiresCustomer, firstTimeCustomerOnly: p.firstTimeCustomerOnly, canCombine: p.canCombine, priority: String(p.priority),
    start: toLocalInput(p.startDate), end: toLocalInput(p.endDate), days: p.validDaysOfWeek ?? [], timeStart: p.validTimeStart ?? '', timeEnd: p.validTimeEnd ?? '',
    isActive: p.isActive, terms: p.termsAndConditions ?? '', notes: p.internalNotes ?? '',
  };
}

/** A typed amount ("12.50") to minor units, or null for blank, or NaN for something that is not an amount. */
export function parseCents(text: string): number | null {
  const t = text.trim();
  if (!t) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return NaN;
  return Math.round(Number(t) * 100);
}
const parseInt0 = (text: string): number | null => {
  const t = text.trim();
  if (!t) return null;
  return /^-?\d+$/.test(t) ? Number(t) : NaN;
};

export type FormResult = { ok: true; input: PromotionInput } | { ok: false; error: string };

export function toInput(f: PromoForm): FormResult {
  const fail = (error: string): FormResult => ({ ok: false, error });
  if (!f.name.trim()) return fail('Give the promotion a name');
  const code = f.code.trim().toUpperCase();
  if (code && !/^[A-Z0-9_-]{3,50}$/.test(code)) return fail('A coupon code is 3 to 50 letters, numbers, - or _');
  const [amount, bundlePrice, minPurchase, maxDiscount] = [f.amount, f.bundlePrice, f.minimumPurchase, f.maximumDiscount].map(parseCents);
  if ([amount, bundlePrice, minPurchase, maxDiscount].some((v) => Number.isNaN(v))) return fail('Amounts look like 12 or 12.50');
  const ints = { usageLimit: parseInt0(f.usageLimit), perCustomer: parseInt0(f.usageLimitPerCustomer), minQty: parseInt0(f.minimumQuantity), priority: parseInt0(f.priority) };
  if (Object.values(ints).some((v) => Number.isNaN(v))) return fail('Limits, quantities and priority are whole numbers');
  if (ints.usageLimit !== null && ints.usageLimit < 1) return fail('The number of uses must be at least 1');
  if (ints.perCustomer !== null && ints.perCustomer < 1) return fail('Uses per customer must be at least 1');

  const input: PromotionInput = {
    name: f.name.trim(), displayName: f.displayName.trim() || null, description: f.description.trim() || null, code: code || null, kind: f.kind,
    minimumPurchaseInCents: minPurchase, usageLimit: ints.usageLimit, usageLimitPerCustomer: ints.perCustomer,
    applicableProducts: f.products, applicableCategories: f.categories, excludedProducts: f.excludedProducts, excludedCategories: f.excludedCategories, applicableStores: f.stores,
    requiresCustomer: f.requiresCustomer, firstTimeCustomerOnly: f.firstTimeCustomerOnly, canCombine: f.canCombine, priority: ints.priority ?? 0,
    startDate: '', endDate: '', validDaysOfWeek: f.days.length ? [...f.days].sort() : null, validTimeStart: f.timeStart || null, validTimeEnd: f.timeEnd || null,
    isActive: f.isActive, termsAndConditions: f.terms.trim() || null, internalNotes: f.notes.trim() || null,
  };
  const start = new Date(f.start), end = new Date(f.end);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return fail('Pick a start and an end');
  if (end <= start) return fail('The end must be after the start');
  input.startDate = start.toISOString(); input.endDate = end.toISOString();
  if (Boolean(f.timeStart) !== Boolean(f.timeEnd)) return fail('Give both a start and an end time, or neither');
  if (f.timeStart && f.timeEnd && f.timeStart >= f.timeEnd) return fail('The time window cannot cross midnight: the start must be before the end');

  if (f.kind === 'percentage') {
    const pct = Number(f.percent);
    if (!f.percent.trim() || !(pct > 0 && pct <= 100)) return fail('The percentage must be above 0 and at most 100');
    input.percent = pct; input.maximumDiscountInCents = maxDiscount; input.minimumQuantity = ints.minQty;
  } else if (f.kind === 'fixed_amount') {
    if (!amount || amount < 1) return fail('Enter how much comes off');
    input.amountInCents = amount; input.maximumDiscountInCents = maxDiscount; input.minimumQuantity = ints.minQty;
  } else if (f.kind === 'buy_x_get_y') {
    const buy = parseInt0(f.buyQuantity), get = parseInt0(f.getQuantity), pct = Number(f.getPercent);
    if (!buy || !get || buy < 1 || get < 1) return fail('Buy and get quantities must be at least 1');
    if (!(pct > 0 && pct <= 100)) return fail('The discount on the free items must be above 0 and at most 100%');
    if (!f.products.length && !f.categories.length) return fail('Choose which products or categories the deal covers');
    input.buyQuantity = buy; input.getQuantity = get; input.getPercent = pct; input.minimumQuantity = ints.minQty;
  } else {
    const qty = parseInt0(f.bundleQuantity);
    if (!qty || qty < 2) return fail('A multi-buy needs at least 2 items');
    if (!bundlePrice || bundlePrice < 1) return fail('Enter the price for the group');
    if (!f.products.length && !f.categories.length) return fail('Choose which products or categories the deal covers');
    input.bundleQuantity = qty; input.bundlePriceInCents = bundlePrice;
  }
  return { ok: true, input };
}

/** One line saying what the promotion does, in plain words. `fmt` formats minor units in the promotion's currency. */
export function describePromotion(p: Promotion, fmt: (cents: number) => string): string {
  const parts: string[] = [];
  if (p.kind === 'percentage') parts.push(`${p.percent}% off`);
  else if (p.kind === 'fixed_amount') parts.push(`${fmt(p.amountInCents ?? 0)} off`);
  else if (p.kind === 'buy_x_get_y') parts.push(`Buy ${p.buyQuantity}, get ${p.getQuantity} ${p.getPercent === 100 ? 'free' : `at ${p.getPercent}% off`}`);
  else parts.push(`${p.bundleQuantity} for ${fmt(p.bundlePriceInCents ?? 0)}`);
  if (p.maximumDiscountInCents) parts.push(`up to ${fmt(p.maximumDiscountInCents)}`);
  if (p.minimumPurchaseInCents) parts.push(`when spending ${fmt(p.minimumPurchaseInCents)}+`);
  if (p.code) parts.push(`with code ${p.code}`);
  return parts.join(' · ');
}
