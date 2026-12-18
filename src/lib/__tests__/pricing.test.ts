import { describe, expect, it } from 'vitest';
import { describeAudience, describeItem, describeWindow, emptyBookForm, emptyItemForm, toBookInput, toItemInput } from '../pricing';
import type { PriceBookItem } from '../api/pricing';

const fmt = (c: number) => `$${(c / 100).toFixed(2)}`;
const book = (o = {}) => ({ ...emptyBookForm(), code: 'wh-1', name: 'Wholesale', ...o });

describe('toBookInput', () => {
  it('accepts a normal book and tidies it', () => {
    const r = toBookInput(book({ name: '  Wholesale ', groups: ' staff , vip ,, ', days: [6, 0], priority: '5' }));
    expect(r.ok && r.input).toMatchObject({ name: 'Wholesale', customerGroups: ['staff', 'vip'], validDays: [0, 6], priority: 5, customerTypes: ['wholesale'] });
  });
  it.each([
    [{ name: ' ' }, /name/], [{ code: 'a' }, /code/], [{ code: 'a b' }, /code/], [{ from: '2026-06-02', until: '2026-06-01' }, /before/], [{ timeStart: '09:00' }, /both/],
    [{ timeStart: '18:00', timeEnd: '09:00' }, /midnight/], [{ priority: '1.5' }, /Priority/], [{ defaultDiscount: '0' }, /default discount/], [{ defaultDiscount: '101' }, /default discount/], [{ defaultDiscount: '5.123' }, /default discount/],
  ])('refuses %j', (o, re) => { const r = toBookInput(book(o)); expect(r.ok).toBe(false); expect(!r.ok && r.error).toMatch(re); });
  it('leaves every window empty when nothing is set', () => {
    const r = toBookInput(book()); expect(r.ok && [r.input.validDays, r.input.timeStart, r.input.effectiveFrom, r.input.defaultDiscountPercent]).toEqual([null, null, null, null]);
  });
});

describe('toItemInput', () => {
  const item = (o = {}) => ({ ...emptyItemForm(), productId: 'p1', price: '8.50', ...o });
  it('builds a fixed price in cents', () => { const r = toItemInput(item()); expect(r.ok && r.input).toMatchObject({ productId: 'p1', categoryId: null, method: 'fixed', fixedPriceInCents: 850, discountPercent: null }); });
  it('builds a percentage for a category', () => { const r = toItemInput(item({ target: 'category', categoryId: 'c1', productId: '', method: 'discount_percent', percent: '12.5' })); expect(r.ok && r.input).toMatchObject({ productId: null, categoryId: 'c1', discountPercent: 12.5, fixedPriceInCents: null }); });
  it.each([
    [{ productId: '' }, /product/], [{ price: '' }, /fixed price/], [{ price: '8.505' }, /fixed price/], [{ method: 'discount_percent', percent: '0' }, /discount/], [{ method: 'discount_percent', percent: '' }, /discount/],
    [{ minPrice: '5', maxPrice: '4' }, /lowest/], [{ minPrice: 'x' }, /amounts/], [{ minQty: '0' }, /whole/], [{ minQty: '5', maxQty: '4' }, /largest/],
  ])('refuses %j', (o, re) => { const r = toItemInput(item(o)); expect(r.ok).toBe(false); expect(!r.ok && r.error).toMatch(re); });
});

describe('descriptions', () => {
  it('says who and when', () => {
    expect(describeAudience({ customerTypes: [], customerGroups: [] })).toBe('Everyone');
    expect(describeAudience({ customerTypes: ['wholesale'], customerGroups: ['staff'] })).toBe('Wholesale, group "staff"');
    expect(describeWindow({ effectiveFrom: null, effectiveUntil: null, validDays: null, timeStart: null, timeEnd: null })).toBe('Always');
    expect(describeWindow({ effectiveFrom: '2026-12-01', effectiveUntil: '2026-12-31', validDays: [6, 0], timeStart: '09:00', timeEnd: '17:00' })).toBe('2026-12-01 to 2026-12-31 · Sat, Sun · 09:00–17:00');
  });
  it('says what a price does', () => {
    const base = { id: 'i', productId: 'p', categoryId: null, productName: 'x', sku: null, categoryName: null, listPriceInCents: 1000, method: 'fixed', fixedPriceInCents: 850, discountPercent: null, minPriceInCents: null, maxPriceInCents: null, minQuantity: null, maxQuantity: null, isActive: true } as PriceBookItem;
    expect(describeItem(base, fmt)).toBe('$8.50');
    expect(describeItem({ ...base, method: 'discount_percent', discountPercent: 20, minQuantity: 10, maxQuantity: 20, minPriceInCents: 400 }, fmt)).toBe('20% off · quantity 10–20 · not below $4.00');
    expect(describeItem({ ...base, minQuantity: 5 }, fmt)).toBe('$8.50 · quantity 5+');
  });
});
