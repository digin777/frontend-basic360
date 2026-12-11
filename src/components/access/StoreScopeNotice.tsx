'use client';

import { Store } from 'lucide-react';
import { usePermissions } from '@/context/PermissionsContext';

/** For people who work in specific stores: explains why the list is shorter (or empty). Shows nothing for everyone else. */
export function StoreScopeNotice() {
  const { storeAccess, loaded } = usePermissions();
  if (!loaded || storeAccess.scope === 'all') return null;
  const n = storeAccess.storeIds.length;
  return (
    <p role="status" className="flex items-center gap-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 px-4 py-3 text-sm text-neutral-600 dark:text-neutral-300">
      <Store className="h-4 w-4 flex-shrink-0" />
      {n === 0 ? "You aren't assigned to any store yet. Ask an administrator to assign you." : `You can work in the ${n} store${n === 1 ? '' : 's'} you're assigned to.`}
    </p>
  );
}
