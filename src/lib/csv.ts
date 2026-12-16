/**
 * Spreadsheets run a cell that starts with = + - or @ as a formula, so a hostile product or person name could do harm.
 * Prefix those with a quote. Cells with a comma, quote or line break are quoted.
 */
export const csvCell = (v: string | number | null | undefined): string => {
  const s = v === null || v === undefined ? '' : String(v);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export const toCsv = (rows: Array<Array<string | number | null | undefined>>): string =>
  `﻿${rows.map((r) => r.map(csvCell).join(',')).join('\n')}\n`;

/** Saves a CSV in the browser (no server round trip: the figures are already on the screen). */
export function downloadCsv(filename: string, rows: Array<Array<string | number | null | undefined>>): void {
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
