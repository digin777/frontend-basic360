'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';
import { accessApi, type StoreAccess } from '@/lib/api/access';
import { canAccessPath, isModuleBlocked } from '@/lib/access/routePolicy';
import { hasPermission } from '@/lib/access/hasPermission';

/** Re-read permissions this often while a screen is open, so a role change reaches the person within a minute. */
const REFRESH_MS = 60_000;
const ALL_STORE_ACCESS: StoreAccess = { scope: 'all', storeIds: [] };

interface PermissionsValue {
  /** True once the server's answer has arrived. Before that (or if it fails) the legacy role check is used. */
  loaded: boolean;
  /** `loading`: first answer pending. `ready`: answered. `error`: the last read failed and we have no answer yet. */
  status: 'loading' | 'ready' | 'error';
  can: (permission: string) => boolean;
  /** May the person open this screen (path as the browser shows it)? Unknown screens are denied. */
  canAccess: (path: string) => boolean;
  /** Does the company have this product module? True until the server says otherwise (an older API never hides anything). */
  moduleEnabled: (module: string) => boolean;
  /** The screen belongs to a module the company does not have (so "not in your plan", not "no permission"). */
  moduleBlocked: (path: string) => boolean;
  /** Re-reads the caller's permissions, e.g. after editing a role that they hold. */
  /** Which stores the person may work in ('all' until the server says otherwise). */
  storeAccess: StoreAccess;
  /** May the person work in this store? (the API enforces it; this is for what the screens show) */
  canUseStore: (storeId: string) => boolean;
  refresh: () => Promise<void>;
}

const Ctx = createContext<PermissionsValue | null>(null);

export function PermissionsProvider({ children }: { children: ReactNode }) {
  const { user, roles, isPlatformAdmin, isAuthenticated } = useAuth();
  const [state, setState] = useState<{ loaded: boolean; failed: boolean; all: boolean; keys: Set<string>; modules: Set<string> | null; stores: StoreAccess }>({ loaded: false, failed: false, all: false, keys: new Set(), modules: null, stores: ALL_STORE_ACCESS });

  const refresh = useCallback(async () => {
    try {
      const res = await accessApi.me();
      const d = res.data;
      if (d) setState({ loaded: true, failed: false, all: d.all, keys: new Set(d.permissions), modules: Array.isArray(d.modules) ? new Set(d.modules) : null, stores: d.storeAccess ?? ALL_STORE_ACCESS });
    } catch {
      // Keep the last good answer if we have one. Buttons fall back to the legacy check; screens show a retry.
      setState((s) => ({ ...s, failed: true }));
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) void refresh();
    else setState({ loaded: false, failed: false, all: false, keys: new Set(), modules: null, stores: ALL_STORE_ACCESS });
  }, [isAuthenticated, user?.id, refresh]);

  // Keep permissions fresh: on tab focus, on a timer, and whenever any API call is refused (403).
  useEffect(() => {
    if (!isAuthenticated) return;
    let last = 0;
    const refreshSoon = () => {
      const now = Date.now();
      if (now - last < 2_000) return; // a burst of 403s or focus events triggers one read
      last = now;
      void refresh();
    };
    const onVisible = () => { if (document.visibilityState === 'visible') refreshSoon(); };
    const timer = window.setInterval(refreshSoon, REFRESH_MS);
    window.addEventListener('focus', refreshSoon);
    window.addEventListener('permissions:stale', refreshSoon);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refreshSoon);
      window.removeEventListener('permissions:stale', refreshSoon);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [isAuthenticated, refresh]);

  // Same rule the API used before permissions existed: owner, platform admin, tenant Admin / Manager / PlatformAdmin.
  const legacy = useMemo(() => {
    if (!user) return { manager: false, admin: false };
    if (user.isTenantOwner || isPlatformAdmin) return { manager: true, admin: true };
    if (!user.tenantId) return { manager: false, admin: false };
    const has = (names: string[]) => roles.some((r) => names.some((n) => r === `arn:basic360:iam::${user.tenantId}:role/${n}`));
    return { manager: has(['Admin', 'Manager', 'PlatformAdmin']), admin: has(['Admin', 'PlatformAdmin']) };
  }, [user, roles, isPlatformAdmin]);

  const value = useMemo<PermissionsValue>(() => {
    const can = (permission: string) =>
      state.loaded ? hasPermission(state.all, state.keys, permission) : (permission.startsWith('users.') || permission.startsWith('roles.') ? legacy.admin : legacy.manager);
    return {
      loaded: state.loaded,
      status: state.loaded ? 'ready' : state.failed ? 'error' : 'loading',
      can,
      // Screens never use the legacy guess: until the server has answered they wait (see RouteGuard).
      canAccess: (path) => state.loaded && canAccessPath(path, (k) => hasPermission(state.all, state.keys, k), state.modules),
      moduleEnabled: (module) => !state.modules || state.modules.has(module),
      moduleBlocked: (path) => state.loaded && isModuleBlocked(path, state.modules),
      storeAccess: state.stores,
      canUseStore: (storeId) => state.stores.scope === 'all' || state.stores.storeIds.includes(storeId),
      refresh,
    };
  }, [state, legacy, refresh]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePermissions(): PermissionsValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('usePermissions must be used inside PermissionsProvider');
  return v;
}

/** `useCan('users.manage')` -> boolean. UI convenience only; the API enforces every permission. */
export const useCan = (permission: string): boolean => usePermissions().can(permission);
