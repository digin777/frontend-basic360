'use client';

import { usePermissions } from '@/context/PermissionsContext';

/**
 * Whether the current user may change data guarded by `permission` (for example 'products.manage').
 * Until the server has answered, falls back to the old Admin / Manager role check. UI-only convenience — the API enforces it.
 */
export function useCanManage(permission: string): boolean {
  return usePermissions().can(permission);
}
