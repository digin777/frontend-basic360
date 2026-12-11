'use client';

import { AlertTriangle } from 'lucide-react';
import type { StoreAccess } from '@/lib/api/access';
import { usePermissions } from '@/context/PermissionsContext';

export interface StoreOption {
  id: string;
  name: string;
  storeCode?: string | null;
}

/**
 * Chooses where a person may work: every store, or specific ones. People who themselves work in specific stores can only
 * hand out those stores (the list they receive is already limited to them), and cannot choose "every store".
 */
export function StoreAccessPicker({
  value, onChange, stores, error, allowEmpty = false,
}: {
  value: StoreAccess;
  onChange: (v: StoreAccess) => void;
  stores: StoreOption[];
  error?: string;
  /** Editing may end with no stores (removes all access); creating should name at least one. */
  allowEmpty?: boolean;
}) {
  const { storeAccess: mine } = usePermissions();
  const mayChooseAll = mine.scope === 'all';
  const scope = mayChooseAll ? value.scope : 'assigned';
  const toggle = (id: string, on: boolean) =>
    onChange({ scope: 'assigned', storeIds: on ? [...new Set([...value.storeIds, id])] : value.storeIds.filter((s) => s !== id) });
  // Stores the person has that this list does not show (assigned by someone with wider reach): kept as they are.
  const hidden = value.storeIds.filter((id) => !stores.some((s) => s.id === id)).length;

  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Store access</legend>
      <label className={`flex items-start gap-3 rounded-xl border p-3 ${mayChooseAll ? 'cursor-pointer' : 'opacity-60'} ${scope === 'all' ? 'border-primary-500 bg-primary-50/50 dark:bg-primary-500/10' : 'border-neutral-200 dark:border-neutral-700'}`}>
        <input type="radio" name="store-scope" className="mt-1 h-4 w-4 text-primary-600 focus:ring-primary-500" checked={scope === 'all'} disabled={!mayChooseAll}
          onChange={() => onChange({ scope: 'all', storeIds: [] })} />
        <span className="text-sm">
          <span className="block font-medium text-neutral-900 dark:text-white">All stores</span>
          <span className="block text-neutral-500">{mayChooseAll ? 'Every current and future store of the company.' : 'Only people with access to every store can grant this.'}</span>
        </span>
      </label>
      <label className={`flex items-start gap-3 rounded-xl border p-3 cursor-pointer ${scope === 'assigned' ? 'border-primary-500 bg-primary-50/50 dark:bg-primary-500/10' : 'border-neutral-200 dark:border-neutral-700'}`}>
        <input type="radio" name="store-scope" className="mt-1 h-4 w-4 text-primary-600 focus:ring-primary-500" checked={scope === 'assigned'}
          onChange={() => onChange({ scope: 'assigned', storeIds: value.scope === 'assigned' ? value.storeIds : [] })} />
        <span className="text-sm">
          <span className="block font-medium text-neutral-900 dark:text-white">Specific stores</span>
          <span className="block text-neutral-500">They only see and work in the stores you tick.</span>
        </span>
      </label>

      {scope === 'assigned' && (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-700 p-3 space-y-2 max-h-52 overflow-y-auto" role="group" aria-label="Stores">
          {stores.length === 0 ? (
            <p className="text-sm text-neutral-500">No stores to choose from.</p>
          ) : stores.map((s) => (
            <label key={s.id} className="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" className="h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500" checked={value.storeIds.includes(s.id)} onChange={(e) => toggle(s.id, e.target.checked)} />
              <span className="text-sm text-neutral-900 dark:text-white">{s.name}{s.storeCode ? <span className="ml-2 text-xs text-neutral-400">{s.storeCode}</span> : null}</span>
            </label>
          ))}
        </div>
      )}
      {scope === 'assigned' && hidden > 0 && (
        <p className="text-xs text-neutral-500">They also work in {hidden} other store{hidden === 1 ? '' : 's'} you cannot see; those stay as they are.</p>
      )}
      {scope === 'assigned' && value.storeIds.length === 0 && (
        <p role="status" className="flex items-start gap-2 text-xs text-warning-700 dark:text-warning-400">
          <AlertTriangle className="h-4 w-4 flex-shrink-0" />
          {allowEmpty ? 'With no stores ticked they cannot work in any store until you assign one.' : 'Tick at least one store, or choose All stores.'}
        </p>
      )}
      {error && <p role="alert" className="text-xs text-error-600">{error}</p>}
    </fieldset>
  );
}

/** "All stores", "Downtown, MainStreet" or "3 stores" for a table cell. */
export function describeStoreAccess(access: StoreAccess | undefined, isOwner: boolean, names: Map<string, string>): { text: string; tone: 'all' | 'some' | 'none' } {
  if (isOwner || !access || access.scope === 'all') return { text: 'All stores', tone: 'all' };
  if (access.storeIds.length === 0) return { text: 'No stores', tone: 'none' };
  const known = access.storeIds.map((id) => names.get(id)).filter((n): n is string => !!n);
  if (known.length === access.storeIds.length && known.length <= 2) return { text: known.join(', '), tone: 'some' };
  return { text: `${access.storeIds.length} stores`, tone: 'some' };
}
