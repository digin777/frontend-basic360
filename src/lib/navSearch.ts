/**
 * Global search over the app's menus: builds a flat index from the shared menu definitions (`./navigation`) plus the
 * company's stores, then matches a typed query and groups the hits by their parent section.
 *
 * Pure functions (no React, no network): the caller supplies `canAccess` so a person is only ever offered a screen
 * they may open (the same check the sidebar and the route guard use).
 */
import type { NavItem } from '@/types';
import { mainNavItems, catalogNavItems, administrationNavItems, getStoreNavItems } from './navigation';

export interface SearchEntry {
  /** Stable key (the link). */
  id: string;
  label: string;
  href: string;
  /** Breadcrumb above this entry, e.g. ['Catalog'] or ['Stores', 'Main Store']. */
  parents: string[];
  keywords: string[];
  icon?: NavItem['icon'];
  /** Position in the menu order; ties in score keep this order. */
  order: number;
}

export interface SearchGroup {
  heading: string;
  entries: SearchEntry[];
}

export interface SearchResult {
  groups: SearchGroup[];
  /** The entries in display order: what the keyboard moves through. */
  flat: SearchEntry[];
}

export interface StoreRef {
  id: string;
  name: string;
  storeCode?: string | null;
}

/** Words people may type that are not in the label. Keyed by label; store pages use their own labels too. */
const KEYWORDS: Record<string, string[]> = {
  Dashboard: ['home', 'overview', 'summary'],
  Stores: ['shops', 'branches', 'outlets', 'locations'],
  Customers: ['clients', 'loyalty', 'buyers'],
  Products: ['items', 'sku', 'barcode', 'catalogue', 'catalog', 'goods'],
  Categories: ['groups', 'departments'],
  Suppliers: ['vendors'],
  'Tax Rates': ['gst', 'vat', 'tax', 'taxes'],
  Users: ['team', 'people', 'employees', 'accounts', 'staff'],
  'Roles & Permissions': ['access', 'permissions', 'roles', 'security'],
  Settings: ['preferences', 'appearance', 'theme', 'currency', 'configuration'],
  Overview: ['summary', 'home'],
  Inventory: ['stock', 'quantity', 'stocktake'],
  Prices: ['pricing', 'price list', 'rates'],
  Sales: ['orders', 'receipts', 'invoices', 'transactions'],
  'Cash Drawer': ['cash', 'drawer', 'till', 'cash up', 'register', 'float', 'safe', 'bank'],
  Shifts: ['shift', 'clock', 'roster', 'schedule', 'attendance', 'weekly', 'pattern', 'timesheet'],
  'Stock control': ['stock', 'adjustment', 'stock take', 'count', 'transfer', 'shrinkage', 'write off'],
  Purchases: ['purchase orders', 'po', 'buying', 'procurement'],
  Staff: ['employees', 'cashiers', 'team'],
  Reports: ['analytics', 'statistics', 'insights'],
};

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

export interface IndexInput {
  canAccess: (path: string) => boolean;
  stores?: StoreRef[];
  /** When given, stores the person may not work in are left out. */
  canUseStore?: (storeId: string) => boolean;
}

export function buildSearchIndex({ canAccess, stores = [], canUseStore }: IndexInput): SearchEntry[] {
  const out: SearchEntry[] = [];
  let order = 0;
  const add = (item: NavItem, parents: string[], extraKeywords: string[] = []) => {
    if (!canAccess(item.href)) return;
    out.push({
      id: item.href, label: item.label, href: item.href, parents, icon: item.icon,
      keywords: [...(KEYWORDS[item.label] ?? []), ...extraKeywords], order: order++,
    });
  };

  mainNavItems.forEach((i) => add(i, []));
  catalogNavItems.forEach((i) => add(i, ['Catalog']));
  administrationNavItems.forEach((i) => add(i, ['Administration']));

  for (const s of stores) {
    if (canUseStore && !canUseStore(s.id)) continue;
    const nav = getStoreNavItems(s.id);
    // The store's own page ("Overview") is searchable by the store's name and code.
    const [overview, ...rest] = nav;
    if (canAccess(overview.href)) {
      out.push({
        id: overview.href, label: s.name, href: overview.href, parents: ['Stores'], icon: overview.icon,
        keywords: [...(s.storeCode ? [s.storeCode] : []), 'store', 'overview'], order: order++,
      });
    }
    rest.forEach((i) => add(i, ['Stores', s.name]));
  }
  return out;
}

/** Score of one entry for the query tokens; 0 = no match (every token must match somewhere). */
function score(e: SearchEntry, tokens: string[]): number {
  const label = norm(e.label);
  const labelWords = label.split(/[\s&/-]+/).filter(Boolean);
  const parents = e.parents.map(norm);
  const keywords = e.keywords.map(norm);
  let total = 0;
  for (const t of tokens) {
    let s = 0;
    if (label === t) s = 5;
    else if (label.startsWith(t)) s = 4;
    else if (labelWords.some((w) => w.startsWith(t))) s = 3;
    else if (label.includes(t)) s = 2;
    else if (keywords.some((k) => k === t || k.startsWith(t))) s = 1.6;
    else if (parents.some((p) => p.includes(t))) s = 1; // a store's pages match by the store's name
    else if (keywords.some((k) => k.includes(t))) s = 0.8;
    if (s === 0) return 0;
    total += s;
  }
  return total;
}

const headingOf = (e: SearchEntry) => (e.parents.length ? e.parents.join(' › ') : 'Main');

export function searchNav(index: SearchEntry[], query: string, limit = 10): SearchResult {
  const tokens = norm(query).split(' ').filter(Boolean);
  if (!tokens.length) return { groups: [], flat: [] };

  const hits = index
    .map((e) => ({ e, s: score(e, tokens) }))
    .filter((h) => h.s > 0)
    .sort((a, b) => b.s - a.s || a.e.order - b.e.order)
    .slice(0, limit);

  // Group by parent section; sections ordered by their best hit, entries inside a section in menu order.
  const groups = new Map<string, { best: number; entries: SearchEntry[] }>();
  for (const { e, s } of hits) {
    const k = headingOf(e);
    const g = groups.get(k) ?? { best: 0, entries: [] };
    g.best = Math.max(g.best, s);
    g.entries.push(e);
    groups.set(k, g);
  }
  const ordered: SearchGroup[] = [...groups.entries()]
    .sort((a, b) => b[1].best - a[1].best || a[1].entries[0].order - b[1].entries[0].order)
    .map(([heading, g]) => ({ heading, entries: g.entries.sort((x, y) => x.order - y.order) }));
  return { groups: ordered, flat: ordered.flatMap((g) => g.entries) };
}
