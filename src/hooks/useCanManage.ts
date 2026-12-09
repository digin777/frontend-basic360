'use client';

import { useAuth } from '@/context/AuthContext';

/**
 * Mirrors the API's `requireTenantManager` guard: tenant owner, platform admin, or a
 * tenant-scoped Admin / Manager / PlatformAdmin role. UI-only convenience — the API enforces it.
 */
export function useCanManage(): boolean {
  const { user, roles, isPlatformAdmin } = useAuth();
  if (!user) return false;
  if (user.isTenantOwner || isPlatformAdmin) return true;
  if (!user.tenantId) return false;
  const allowed = ['Admin', 'Manager', 'PlatformAdmin'].map(
    (r) => `arn:basic360:iam::${user.tenantId}:role/${r}`,
  );
  return roles.some((r) => allowed.includes(r));
}
