import { describe, expect, it } from 'vitest';
import { describePromotion, emptyForm, parseCents, toForm, toInput, type PromoForm } from '../promotions';
import type { Promotion } from '../api/promotions';

const form = (o: Partial<PromoForm> = {}): PromoForm => ({ ...emptyForm(new Date('2026-12-01T10:00:00')), name: 'Sale', ...o });
const fmt = (c: number) => `$${(c / 100).toFixed(2)}`;

describe('parseCents', () => {
  it('reads amounts', () => {
    expect(parseCents('12')).toBe(1200); expect(parseCents('12.5')).toBe(1250); expect(parseCents('0.07')).toBe(7); expect(parseCents(' ')).toBeNull();
    expect(Number.isNaN(parseCents('12.345'))).toBe(true); expect(Number.isNaN(parseCents('abc'))).toBe(true); expect(Number.isNaN(parseCents('-5'))).toBe(true);
  });
});

describe('toInput', () => {
  it('builds a percentage promotion', () => {
    const r = toInput(form({ percent: '12.5', maximumDiscount: '5', code: ' save10 ', usageLimit: '100' }));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.input).toMatchObject({ kind: 'percentage', percent: 12.5, maximumDiscountInCents: 500, code: 'SAVE10', usageLimit: 100, canCombine: false });
  });
  it.each([
    [{ name: ' ' }, /name/], [{ percent: '0' }, /percentage/], [{ percent: '101' }, /percentage/], [{ code: 'a b' }, /coupon code/], [{ usageLimit: '0' }, /at least 1/],
    [{ usageLimit: 'x' }, /whole numbers/], [{ end: '2026-11-01T10:00' }, /after the start/], [{ timeStart: '10:00' }, /both/], [{ timeStart: '18:00', timeEnd: '09:00' }, /midnight/],
    [{ kind: 'fixed_amount' as const, amount: '' }, /how much/], [{ kind: 'fixed_amount' as const, amount: '1.234' }, /Amounts/],
    [{ kind: 'buy_x_get_y' as const }, /products or categories/], [{ kind: 'bundle' as const, bundleQuantity: '1', products: ['p'] }, /at least 2/],
    [{ kind: 'bundle' as const, products: ['p'] }, /price for the group/],
  ])('refuses %j', (o, why) => {
    const r = toInput(form(o as Partial<PromoForm>)); expect(r.ok).toBe(false); if (!r.ok) expect(r.error).toMatch(why);
  });
  it('builds a deal and a multi-buy, sorting the days', () => {
    const d = toInput(form({ kind: 'buy_x_get_y', buyQuantity: '2', getQuantity: '1', getPercent: '50', products: ['p1'], days: [6, 1] }));
    expect(d.ok && d.input).toMatchObject({ buyQuantity: 2, getQuantity: 1, getPercent: 50, validDaysOfWeek: [1, 6] });
    const b = toInput(form({ kind: 'bundle', bundleQuantity: '3', bundlePrice: '12', categories: ['c'] }));
    expect(b.ok && b.input).toMatchObject({ bundleQuantity: 3, bundlePriceInCents: 1200 });
  });
});

describe('describe and round trip', () => {
  const base: Promotion = {
    id: '1', name: 'X', kind: 'percentage', startDate: '2026-12-01T10:00:00.000Z', endDate: '2026-12-31T10:00:00.000Z', displayName: null, description: null, code: 'SAVE5', percent: 10, amountInCents: null,
    buyQuantity: null, getQuantity: null, getPercent: null, bundleQuantity: null, bundlePriceInCents: null, minimumPurchaseInCents: 1500, maximumDiscountInCents: 500, minimumQuantity: null,
    usageLimit: null, usageLimitPerCustomer: null, usageCount: 0, applicableProducts: [], applicableCategories: [], excludedProducts: [], excludedCategories: [], applicableStores: [], applicableCustomers: [],
    exclusiveWith: [], requiresCustomer: false, firstTimeCustomerOnly: false, canCombine: true, priority: 3, validDaysOfWeek: [1, 2], validTimeStart: '09:00', validTimeEnd: '17:00', currency: 'USD', isActive: true,
    status: 'active', termsAndConditions: null, internalNotes: null, createdAt: '', updatedAt: '',
  };
  it('describes each kind', () => {
    expect(describePromotion(base, fmt)).toBe('10% off · up to $5.00 · when spending $15.00+ · with code SAVE5');
    expect(describePromotion({ ...base, kind: 'bundle', bundleQuantity: 3, bundlePriceInCents: 1200, code: null, maximumDiscountInCents: null, minimumPurchaseInCents: null }, fmt)).toBe('3 for $12.00');
    expect(describePromotion({ ...base, kind: 'buy_x_get_y', buyQuantity: 2, getQuantity: 1, getPercent: 100, code: null, maximumDiscountInCents: null, minimumPurchaseInCents: null }, fmt)).toBe('Buy 2, get 1 free');
  });
  it('edits what was saved without changing it', () => {
    const r = toInput(toForm(base));
    expect(r.ok && r.input).toMatchObject({ kind: 'percentage', percent: 10, code: 'SAVE5', minimumPurchaseInCents: 1500, maximumDiscountInCents: 500, priority: 3, canCombine: true, validDaysOfWeek: [1, 2], validTimeStart: '09:00', validTimeEnd: '17:00' });
  });
});
