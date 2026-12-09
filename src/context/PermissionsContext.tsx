'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';
import { accessApi } from '@/lib/api/access';

interface PermissionsValue {
  /** True once the server's answer has arrived. Before that (or if it fails) the legacy role check is used. */
  loaded: boolean;
  can: (permission: string) => boolean;
  /** Re-reads the caller's permissions, e.g. after editing a role that they hold. */
  refresh: () => Promise<void>;
}

/**
 * `resource.manage` is the "full access" umbrella. For showing or hiding buttons it is also true when the user holds
 * any single action of that resource (create / update / delete ...), so a role with only "create" still sees the Add button.
 * The API checks the exact action; this is only about what the page shows.
 */
function hasPermission(all: boolean, keys: Set<string>, permission: string): boolean {
  if (all || keys.has(permission)) return true;
  if (!permission.endsWith('.manage')) return false;
  const prefix = permission.slice(0, -'manage'.length);
  for (const k of keys) if (k.startsWith(prefix)) return true;
  return false;
}

const Ctx = createContext<PermissionsValue | null>(null);

export function PermissionsProvider({ children }: { children: ReactNode }) {
  const { user, roles, isPlatformAdmin, isAuthenticated } = useAuth();
  const [state, setState] = useState<{ loaded: boolean; all: boolean; keys: Set<string> }>({ loaded: false, all: false, keys: new Set() });

  const refresh = useCallback(async () => {
    try {
      const res = await accessApi.me();
      const d = res.data;
      if (d) setState({ loaded: true, all: d.all, keys: new Set(d.permissions) });
    } catch {
      setState((s) => ({ ...s, loaded: false })); // fall back to the legacy check; the API still enforces everything
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) void refresh();
    else setState({ loaded: false, all: false, keys: new Set() });
  }, [isAuthenticated, user?.id, refresh]);

  // Same rule the API used before permissions existed: owner, platform admin, tenant Admin / Manager / PlatformAdmin.
  const legacy = useMemo(() => {
    if (!user) return { manager: false, admin: false };
    if (user.isTenantOwner || isPlatformAdmin) return { manager: true, admin: true };
    if (!user.tenantId) return { manager: false, admin: false };
    const has = (names: string[]) => roles.some((r) => names.some((n) => r === `arn:basic360:iam::${user.tenantId}:role/${n}`));
    return { manager: has(['Admin', 'Manager', 'PlatformAdmin']), admin: has(['Admin', 'PlatformAdmin']) };
  }, [user, roles, isPlatformAdmin]);

  const value = useMemo<PermissionsValue>(
    () => ({
      loaded: state.loaded,
      can: (permission) => (state.loaded ? hasPermission(state.all, state.keys, permission) : (permission.startsWith('users.') || permission.startsWith('roles.') ? legacy.admin : legacy.manager)),
      refresh,
    }),
    [state, legacy, refresh],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePermissions(): PermissionsValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('usePermissions must be used inside PermissionsProvider');
  return v;
}

/** `useCan('users.manage')` -> boolean. UI convenience only; the API enforces every permission. */
export const useCan = (permission: string): boolean => usePermissions().can(permission);
