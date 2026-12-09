'use client';

import type { ReactNode } from 'react';
import { usePermissions } from '@/context/PermissionsContext';

/**
 * Shows `children` only when the person holds `permission` (a string, or any of several). UI convenience: the API
 * enforces every permission. While permissions are unknown it falls back to the old Admin/Manager check (see context).
 *
 *   <Can permission="products.create"><Button>Add product</Button></Can>
 */
export function Can({ permission, children, fallback = null }: { permission: string | string[]; children: ReactNode; fallback?: ReactNode }) {
  const { can } = usePermissions();
  const allowed = Array.isArray(permission) ? permission.some(can) : can(permission);
  return <>{allowed ? children : fallback}</>;
}
