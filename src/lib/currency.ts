/** Currencies the platform supports (keep in sync with the API's currency enum). */
export const CURRENCIES = [
  'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY', 'CNY', 'INR', 'BRL', 'MXN',
  'KRW', 'SGD', 'HKD', 'CHF', 'SEK', 'NOK', 'DKK', 'NZD', 'ZAR', 'AED',
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number];
export const DEFAULT_CURRENCY: CurrencyCode = 'USD';

const formatters = new Map<string, Intl.NumberFormat>();

/**
 * Formats an amount in the given currency. Stores can use different currencies, so every
 * amount must be shown with the currency it is stored in — never assume one.
 * Missing or non-numeric amounts render as an em dash; an unknown code falls back to "1,234.50 XYZ".
 */
export function formatMoney(
  amount: number | string | null | undefined,
  currency: string | null | undefined = DEFAULT_CURRENCY,
): string {
  if (amount === null || amount === undefined || amount === '') return '—';
  const n = typeof amount === 'number' ? amount : Number(amount);
  if (!Number.isFinite(n)) return '—';
  const code = currency || DEFAULT_CURRENCY;
  try {
    let f = formatters.get(code);
    if (!f) {
      f = new Intl.NumberFormat('en-US', { style: 'currency', currency: code });
      formatters.set(code, f);
    }
    return f.format(n);
  } catch {
    return `${n.toFixed(2)} ${code}`;
  }
}
