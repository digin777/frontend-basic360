import { describe, expect, it } from 'vitest';
import { buildSearchIndex, searchNav } from '@/lib/navSearch';

const all = () => true;
const stores = [{ id: 'a1', name: 'Main Street Store', storeCode: 'MS01' }, { id: 'b2', name: 'Airport Kiosk' }];
const idx = (o: Partial<Parameters<typeof buildSearchIndex>[0]> = {}) => buildSearchIndex({ canAccess: all, stores, ...o });
const hrefs = (q: string, i = idx()) => searchNav(i, q).flat.map((e) => e.href);

describe('index', () => {
  it('contains every menu entry and each store\'s pages', () => {
    const h = idx().map((e) => e.href);
    for (const p of ['/dashboard', '/stores', '/customers', '/products', '/categories', '/suppliers', '/tax-rates', '/users', '/roles', '/settings',
      '/stores/a1', '/stores/a1/inventory', '/stores/a1/shifts', '/stores/b2/reports']) expect(h).toContain(p);
  });
  it('never offers a screen the person cannot open', () => {
    const i = idx({ canAccess: (p) => !p.startsWith('/users') && !p.endsWith('/staff') });
    expect(hrefs('users', i)).not.toContain('/users');
    expect(hrefs('staff', i).some((h) => h.endsWith('/staff'))).toBe(false);
  });
  it('leaves out stores the person may not use', () => {
    const i = idx({ canUseStore: (id) => id === 'b2' });
    expect(i.some((e) => e.href.startsWith('/stores/a1'))).toBe(false);
    expect(i.some((e) => e.href.startsWith('/stores/b2'))).toBe(true);
  });
  it('skips store pages entirely without stores.view', () => {
    expect(idx({ canAccess: (p) => !p.startsWith('/stores') }).some((e) => e.href.startsWith('/stores'))).toBe(false);
  });
});

describe('matching', () => {
  it('is empty for a blank query', () => {
    expect(searchNav(idx(), '   ').flat).toEqual([]);
  });
  it('is case-insensitive and matches prefixes', () => {
    expect(hrefs('PROD')[0]).toBe('/products');
  });
  it('ranks a label match above a keyword match', () => {
    expect(hrefs('tax')[0]).toBe('/tax-rates');
    expect(hrefs('gst')).toContain('/tax-rates');
  });
  it('finds screens by synonyms', () => {
    expect(hrefs('stock')).toContain('/stores/a1/inventory');
    expect(hrefs('vendors')).toContain('/suppliers');
  });
  it('requires every word to match', () => {
    expect(hrefs('inventory airport')).toEqual(['/stores/b2/inventory']);
    expect(hrefs('zzzz')).toEqual([]);
  });
  it('finds a store by name or code and nests its pages under it', () => {
    expect(hrefs('main street')).toContain('/stores/a1');
    expect(hrefs('ms01')).toContain('/stores/a1');
    const r = searchNav(idx(), 'airport', 20);
    expect(r.flat[0].href).toBe('/stores/b2');
    expect(r.groups.map((g) => g.heading)).toContain('Stores › Airport Kiosk');
  });
  it('has no match for a hidden store\'s name', () => {
    expect(hrefs('main street', idx({ canUseStore: (id) => id === 'b2' }))).toEqual([]);
  });
});

describe('hierarchy', () => {
  it('groups hits under their parent section', () => {
    const r = searchNav(idx(), 'settings', 20);
    expect(r.groups.map((g) => g.heading)).toEqual(expect.arrayContaining(['Administration', 'Stores › Main Street Store', 'Stores › Airport Kiosk']));
    expect(r.flat).toEqual(r.groups.flatMap((g) => g.entries)); // keyboard order = display order
  });
  it('caps the number of results', () => {
    expect(searchNav(idx(), 'e', 5).flat.length).toBeLessThanOrEqual(5);
  });
});
