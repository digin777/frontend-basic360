'use client';

import { useEffect, useState } from 'react';
import { tenantApi } from '@/lib/api/tenants';
import { DEFAULT_CURRENCY } from '@/lib/currency';

let cached: string | null = null;
let inflight: Promise<string> | null = null;

const load = (): Promise<string> =>
  (inflight ??= tenantApi
    .getProfile()
    .then((res) => (cached = res.data?.tenant.baseCurrency ?? DEFAULT_CURRENCY))
    .catch(() => DEFAULT_CURRENCY)
    .finally(() => { inflight = null; }));

/** Forget the cached value (call after the company currency changes). */
export const resetBaseCurrencyCache = () => { cached = null; };

/**
 * The company base currency: product list prices and costs are in it.
 * Falls back to USD while loading or if the profile can't be fetched.
 */
export function useBaseCurrency(): string {
  const [currency, setCurrency] = useState(cached ?? DEFAULT_CURRENCY);
  useEffect(() => {
    let alive = true;
    if (cached) setCurrency(cached);
    else load().then((c) => { if (alive) setCurrency(c); });
    return () => { alive = false; };
  }, []);
  return currency;
}
