'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { Store } from '@/types';
import { DEFAULT_CURRENCY } from '@/lib/currency';

interface StoreContextValue {
  storeId: string;
  /** The store record, or null if it could not be loaded. */
  store: Store | null;
  /** The currency this store sells in. Every amount on a store page is shown in it. */
  currency: string;
  /** Replace the shared store after it changed (e.g. settings saved), so every store page sees the new values. */
  setStore: (store: Store) => void;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

export function StoreProvider({
  storeId,
  store,
  onStoreChange,
  children,
}: {
  storeId: string;
  store: Store | null;
  onStoreChange: (store: Store) => void;
  children: ReactNode;
}) {
  return (
    <StoreContext.Provider value={{ storeId, store, currency: store?.currency ?? DEFAULT_CURRENCY, setStore: onStoreChange }}>
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside a store page');
  return ctx;
}

/** Shorthand: the current store's currency code. */
export const useStoreCurrency = (): string => useStore().currency;
