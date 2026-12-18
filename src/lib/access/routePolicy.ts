/**
 * Route policy: which permission each admin screen needs. The ONE list the sidebar, the store tabs and the route
 * guard all read, and that the policy tests check against the catalog and the pages on disk.
 *
 * Deliberately free of React / '@/' imports so it can be unit-tested from plain TypeScript.
 * The API is still the real lock; this decides what the screens show.
 */

/** `'authenticated'` = any signed-in person (their own profile, dashboard, personal settings, own shifts). */
export type RequiredAccess = 'authenticated' | { permission: string } | { anyOf: string[] };

export interface RoutePolicy {
  /** Path as the browser sees it (no `/t` prefix). `:name` matches one segment. */
  pattern: string;
  access: RequiredAccess;
  /**
   * The product module this screen belongs to (see api/src/modules/registry.ts). A company without the module does not
   * see the screen. Omitted = core, always available.
   */
  module?: string;
  /** Why, for the people reading this file. */
  note?: string;
}

const need = (permission: string): RequiredAccess => ({ permission });

export const ROUTE_POLICIES: readonly RoutePolicy[] = [
  { pattern: '/dashboard', access: 'authenticated', note: 'Each card only loads what the person may view' },
  { pattern: '/profile', access: 'authenticated' },
  { pattern: '/settings', access: 'authenticated', note: 'Personal appearance; the company currency card checks settings.manage itself' },

  { pattern: '/customers', access: need('customers.view'), module: 'customers' },
  { pattern: '/products', access: need('products.view') },
  { pattern: '/products/:productId', access: need('products.view') },
  { pattern: '/categories', access: need('categories.view') },
  { pattern: '/suppliers', access: need('suppliers.view'), module: 'suppliers' },
  { pattern: '/promotions', access: need('promotions.view'), module: 'promotions' },
  { pattern: '/price-books', access: need('pricing.view'), module: 'pricing', note: 'Changing books and prices needs pricing.manage (checked on the page)' },
  { pattern: '/tax-rates', access: need('taxRates.view') },

  { pattern: '/stores', access: need('stores.view') },
  { pattern: '/stores/:id', access: need('stores.view') },
  { pattern: '/stores/:id/inventory', access: need('inventory.view') },
  { pattern: '/stores/:id/inventory/:productId', access: need('inventory.view') },
  { pattern: '/stores/:id/staff', access: need('users.view'), note: 'Read-only list of the people who work at the store; team changes stay on the Users page' },
  { pattern: '/stores/:id/prices', access: need('prices.view'), module: 'storePrices' },
  { pattern: '/stores/:id/customers', access: need('customers.view'), module: 'customers' },
  { pattern: '/stores/:id/settings', access: need('stores.view'), note: 'Saving needs stores.update (checked on the page)' },
  { pattern: '/stores/:id/shifts', access: 'authenticated', module: 'shifts', note: 'Worked shifts, roster and attendance: cashiers see their own shifts; managers (shifts.review) see everyone' },
  { pattern: '/stores/:id/cash-drawer', access: 'authenticated', module: 'shifts', note: 'Cash drawers and the day cash-up: cashiers see their own drawers; managers (shifts.review) see everyone' },
  { pattern: '/stores/:id/sales', access: need('stores.view'), note: 'Placeholder until Sales gets its own permission' },
  { pattern: '/stores/:id/purchases', access: need('purchasing.view'), module: 'purchasing', note: 'Purchase orders: create and approve need purchasing.create / purchasing.approve, receiving a delivery needs purchasing.receive (checked on the page)' },
  { pattern: '/stores/:id/price-overrides', access: need('pricing.view'), module: 'pricing', note: 'History of price changes; approving needs pricing.approve (checked on the page)' },
  { pattern: '/stores/:id/stock', access: need('stock.view'), module: 'stockControl', note: 'Stock adjustments, counts and transfers; each action needs its own stock.* permission (checked on the page)' },
  { pattern: '/stores/:id/reports', access: need('reports.view'), module: 'reports', note: 'Sales dashboard and the sales, product and cashier reports. Profit and margins need reports.profit on top' },

  { pattern: '/users', access: need('users.view') },
  { pattern: '/roles', access: need('roles.view') },
];

/** Everything the manifest mentions: used by the tests to cross-check the catalog. */
export function permissionsMentioned(): string[] {
  const out = new Set<string>();
  for (const p of ROUTE_POLICIES) {
    if (p.access === 'authenticated') continue;
    if ('permission' in p.access) out.add(p.access.permission);
    else p.access.anyOf.forEach((k) => out.add(k));
  }
  return [...out];
}

/** Path -> canonical form: no query/hash, no `/t` tenant prefix, no trailing slash, lower case. */
export function normalizePath(path: string): string {
  let p = path.split('#')[0].split('?')[0].toLowerCase();
  if (p === '/t' || p.startsWith('/t/')) p = p.slice(2) || '/';
  p = p.replace(/\/{2,}/g, '/');
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
  return p || '/';
}

const segments = (p: string) => p.split('/').filter(Boolean);

/** The policy for `path`, or undefined when the screen has none (callers must DENY). Exact segment match; static beats `:param`. */
export function policyFor(path: string): RoutePolicy | undefined {
  const parts = segments(normalizePath(path));
  let best: { policy: RoutePolicy; statics: number } | undefined;
  for (const policy of ROUTE_POLICIES) {
    const pat = segments(policy.pattern);
    if (pat.length !== parts.length) continue;
    let statics = 0;
    let ok = true;
    for (let i = 0; i < pat.length; i++) {
      if (pat[i].startsWith(':')) {
        if (!parts[i]) { ok = false; break; }
      } else if (pat[i] === parts[i]) statics++;
      else { ok = false; break; }
    }
    if (ok && (!best || statics > best.statics)) best = { policy, statics };
  }
  return best?.policy;
}

/**
 * Is the screen's product module missing for this company? `modules` is the list the API reports; `null`/`undefined`
 * means "the API did not say" (an older server), which must never hide anything.
 */
export function isModuleBlocked(path: string, modules?: ReadonlySet<string> | null): boolean {
  const m = policyFor(path)?.module;
  return !!m && !!modules && !modules.has(m);
}

/** Can someone holding `can` open `path`? Unknown screens are denied; so are screens of a module the company lacks. */
export function canAccessPath(path: string, can: (permission: string) => boolean, modules?: ReadonlySet<string> | null): boolean {
  const policy = policyFor(path);
  if (!policy) return false;
  if (isModuleBlocked(path, modules)) return false;
  const a = policy.access;
  if (a === 'authenticated') return true;
  return 'permission' in a ? can(a.permission) : a.anyOf.some(can);
}

/** First top-level screen the person may open: where "no access" screens send them. */
export function firstAllowedPath(can: (permission: string) => boolean): string {
  for (const p of ['/dashboard', '/stores', '/customers', '/products', '/profile']) if (canAccessPath(p, can)) return p;
  return '/profile';
}
