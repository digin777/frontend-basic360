'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Command, CornerDownLeft, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePermissions } from '@/context/PermissionsContext';
import { storeApi } from '@/lib/api/stores';
import { buildSearchIndex, searchNav, type SearchEntry, type StoreRef } from '@/lib/navSearch';

const STORES_TTL_MS = 60_000;

/**
 * The navbar's global search: type to find a menu, section or store page (grouped by parent section) and open it.
 * Ctrl+K / Cmd+K focuses it from anywhere. Only screens the person may open are offered (same check as the sidebar).
 */
export function GlobalSearch() {
  const router = useRouter();
  const { canAccess, canUseStore } = usePermissions();
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [stores, setStores] = useState<StoreRef[]>([]);
  const [isMac, setIsMac] = useState(false);
  const storesAt = useRef(0);

  // Store names are needed to search each store's pages; load them when the search is first used (and refresh when stale).
  const loadStores = useCallback(() => {
    if (Date.now() - storesAt.current < STORES_TTL_MS || !canAccess('/stores')) return;
    storesAt.current = Date.now();
    storeApi
      .getAll({ limit: 100 })
      .then((r) => setStores((r.data?.data ?? []).map((s) => ({ id: s.id, name: s.displayName || s.name, storeCode: s.storeCode }))))
      .catch(() => { storesAt.current = 0; }); // keep what we had; try again next time
  }, [canAccess]);

  const index = useMemo(() => buildSearchIndex({ canAccess, canUseStore, stores }), [canAccess, canUseStore, stores]);
  const result = useMemo(() => searchNav(index, query), [index, query]);
  const showList = open && query.trim().length > 0;

  useEffect(() => { setActive(0); }, [query]);

  // Ctrl+K (Cmd+K on macOS) focuses the search from anywhere on the page.
  useEffect(() => {
    setIsMac(/Mac|iPhone|iPad/i.test(navigator.platform));
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
        const input = inputRef.current;
        if (!input || input.offsetParent === null) return; // hidden (small screens): leave the key to the browser
        e.preventDefault(); // stop the browser's own Ctrl+K
        input.focus();
        input.select();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Click outside closes the list.
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const go = (entry: SearchEntry) => {
    setOpen(false);
    setQuery('');
    inputRef.current?.blur();
    router.push(entry.href);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const n = result.flat.length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!n) return;
      e.preventDefault();
      setOpen(true);
      setActive((a) => (e.key === 'ArrowDown' ? (a + 1) % n : (a - 1 + n) % n));
    } else if (e.key === 'Enter') {
      const entry = result.flat[active];
      if (showList && entry) { e.preventDefault(); go(entry); }
    } else if (e.key === 'Escape') {
      if (open || query) { e.preventDefault(); setOpen(false); setQuery(''); }
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  const activeId = showList && result.flat[active] ? `${listId}-opt-${active}` : undefined;
  let flatIndex = -1;

  return (
    <div ref={rootRef} className="relative w-full">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" aria-hidden="true" />
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-label="Search pages"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeId}
        aria-keyshortcuts="Control+K Meta+K"
        autoComplete="off"
        spellCheck={false}
        placeholder="Search..."
        value={query}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        onFocus={() => { loadStores(); if (query) setOpen(true); }}
        onKeyDown={onKeyDown}
        className={cn(
          'w-full pl-10 pr-12 py-2 rounded-xl',
          'bg-neutral-100 dark:bg-neutral-800',
          'border border-transparent',
          'text-sm text-neutral-900 dark:text-white',
          'placeholder:text-neutral-400',
          'focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500',
          'transition-all'
        )}
      />
      <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 text-neutral-400" aria-hidden="true">
        {isMac ? <Command className="h-3 w-3" /> : <span className="text-xs">Ctrl</span>}
        <span className="text-xs">K</span>
      </div>

      {showList && (
        <div
          id={listId}
          role="listbox"
          aria-label="Search results"
          className={cn(
            'absolute left-0 right-0 top-full mt-2 z-50 max-h-96 overflow-y-auto rounded-xl py-1',
            'bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-lg'
          )}
        >
          {result.groups.length === 0 ? (
            <p className="px-4 py-3 text-sm text-neutral-500 dark:text-neutral-400">No matches for “{query.trim()}”</p>
          ) : (
            result.groups.map((g) => (
              <div key={g.heading} role="group" aria-label={g.heading}>
                <div className="px-4 pt-2 pb-1 text-xs font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">{g.heading}</div>
                {g.entries.map((e) => {
                  flatIndex += 1;
                  const i = flatIndex;
                  const Icon = e.icon;
                  const isActive = i === active;
                  return (
                    <div
                      key={e.id}
                      id={`${listId}-opt-${i}`}
                      role="option"
                      aria-selected={isActive}
                      onMouseDown={(ev) => ev.preventDefault() /* keep focus in the input */}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => go(e)}
                      className={cn(
                        'mx-1 flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm',
                        isActive
                          ? 'bg-primary-500/10 text-primary-600 dark:text-primary-400'
                          : 'text-neutral-700 dark:text-neutral-300'
                      )}
                    >
                      {Icon && <Icon className="h-4 w-4 flex-shrink-0" />}
                      <span className="flex-1 truncate">{e.label}</span>
                      {isActive && <CornerDownLeft className="h-3.5 w-3.5 flex-shrink-0 opacity-60" aria-hidden="true" />}
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
