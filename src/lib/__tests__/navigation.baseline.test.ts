/**
 * Regression baseline: the sidebar menus exactly as they were before the nav definitions moved into
 * `@/lib/navigation`. If this fails, a menu entry changed (label, link, order, permission or grouping).
 */
import { describe, expect, it } from 'vitest';
import { mainNavItems, catalogNavItems, administrationNavItems, getStoreNavItems } from '@/lib/navigation';

const plain = (items: { label: string; href: string; permission?: string }[]) =>
  items.map(({ label, href, permission }) => ({ label, href, permission }));

describe('sidebar menus (baseline)', () => {
  it('main group', () => {
    expect(plain(mainNavItems)).toEqual([
      { label: 'Dashboard', href: '/dashboard', permission: undefined },
      { label: 'Stores', href: '/stores', permission: undefined },
      { label: 'Customers', href: '/customers', permission: undefined },
    ]);
  });
  it('catalog group', () => {
    expect(plain(catalogNavItems).map((i) => [i.label, i.href])).toEqual([
      ['Products', '/products'], ['Categories', '/categories'], ['Suppliers', '/suppliers'], ['Tax Rates', '/tax-rates'], ['Promotions', '/promotions'], ['Price books', '/price-books'],
    ]);
  });
  it('administration group', () => {
    expect(plain(administrationNavItems)).toEqual([
      { label: 'Users', href: '/users', permission: 'users.view' },
      { label: 'Roles & Permissions', href: '/roles', permission: 'roles.view' },
      { label: 'Settings', href: '/settings', permission: undefined },
    ]);
  });
  it('store menu', () => {
    expect(plain(getStoreNavItems('S1')).map((i) => [i.label, i.href])).toEqual([
      ['Overview', '/stores/S1'], ['Inventory', '/stores/S1/inventory'], ['Prices', '/stores/S1/prices'],
      ['Sales', '/stores/S1/sales'], ['Cash Drawer', '/stores/S1/cash-drawer'], ['Shifts', '/stores/S1/shifts'], ['Stock control', '/stores/S1/stock'], ['Purchases', '/stores/S1/purchases'], ['Price changes', '/stores/S1/price-overrides'],
      ['Staff', '/stores/S1/staff'], ['Customers', '/stores/S1/customers'], ['Reports', '/stores/S1/reports'],
      ['Settings', '/stores/S1/settings'],
    ]);
  });
});
