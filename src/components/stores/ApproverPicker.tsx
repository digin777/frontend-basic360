'use client';

import { useEffect, useMemo, useState } from 'react';
import { shiftScheduleApi, type ApproverCandidate } from '@/lib/api/shiftSchedule';

const radioRow = 'flex items-start gap-3 rounded-xl border border-neutral-200 dark:border-neutral-700 p-3';

/**
 * Who decides when someone asks to clock in outside their shift.
 * "Any manager" saves an empty list (anyone with the Approve clock-ins permission). "Only chosen people" narrows that to the people
 * ticked here. Only people who really can approve are offered, so a choice here can never hand out the permission.
 */
export function ApproverPicker({
  storeId, value, onChange, readOnly, onIncomplete,
}: {
  storeId: string;
  value: string[];
  onChange: (ids: string[]) => void;
  readOnly?: boolean;
  /** True while "Only chosen people" is selected but nobody is ticked, so the parent can hold back the save. */
  onIncomplete?: (incomplete: boolean) => void;
}) {
  const [people, setPeople] = useState<ApproverCandidate[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [named, setNamed] = useState(value.length > 0);

  useEffect(() => {
    if (readOnly) return;
    let live = true;
    shiftScheduleApi.approvers(storeId)
      .then((res) => { if (live) setPeople(res.data?.people ?? []); })
      .catch(() => { if (live) setLoadFailed(true); });
    return () => { live = false; };
  }, [storeId, readOnly]);

  const incomplete = named && value.length === 0;
  useEffect(() => { onIncomplete?.(incomplete); }, [incomplete, onIncomplete]);

  const eligible = useMemo(() => new Set((people ?? []).map((p) => p.id)), [people]);
  const gone = people ? value.filter((id) => !eligible.has(id)) : [];

  if (readOnly) {
    return (
      <p className="text-sm text-neutral-600 dark:text-neutral-300">
        <span className="font-medium text-neutral-900 dark:text-white">Who can approve: </span>
        {value.length ? `${value.length} chosen ${value.length === 1 ? 'person' : 'people'} (and store owners)` : 'any manager'}
      </p>
    );
  }

  const toggle = (id: string, on: boolean) => onChange(on ? [...new Set([...value, id])] : value.filter((x) => x !== id));

  return (
    <fieldset className="space-y-2" data-testid="approver-picker">
      <legend className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Who can approve</legend>
      <label className={`${radioRow} cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-800/50`}>
        <input type="radio" name="approvers" className="mt-1 h-4 w-4 accent-primary-600" checked={!named}
          onChange={() => { setNamed(false); onChange([]); }} />
        <span>
          <span className="block text-sm font-medium text-neutral-900 dark:text-white">Any manager</span>
          <span className="block text-xs text-neutral-500">Anyone with the Approve clock-ins permission. That is the Manager role unless you changed it.</span>
        </span>
      </label>
      <label className={`${radioRow} cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-800/50`}>
        <input type="radio" name="approvers" className="mt-1 h-4 w-4 accent-primary-600" checked={named} onChange={() => setNamed(true)} />
        <span>
          <span className="block text-sm font-medium text-neutral-900 dark:text-white">Only chosen people</span>
          <span className="block text-xs text-neutral-500">Store owners can always approve. If none of the chosen people can approve, any manager can, so nobody is left waiting.</span>
        </span>
      </label>

      {named && (
        <div className="ml-7">
          {loadFailed ? (
            <p className="text-xs text-error-600">Could not load the list of people. Try reloading the page.</p>
          ) : people === null ? (
            <p className="text-xs text-neutral-500">Loading people…</p>
          ) : people.length === 0 ? (
            <p className="text-xs text-neutral-500">Nobody at this store can approve yet. Give a role the Approve clock-ins permission on the Roles page first.</p>
          ) : (
            <ul className="max-h-56 overflow-auto rounded-xl border border-neutral-200 dark:border-neutral-700 divide-y divide-neutral-200 dark:divide-neutral-700" aria-label="Approvers">
              {people.map((p) => (
                <li key={p.id}>
                  <label className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
                    <input type="checkbox" className="h-4 w-4 rounded accent-primary-600" checked={value.includes(p.id)} onChange={(e) => toggle(p.id, e.target.checked)} />
                    <span className="min-w-0 text-sm text-neutral-900 dark:text-white">
                      {p.name}
                      {p.isOwner && <span className="ml-2 text-xs text-neutral-500">Owner</span>}
                      <span className="block truncate text-xs font-normal text-neutral-500">{p.email}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          {incomplete && !loadFailed && <p className="mt-2 text-xs text-warning-600" role="status">Pick at least one person, or choose Any manager.</p>}
          {gone.length > 0 && (
            <p className="mt-2 text-xs text-warning-600" role="status">
              {gone.length} chosen {gone.length === 1 ? 'person can' : 'people can'} no longer approve (not active, not at this store, or without the permission).{' '}
              <button type="button" className="underline" onClick={() => onChange(value.filter((id) => eligible.has(id)))}>Remove them</button>
            </p>
          )}
        </div>
      )}
    </fieldset>
  );
}
