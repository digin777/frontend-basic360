/**
 * Bill / receipt renderer — pure, dependency-free, no I/O.
 *
 * IMPORTANT: this file exists in two places and must stay byte-identical:
 *   frontend/src/lib/receiptRenderer.ts   (store settings page: live format samples)
 *   app/src/lib/receiptRenderer.ts        (POS: the real printed bill)
 * Edit one, then copy it over the other (`cp`) — the settings preview is only trustworthy if both match.
 */

export type ReceiptFormat = 'boxed' | 'compact' | 'minimal';

export const RECEIPT_FORMATS: Array<{ value: ReceiptFormat; label: string; description: string }> = [
  { value: 'boxed', label: 'Boxed bill (GST style)', description: 'Bordered bill with header block, item table, tax split, amount in words and tax summary.' },
  { value: 'compact', label: 'Compact', description: 'Clean thermal receipt: store name, items, subtotal, tax and total.' },
  { value: 'minimal', label: 'Minimal', description: 'Shortest bill: items and total only. Saves paper.' },
];

// ---------------------------------------------------------------------------
// Paper sizes
// ---------------------------------------------------------------------------

export type PaperId = '58mm' | '80mm' | '4inch' | 'a6' | 'a5' | 'a4';

export interface PaperSpec {
  id: PaperId;
  label: string;
  widthMm: number;
  /** Page height for cut sheets; null for continuous rolls (the bill sets its own length). */
  heightMm: number | null;
  /** 'roll' = thermal roll (receipt layouts). 'sheet' = cut sheet (full tax-invoice layout). */
  kind: 'roll' | 'sheet';
  /** Base text size in CSS px. */
  fontPx: number;
  /** Page padding in mm (sheets only). */
  marginMm: number;
}

export const PAPER_SIZES: PaperSpec[] = [
  { id: '58mm', label: '58 mm thermal', widthMm: 58, heightMm: null, kind: 'roll', fontPx: 11, marginMm: 3 },
  { id: '80mm', label: '80 mm thermal', widthMm: 80, heightMm: null, kind: 'roll', fontPx: 12, marginMm: 3 },
  { id: '4inch', label: '4 inch thermal', widthMm: 104, heightMm: null, kind: 'roll', fontPx: 13, marginMm: 4 },
  { id: 'a6', label: 'A6 sheet (105 × 148 mm)', widthMm: 105, heightMm: 148, kind: 'sheet', fontPx: 11, marginMm: 7 },
  { id: 'a5', label: 'A5 sheet (148 × 210 mm)', widthMm: 148, heightMm: 210, kind: 'sheet', fontPx: 12, marginMm: 10 },
  { id: 'a4', label: 'A4 sheet (210 × 297 mm)', widthMm: 210, heightMm: 297, kind: 'sheet', fontPx: 13, marginMm: 14 },
];

export const DEFAULT_PAPER: PaperId = '80mm';

export const isPaperId = (v: unknown): v is PaperId => PAPER_SIZES.some((p) => p.id === v);

export function paperSpec(id: unknown): PaperSpec {
  return PAPER_SIZES.find((p) => p.id === id) ?? PAPER_SIZES.find((p) => p.id === DEFAULT_PAPER)!;
}

/** Older callers (and saved settings) only know a width in mm: 58 stays 58 mm, anything else is 80 mm. */
export function paperFromWidth(widthMm: unknown): PaperId {
  return widthMm === 58 ? '58mm' : '80mm';
}

export interface ReceiptRegistration {
  label: string;
  value: string;
}

/** What a store chooses. Stored in the store's `settings.receipt`. */
export interface ReceiptConfig {
  /**
   * Paper this store's bills print on, chosen by the admin in Store settings. When set it wins over whatever a POS
   * terminal has configured, so every terminal prints the store's size. `null` = not chosen: each terminal decides.
   */
  paper: PaperId | null;
  format: ReceiptFormat;
  /** Printed as the bill title; falls back to the store name. */
  businessName: string;
  /** Sub-heading bar, e.g. the outlet / counter name ("CONVENIENCE CAFE"). */
  outletTitle: string;
  addressLines: string[];
  phone: string;
  /** Tax / licence numbers, e.g. GSTIN, FSSAI. */
  registrations: ReceiptRegistration[];
  /** Column title for the product column ("Item", "Dish"…). */
  itemLabel: string;
  /** Label for the tax line when it is not split. */
  taxLabel: string;
  /** 'half' splits the tax into two equal lines (e.g. SGST + CGST). */
  taxSplit: 'none' | 'half';
  taxLabelA: string;
  taxLabelB: string;
  showTaxSummary: boolean;
  showAmountInWords: boolean;
  showCashier: boolean;
  showPayMode: boolean;
  headerText: string;
  footerText: string;
}

export const DEFAULT_RECEIPT_CONFIG: ReceiptConfig = {
  paper: null,
  format: 'compact',
  businessName: '',
  outletTitle: '',
  addressLines: [],
  phone: '',
  registrations: [],
  itemLabel: 'Item',
  taxLabel: 'Tax',
  taxSplit: 'none',
  taxLabelA: 'SGST',
  taxLabelB: 'CGST',
  showTaxSummary: true,
  showAmountInWords: false,
  showCashier: true,
  showPayMode: true,
  headerText: '',
  footerText: '',
};

const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);

/** Turns whatever is stored (possibly old, partial or hand-edited) into a safe, complete config. */
export function normalizeReceiptConfig(raw: unknown): ReceiptConfig {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_RECEIPT_CONFIG;
  const format: ReceiptFormat = r.format === 'boxed' || r.format === 'minimal' || r.format === 'compact' ? r.format : d.format;
  const regs = Array.isArray(r.registrations) ? r.registrations : [];
  const addr = Array.isArray(r.addressLines) ? r.addressLines : [];
  return {
    paper: isPaperId(r.paper) ? r.paper : null,
    format,
    businessName: str(r.businessName, 100),
    outletTitle: str(r.outletTitle, 80),
    addressLines: addr.map((l) => str(l, 80)).filter(Boolean).slice(0, 4),
    phone: str(r.phone, 30),
    registrations: regs
      .map((x) => ({ label: str((x as ReceiptRegistration)?.label, 20), value: str((x as ReceiptRegistration)?.value, 40) }))
      .filter((x) => x.label && x.value)
      .slice(0, 4),
    itemLabel: str(r.itemLabel, 12) || d.itemLabel,
    taxLabel: str(r.taxLabel, 12) || d.taxLabel,
    taxSplit: r.taxSplit === 'half' ? 'half' : 'none',
    taxLabelA: str(r.taxLabelA, 12) || d.taxLabelA,
    taxLabelB: str(r.taxLabelB, 12) || d.taxLabelB,
    showTaxSummary: bool(r.showTaxSummary, d.showTaxSummary),
    showAmountInWords: bool(r.showAmountInWords, d.showAmountInWords),
    showCashier: bool(r.showCashier, d.showCashier),
    showPayMode: bool(r.showPayMode, d.showPayMode),
    headerText: str(r.headerText, 300),
    footerText: str(r.footerText, 300),
  };
}

export interface ReceiptItem {
  productName: string;
  quantity: number | string;
  unitPrice: number | string;
  totalAmount: number | string;
}

export interface ReceiptOrder {
  transactionNumber: string;
  receiptNumber: string | null;
  createdAt: string;
  completedAt?: string | null;
  currency: string;
  paymentMethod: string;
  fulfillment?: string | null;
  subtotalAmount: number | string;
  taxAmount: number | string;
  discountAmount: number | string;
  totalAmount: number | string;
  itemCount: number;
  quantityCount: number;
  /** True when item prices already contain the tax (tax-inclusive sale). */
  pricesIncludeTax?: boolean;
  /** Items as priced (shelf prices). For tax-inclusive sales this is more than the subtotal, which is before tax. */
  itemsTotalAmount?: number | string;
  /** One row per tax rate charged. Absent on older sales: then a single blended row is derived from the totals. */
  taxBreakdown?: Array<{ name: string; ratePercent: number | string; taxableAmount: number | string; taxAmount: number | string }>;
  items: ReceiptItem[];
}

export interface ReceiptContext {
  storeName: string;
  cashierName: string;
  tendered?: number;
  change?: number;
  /** Paper the bill prints on. Wins over `paperWidthMm`. */
  paper?: PaperId;
  /** Roll width in mm. Kept so older callers keep working: 58 = 58 mm, anything else = 80 mm. */
  paperWidthMm?: number;
  /** Extra header / footer lines configured on this terminal (used when the store sets none). */
  headerFallback?: string;
  footerFallback?: string;
}

const PAYMENT_LABEL: Record<string, string> = {
  cash: 'Cash',
  credit_card: 'Credit card',
  debit_card: 'Debit card',
  digital_wallet: 'UPI / Wallet',
  other: 'Other',
};

const esc = (v: unknown) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const round2 = (n: number) => Math.round(n * 100) / 100;

// ---------------------------------------------------------------------------
// Amount in words
// ---------------------------------------------------------------------------

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

const below100 = (n: number) => (n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`);
const below1000 = (n: number) => {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  return [h ? `${ONES[h]} Hundred` : '', rest ? below100(rest) : ''].filter(Boolean).join(' ');
};

/** Whole number to English words. Indian grouping (lakh / crore) for INR, international otherwise. */
export function integerToWords(n: number, indian = false): string {
  if (!Number.isFinite(n) || n < 0) return '';
  n = Math.floor(n);
  if (n === 0) return 'Zero';
  const units: Array<[number, string]> = indian
    ? [[10_000_000, 'Crore'], [100_000, 'Lakh'], [1000, 'Thousand']]
    : [[1_000_000_000, 'Billion'], [1_000_000, 'Million'], [1000, 'Thousand']];
  const parts: string[] = [];
  for (const [size, name] of units) {
    const q = Math.floor(n / size);
    if (q > 0) {
      parts.push(`${integerToWords(q, indian)} ${name}`);
      n -= q * size;
    }
  }
  if (n > 0) parts.push(below1000(n));
  return parts.join(' ');
}

const CURRENCY_NAMES: Record<string, [string, string, string, string]> = {
  INR: ['Rupee', 'Rupees', 'Paisa', 'Paise'],
  USD: ['Dollar', 'Dollars', 'Cent', 'Cents'],
  EUR: ['Euro', 'Euros', 'Cent', 'Cents'],
  GBP: ['Pound', 'Pounds', 'Penny', 'Pence'],
  AUD: ['Dollar', 'Dollars', 'Cent', 'Cents'],
  CAD: ['Dollar', 'Dollars', 'Cent', 'Cents'],
  SGD: ['Dollar', 'Dollars', 'Cent', 'Cents'],
  AED: ['Dirham', 'Dirhams', 'Fils', 'Fils'],
};

/** 15 -> "Fifteen Rupees Only"; 15.5 -> "Fifteen Rupees and Fifty Paise Only". */
export function amountInWords(amount: number, currency: string): string {
  const value = Math.abs(round2(amount));
  const whole = Math.floor(value);
  const minor = Math.round((value - whole) * 100);
  const names = CURRENCY_NAMES[currency];
  const indian = currency === 'INR';
  const unit = names ? (whole === 1 ? names[0] : names[1]) : currency;
  let out = `${integerToWords(whole, indian)} ${unit}`;
  if (minor > 0) {
    out += names ? ` and ${integerToWords(minor, indian)} ${minor === 1 ? names[2] : names[3]}` : ` and ${minor}/100`;
  }
  return `${out} Only`;
}

// ---------------------------------------------------------------------------
// Sample data for the settings preview
// ---------------------------------------------------------------------------

export function sampleReceiptOrder(currency: string, pricesIncludeTax = false): ReceiptOrder {
  const lines: Array<[string, number, number]> = [
    ['Premium Tea', 2, 15],
    ['Veg Sandwich', 1, 45],
    ['Filter Coffee', 1, 20],
  ];
  const MICRO = 50_000; // 5%
  const cents = lines.map(([, q, p]) => Math.round(q * p * 100));
  // Whole-cent, half-up, per line (same rule the server uses).
  const taxCents = cents.map((c) =>
    pricesIncludeTax ? Math.floor((2 * c * MICRO + (1_000_000 + MICRO)) / (2 * (1_000_000 + MICRO))) : Math.floor((2 * c * MICRO + 1_000_000) / 2_000_000),
  );
  const itemsCents = cents.reduce((a, b) => a + b, 0);
  const tax = taxCents.reduce((a, b) => a + b, 0);
  const net = pricesIncludeTax ? itemsCents - tax : itemsCents;
  const total = pricesIncludeTax ? itemsCents : itemsCents + tax;
  const f = (c: number) => (c / 100).toFixed(2);
  const now = new Date().toISOString();
  return {
    transactionNumber: 'POS-SAMPLE-000123',
    receiptNumber: 'INV-000123',
    createdAt: now,
    completedAt: now,
    currency,
    paymentMethod: 'cash',
    fulfillment: null,
    subtotalAmount: f(net),
    taxAmount: f(tax),
    discountAmount: '0.00',
    totalAmount: f(total),
    itemsTotalAmount: f(itemsCents),
    pricesIncludeTax,
    taxBreakdown: [{ name: 'Tax', ratePercent: '5', taxableAmount: f(net), taxAmount: f(tax) }],
    itemCount: lines.length,
    quantityCount: lines.reduce((sum, [, q]) => sum + q, 0),
    items: lines.map(([productName, q, p]) => ({
      productName,
      quantity: q,
      unitPrice: p.toFixed(2),
      totalAmount: (q * p).toFixed(2),
    })),
  };
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

interface TaxRow {
  label: string;
  percent: number;
  taxable: number;
  tax: number;
  halfA: number;
  halfB: number;
}

interface Prepared {
  config: ReceiptConfig;
  order: ReceiptOrder;
  ctx: ReceiptContext;
  /** Symbol-formatted money ("₹15.00"). */
  money: (v: number | string) => string;
  /** Plain number in the currency's decimals ("15.00"), for table-style bills. */
  plain: (v: number | string) => string;
  title: string;
  total: number;
  subtotal: number;
  /** Sum of the item lines as printed. */
  itemsTotal: number;
  inclusive: boolean;
  discount: number;
  tax: number;
  taxPercent: number;
  /** One row per tax rate charged, with the two halves already worked out for split display. */
  taxRows: TaxRow[];
  taxA: number;
  taxB: number;
  payLabel: string;
  dateText: string;
  timeText: string;
  headerLines: string[];
  footerLines: string[];
}

const splitLines = (txt: string) => txt.split('\n').map((l) => l.trim()).filter(Boolean);

function prepare(order: ReceiptOrder, ctx: ReceiptContext, rawConfig: unknown): Prepared {
  const config = normalizeReceiptConfig(rawConfig);
  const currency = order.currency || 'USD';

  let fmt: Intl.NumberFormat;
  try {
    fmt = new Intl.NumberFormat('en-US', { style: 'currency', currency });
  } catch {
    fmt = new Intl.NumberFormat('en-US', { style: 'decimal', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  const digits = fmt.resolvedOptions().maximumFractionDigits ?? 2;
  const plainFmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: false });

  const subtotal = Number(order.subtotalAmount);
  const discount = Number(order.discountAmount);
  const tax = Number(order.taxAmount);
  const taxBase = subtotal - discount;
  const taxPercent = taxBase > 0 ? (tax / taxBase) * 100 : 0;
  const rawRows = order.taxBreakdown?.length
    ? order.taxBreakdown.map((b) => ({ label: b.name, percent: Number(b.ratePercent), taxable: Number(b.taxableAmount), tax: Number(b.taxAmount) }))
    : [{ label: config.taxLabel, percent: taxPercent, taxable: taxBase, tax }];
  const taxRows: TaxRow[] = rawRows.map((r) => {
    const halfA = round2(r.tax / 2);
    return { ...r, halfA, halfB: round2(r.tax - halfA) };
  });
  const taxA = round2(taxRows.reduce((sum, r) => sum + r.halfA, 0));

  const when = new Date(order.completedAt ?? order.createdAt);
  const dateText = when
    .toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' })
    .replace(/ /g, '-');
  const timeText = when.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' }).toLowerCase();

  const headerLines = [
    ...config.addressLines,
    ...(config.phone ? [`PH: ${config.phone}`] : []),
    ...config.registrations.map((r) => `${r.label} : ${r.value}`),
    ...splitLines(config.headerText || ctx.headerFallback || ''),
  ];

  return {
    config,
    order,
    ctx,
    money: (v) => fmt.format(Number(v)),
    plain: (v) => plainFmt.format(Number(v)),
    title: config.businessName || ctx.storeName,
    total: round2(Number(order.totalAmount)),
    subtotal,
    itemsTotal: order.itemsTotalAmount != null ? Number(order.itemsTotalAmount) : subtotal,
    inclusive: order.pricesIncludeTax === true,
    discount,
    tax,
    taxPercent,
    taxRows,
    taxA,
    taxB: round2(taxRows.reduce((sum, r) => sum + r.halfB, 0)),
    payLabel: PAYMENT_LABEL[order.paymentMethod] ?? order.paymentMethod,
    dateText,
    timeText,
    headerLines,
    footerLines: splitLines(config.footerText || ctx.footerFallback || ''),
  };
}

const pct = (n: number) => `${(Math.round(n * 100) / 100).toFixed(2)}`;
const lines = (arr: string[], cls = 'c') => arr.map((l) => `<div class="${cls}">${esc(l)}</div>`).join('');

/** The paper this bill is for: an explicit `paper`, else the legacy width. */
/** The paper this bill is for: the store's configured paper first, else the terminal's, else the legacy width. */
const paperOf = (ctx: ReceiptContext, config?: ReceiptConfig): PaperSpec =>
  paperSpec(config?.paper ?? ctx.paper ?? paperFromWidth(ctx.paperWidthMm));

function shell(p: Prepared, css: string, body: string): string {
  const paper = paperOf(p.ctx, p.config);
  const w = paper.widthMm;
  const sheet = paper.kind === 'sheet';
  // Rolls: width only, the bill sets its own length. Sheets: a real page, so the preview shows the whole sheet.
  const page = sheet ? `@page { size: ${w}mm ${paper.heightMm}mm; margin: 0; }` : '@page { margin: 0; }';
  const bodyBox = sheet
    ? `width: ${w}mm; min-height: ${paper.heightMm}mm; padding: ${paper.marginMm}mm;`
    : `width: ${w}mm; padding: 3mm 3mm 6mm;`;
  const font = sheet ? `${paper.fontPx}px/1.4 Arial, Helvetica, sans-serif` : `${paper.fontPx}px/1.35 "Courier New", monospace`;
  return `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Receipt ${esc(p.order.transactionNumber)}</title>
<style>
  ${page}
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; }
  body { ${bodyBox} color: #000;
         font: ${font}; }
  .c { text-align: center; }
  .row { display: flex; justify-content: space-between; gap: 6px; }
  .row span:last-child { text-align: right; white-space: nowrap; }
  .muted { font-size: .9em; }
  ${css}
</style></head><body>
${body}
</body></html>`;
}

// ----- Compact -----

function renderCompact(p: Prepared): string {
  const { order, ctx, config } = p;
  const row = (label: string, value: string, cls = '') => `<div class="row ${cls}"><span>${esc(label)}</span><span>${esc(value)}</span></div>`;

  const items = order.items
    .map(
      (i) => `
      <div class="item">${esc(i.productName)}</div>
      <div class="row small"><span>${esc(i.quantity)} × ${p.money(i.unitPrice)}</span><span>${p.money(i.totalAmount)}</span></div>`,
    )
    .join('');

  const multi = p.taxRows.length > 1;
  const taxRows =
    config.taxSplit === 'half'
      ? row(multi ? config.taxLabelA : `${config.taxLabelA} (${pct(p.taxRows[0].percent / 2)}%)`, p.money(p.taxA)) +
        row(multi ? config.taxLabelB : `${config.taxLabelB} (${pct(p.taxRows[0].percent / 2)}%)`, p.money(p.taxB))
      : multi
        ? p.taxRows.map((r) => row(`${r.label} (${pct(r.percent)}%)`, p.money(r.tax))).join('')
        : row(config.taxLabel, p.money(p.tax));

  const body = `
  <div class="store">${esc(p.title)}</div>
  ${config.outletTitle ? `<div class="c">${esc(config.outletTitle)}</div>` : ''}
  ${lines(p.headerLines)}
  <hr>
  ${row('Bill', order.receiptNumber ?? order.transactionNumber, 'muted')}
  ${order.receiptNumber ? row('Order', order.transactionNumber, 'muted') : ''}
  ${row('Date', `${p.dateText} ${p.timeText}`, 'muted')}
  ${config.showCashier ? row('Cashier', ctx.cashierName, 'muted') : ''}
  ${order.fulfillment ? row('Type', order.fulfillment, 'muted') : ''}
  <hr>
  ${items}
  <hr>
  ${row(p.inclusive ? 'Net amount' : 'Sub total', p.money(p.subtotal))}
  ${p.discount > 0 ? row('Discount', `-${p.money(p.discount)}`) : ''}
  ${taxRows}
  <hr>
  ${row('TOTAL', p.money(p.total), 'total')}
  ${config.showPayMode ? row(p.payLabel, p.money(ctx.tendered ?? p.total), 'muted') : ''}
  ${ctx.change && ctx.change > 0 ? row('Change', p.money(ctx.change), 'muted') : ''}
  ${config.showAmountInWords ? `<div class="words">${esc(amountInWords(p.total, order.currency))}</div>` : ''}
  <hr>
  <div class="c muted">${order.itemCount} items · ${order.quantityCount} qty</div>
  ${lines(p.footerLines)}`;

  return shell(
    p,
    `.store { font-size: 1.4em; font-weight: bold; text-align: center; margin-bottom: 2px; }
  .small { font-size: .92em; padding-left: 8px; }
  .item { margin-top: 3px; word-break: break-word; }
  .total { font-size: 1.25em; font-weight: bold; }
  .words { margin-top: 3px; font-size: .92em; font-style: italic; text-align: right; }
  hr { border: 0; border-top: 1px dashed #000; margin: 5px 0; }`,
    body,
  );
}

// ----- Minimal -----

function renderMinimal(p: Prepared): string {
  const { order, config } = p;
  const row = (label: string, value: string, cls = '') => `<div class="row ${cls}"><span>${esc(label)}</span><span>${esc(value)}</span></div>`;
  const items = order.items
    .map((i) => `<div class="row"><span class="nm">${esc(i.quantity)} × ${esc(i.productName)}</span><span>${p.money(i.totalAmount)}</span></div>`)
    .join('');

  const body = `
  <div class="store">${esc(p.title)}</div>
  ${lines(p.headerLines)}
  <div class="c muted">${esc(order.receiptNumber ?? order.transactionNumber)} · ${esc(p.dateText)} ${esc(p.timeText)}</div>
  <hr>
  ${items}
  <hr>
  ${row('TOTAL', p.money(p.total), 'total')}
  ${config.showAmountInWords ? `<div class="words">${esc(amountInWords(p.total, order.currency))}</div>` : ''}
  ${lines(p.footerLines)}`;

  return shell(
    p,
    `.store { font-size: 1.3em; font-weight: bold; text-align: center; }
  .nm { word-break: break-word; text-align: left !important; white-space: normal !important; }
  .total { font-size: 1.2em; font-weight: bold; }
  .words { margin-top: 3px; font-size: .92em; font-style: italic; text-align: right; }
  hr { border: 0; border-top: 1px dashed #000; margin: 5px 0; }`,
    body,
  );
}

// ----- Boxed (GST-style bill) -----

function renderBoxed(p: Prepared): string {
  const { order, ctx, config } = p;
  const split = config.taxSplit === 'half';

  const itemRows = order.items
    .map(
      (i, n) => `<tr><td class="n">${n + 1}</td><td class="d">${esc(i.productName)}</td><td class="r">${esc(i.quantity)}</td><td class="r">${p.plain(i.unitPrice)}</td><td class="r">${p.plain(i.totalAmount)}</td></tr>`,
    )
    .join('');

  const kv = (label: string, value: string, cls = '') => `<div class="kv ${cls}"><span>${esc(label)}</span><span>${esc(value)}</span></div>`;

  const multi = p.taxRows.length > 1;
  const taxLines = split
    ? kv(config.taxLabelA, p.plain(p.taxA)) + kv(config.taxLabelB, p.plain(p.taxB))
    : multi
      ? p.taxRows.map((r) => kv(`${r.label} ${pct(r.percent)}%`, p.plain(r.tax))).join('')
      : kv(config.taxLabel, p.plain(p.tax));

  const taxSummary =
    config.showTaxSummary && p.tax > 0
      ? `<table class="ts"><tr>${
          split
            ? `<th>${esc(config.taxLabelA)} %</th><th>${esc(config.taxLabelA)}</th><th>${esc(config.taxLabelB)} %</th><th>${esc(config.taxLabelB)}</th></tr>${p.taxRows
                .map((r) => `<tr><td>${pct(r.percent / 2)}</td><td>${p.plain(r.halfA)}</td><td>${pct(r.percent / 2)}</td><td>${p.plain(r.halfB)}</td></tr>`)
                .join('')}`
            : `<th>${esc(config.taxLabel)} %</th><th>Taxable</th><th>${esc(config.taxLabel)}</th></tr>${p.taxRows
                .map((r) => `<tr><td>${pct(r.percent)}</td><td>${p.plain(r.taxable)}</td><td>${p.plain(r.tax)}</td></tr>`)
                .join('')}`
        }</table>`
      : '';

  const body = `
<div class="box">
  <div class="hdr">
    <div class="biz">${esc(p.title)}</div>
    ${lines(p.headerLines)}
  </div>
  ${config.outletTitle ? `<div class="bar">${esc(config.outletTitle)}</div>` : ''}
  <div class="meta">
    <div class="two"><span>Bill No : ${esc(order.receiptNumber ?? order.transactionNumber)}</span><span>Date : ${esc(p.dateText)}</span></div>
    <div class="two"><span>${config.showPayMode ? `Pay Mode : ${esc(p.payLabel)}` : '&nbsp;'}</span><span>Time : ${esc(p.timeText)}</span></div>
    ${order.fulfillment ? `<div>Type : ${esc(order.fulfillment)}</div>` : ''}
    <div class="muted">Ref : ${esc(order.transactionNumber)}</div>
  </div>
  <table class="items">
    <thead><tr><th class="n">No</th><th class="d">${esc(config.itemLabel)}</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead>
    <tbody>${itemRows}</tbody>
  </table>
  <div class="itemtotal">${kv('ITEM TOTAL', p.plain(p.itemsTotal))}</div>
  <div class="totals">
    ${kv('GROSS TOTAL', p.plain(p.subtotal))}
    ${p.discount > 0 ? kv('DISCOUNT', `-${p.plain(p.discount)}`) : ''}
    ${taxLines}
    <div class="payable">${kv('TOTAL AMOUNT PAYABLE', p.plain(p.total))}</div>
    ${config.showAmountInWords ? `<div class="words">${esc(amountInWords(p.total, order.currency))}.</div>` : ''}
    ${ctx.change && ctx.change > 0 ? kv('TENDERED / CHANGE', `${p.plain(ctx.tendered ?? 0)} / ${p.plain(ctx.change)}`) : ''}
  </div>
  ${taxSummary}
  <div class="foot">
    ${config.outletTitle ? `<div>Outlet &nbsp;&nbsp;# <b>${esc(config.outletTitle)}</b></div>` : ''}
    ${config.showPayMode ? `<div>Pay Mode # ${esc(p.payLabel)}</div>` : ''}
    ${config.showCashier ? `<div class="two"><span>Billed By # <b>${esc(ctx.cashierName)}</b></span><span class="role">Cashier</span></div>` : ''}
  </div>
  ${p.footerLines.length ? `<div class="msg">${lines(p.footerLines)}</div>` : ''}
</div>`;

  return shell(
    p,
    `.box { border: 1.5px solid #000; border-radius: 8px; padding: 0; font-weight: 600; }
  .hdr { text-align: center; padding: 6px 4px 4px; }
  .biz { font-size: 1.3em; font-weight: 800; letter-spacing: .02em; text-transform: uppercase; }
  .hdr .c { font-weight: 700; font-size: .95em; }
  .bar { border-top: 1px solid #000; border-bottom: 1px solid #000; text-align: center; font-weight: 800; padding: 2px 0; text-transform: uppercase; }
  .meta { padding: 4px 6px; border-bottom: 1px solid #000; font-size: .9em; }
  .meta .two span:last-child { white-space: nowrap; }
  .meta .two span:first-child { min-width: 0; overflow-wrap: anywhere; }
  .meta .muted { font-weight: 400; }
  .two { display: flex; justify-content: space-between; gap: 6px; }
  table { width: 100%; border-collapse: collapse; }
  .items th, .items td { padding: 2px 4px; vertical-align: top; }
  .items thead th { border-bottom: 1px solid #000; text-align: left; font-weight: 700; }
  .items { border-bottom: 1px solid #000; }
  .n { width: 7%; text-align: left; } .d { text-align: left; word-break: break-word; }
  .r { text-align: right !important; white-space: nowrap; }
  .itemtotal { padding: 2px 6px; border-bottom: 1px solid #000; text-align: center; font-weight: 800; }
  .itemtotal .kv { justify-content: center; gap: 14px; }
  .totals { padding: 4px 6px; }
  .kv { display: flex; justify-content: space-between; gap: 6px; }
  .totals .kv { justify-content: flex-end; gap: 18px; }
  .totals .kv span:first-child { text-align: right; }
  .totals .kv span:last-child { min-width: 14mm; text-align: right; }
  .payable { margin-top: 2px; font-weight: 800; font-size: 1.1em; }
  .payable .kv span:last-child { border-bottom: 2px solid #000; }
  .words { text-align: right; font-weight: 600; font-size: .92em; margin-top: 3px; }
  .ts { margin: 2px 6px 4px; width: calc(100% - 12px); border: 1px solid #000; }
  .ts th, .ts td { text-align: center; padding: 1px 2px; border-right: 1px solid #000; font-size: .9em; }
  .ts th { font-weight: 600; border-bottom: 1px solid #000; }
  .foot { padding: 4px 6px; }
  .role { font-weight: 700; }
  .msg { border-top: 1px solid #000; padding: 4px 6px; font-size: .88em; font-weight: 600; }`,
    body,
  );
}

// ----- Invoice (A4 / A5 / A6 sheets) -----

function renderInvoice(p: Prepared, paper: PaperSpec): string {
  const { order, ctx, config } = p;
  const split = config.taxSplit === 'half';
  const small = paper.id === 'a6';
  const big = paper.id === 'a4';

  const itemRows = order.items
    .map(
      (i, n) => `<tr><td class="n">${n + 1}</td><td class="d">${esc(i.productName)}</td><td class="r">${esc(i.quantity)}</td><td class="r">${p.plain(i.unitPrice)}</td><td class="r">${p.plain(i.totalAmount)}</td></tr>`,
    )
    .join('');

  const kv = (label: string, value: string, cls = '') => `<div class="kv ${cls}"><span>${esc(label)}</span><span>${esc(value)}</span></div>`;
  const multi = p.taxRows.length > 1;
  const taxLines = split
    ? kv(config.taxLabelA, p.plain(p.taxA)) + kv(config.taxLabelB, p.plain(p.taxB))
    : multi
      ? p.taxRows.map((r) => kv(`${r.label} ${pct(r.percent)}%`, p.plain(r.tax))).join('')
      : kv(config.taxLabel, p.plain(p.tax));

  const taxSummary =
    config.showTaxSummary && p.tax > 0
      ? `<table class="ts"><thead><tr>${
          split
            ? `<th>Taxable</th><th>${esc(config.taxLabelA)} %</th><th>${esc(config.taxLabelA)}</th><th>${esc(config.taxLabelB)} %</th><th>${esc(config.taxLabelB)}</th></tr></thead><tbody>${p.taxRows
                .map((r) => `<tr><td>${p.plain(r.taxable)}</td><td>${pct(r.percent / 2)}</td><td>${p.plain(r.halfA)}</td><td>${pct(r.percent / 2)}</td><td>${p.plain(r.halfB)}</td></tr>`)
                .join('')}`
            : `<th>Taxable</th><th>${esc(config.taxLabel)} %</th><th>${esc(config.taxLabel)}</th></tr></thead><tbody>${p.taxRows
                .map((r) => `<tr><td>${p.plain(r.taxable)}</td><td>${pct(r.percent)}</td><td>${p.plain(r.tax)}</td></tr>`)
                .join('')}`
        }</tbody></table>`
      : '';

  const meta: Array<[string, string]> = [
    ['Invoice No', order.receiptNumber ?? order.transactionNumber],
    ['Date', `${p.dateText} ${p.timeText}`],
    ...(order.receiptNumber ? ([['Order Ref', order.transactionNumber]] as Array<[string, string]>) : []),
    ...(config.showPayMode ? ([['Payment', p.payLabel]] as Array<[string, string]>) : []),
    ...(order.fulfillment ? ([['Type', order.fulfillment]] as Array<[string, string]>) : []),
    ...(config.showCashier ? ([['Billed by', ctx.cashierName]] as Array<[string, string]>) : []),
  ];

  const body = `
<div class="inv">
  <div class="top">
    <div class="who">
      <div class="biz">${esc(p.title)}</div>
      ${config.outletTitle ? `<div class="outlet">${esc(config.outletTitle)}</div>` : ''}
      ${p.headerLines.map((l) => `<div>${esc(l)}</div>`).join('')}
    </div>
    <div class="meta">
      <div class="doc">${config.taxSplit === 'half' || p.tax > 0 ? 'TAX INVOICE' : 'INVOICE'}</div>
      ${meta.map(([k, v]) => `<div class="m"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}
    </div>
  </div>
  <table class="items">
    <thead><tr><th class="n">#</th><th class="d">${esc(config.itemLabel)}</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead>
    <tbody>${itemRows}</tbody>
  </table>
  <div class="sum">
    <div class="left">
      ${taxSummary}
      ${config.showAmountInWords ? `<div class="words"><span>Amount in words</span>${esc(amountInWords(p.total, order.currency))}</div>` : ''}
    </div>
    <div class="totals">
      ${kv('Items total', p.plain(p.itemsTotal))}
      ${p.inclusive ? kv('Net amount', p.plain(p.subtotal)) : ''}
      ${p.discount > 0 ? kv('Discount', `-${p.plain(p.discount)}`) : ''}
      ${taxLines}
      <div class="grand">${kv(`TOTAL (${order.currency})`, p.plain(p.total))}</div>
      ${ctx.change && ctx.change > 0 ? kv('Tendered', p.plain(ctx.tendered ?? 0)) + kv('Change', p.plain(ctx.change)) : ''}
    </div>
  </div>
  <div class="foot">
    ${p.footerLines.length ? `<div class="msg">${p.footerLines.map((l) => `<div>${esc(l)}</div>`).join('')}</div>` : ''}
    ${small ? '' : `<div class="sign"><span>Customer signature</span><span>Authorised signatory</span></div>`}
    <div class="cnt">${order.itemCount} items · ${order.quantityCount} qty</div>
  </div>
</div>`;

  return shell(
    p,
    `.top { display: flex; justify-content: space-between; align-items: flex-start; gap: ${small ? 8 : 16}px; padding-bottom: ${small ? 6 : 10}px; border-bottom: 2px solid #000; }
  .who { min-width: 0; flex: 1; overflow-wrap: anywhere; }
  .biz { font-size: ${small ? 1.35 : big ? 1.9 : 1.6}em; font-weight: 800; text-transform: uppercase; letter-spacing: .02em; }
  .outlet { font-weight: 700; margin-bottom: 2px; }
  .meta { flex: 0 0 auto; min-width: ${small ? 38 : 46}%; max-width: 55%; }
  .doc { font-size: ${small ? 1.1 : 1.3}em; font-weight: 800; text-align: right; letter-spacing: .06em; margin-bottom: 3px; }
  .m { display: flex; justify-content: space-between; gap: 10px; font-size: .95em; }
  .m span { color: #444; }
  .m b { text-align: right; overflow-wrap: anywhere; }
  table { width: 100%; border-collapse: collapse; }
  .items { margin-top: ${small ? 6 : 12}px; }
  .items th { background: #eee; border-top: 1px solid #000; border-bottom: 1px solid #000; text-align: left; padding: ${small ? 3 : 5}px 5px; }
  .items td { padding: ${small ? 3 : 5}px 5px; border-bottom: 1px solid #ccc; vertical-align: top; }
  .items thead { display: table-header-group; }
  .items tr, .ts tr { page-break-inside: avoid; }
  .n { width: 6%; } .d { word-break: break-word; }
  .r { text-align: right !important; white-space: nowrap; }
  .sum { display: flex; ${small ? 'flex-direction: column-reverse;' : ''} justify-content: space-between; align-items: ${small ? 'stretch' : 'flex-start'}; gap: ${small ? 8 : 20}px; margin-top: ${small ? 8 : 14}px; page-break-inside: avoid; }
  .left { flex: 1 1 0; min-width: 0; }
  .totals { flex: ${small ? '0 0 auto' : `0 0 ${big ? 38 : 44}%`}; }
  .kv { display: flex; justify-content: space-between; gap: 10px; padding: 1px 0; }
  .kv span:last-child { text-align: right; white-space: nowrap; }
  .grand { margin-top: 4px; border-top: 2px solid #000; border-bottom: 2px solid #000; padding: 3px 0; font-weight: 800; font-size: 1.15em; }
  .ts { table-layout: auto; width: 100%; }
  .ts th, .ts td { border: 1px solid #000; padding: 2px 4px; text-align: right; font-size: .92em; }
  .ts th { background: #eee; font-weight: 700; }
  .words { margin-top: ${small ? 6 : 10}px; font-weight: 600; }
  .words span { display: block; font-size: .85em; font-weight: 400; color: #444; }
  .foot { margin-top: ${small ? 10 : 22}px; page-break-inside: avoid; }
  .msg { text-align: center; font-weight: 600; margin-bottom: ${small ? 6 : 14}px; }
  .sign { display: flex; justify-content: space-between; gap: 20px; margin-top: ${big ? 46 : 30}px; }
  .sign span { border-top: 1px solid #000; padding-top: 3px; min-width: 38%; text-align: center; font-size: .9em; }
  .cnt { margin-top: ${small ? 6 : 12}px; text-align: center; font-size: .85em; color: #444; }`,
    body,
  );
}

/**
 * Builds the full printable HTML for a bill.
 * Thermal rolls (58 mm, 80 mm, 4 inch) use the store's chosen receipt format; cut sheets (A6, A5, A4)
 * always get the full tax-invoice layout, because a receipt layout makes no sense on a whole page.
 */
export function buildReceiptHtml(order: ReceiptOrder, ctx: ReceiptContext, config: unknown): string {
  const p = prepare(order, ctx, config);
  const paper = paperOf(ctx, p.config);
  if (paper.kind === 'sheet') return renderInvoice(p, paper);
  switch (p.config.format) {
    case 'boxed':
      return renderBoxed(p);
    case 'minimal':
      return renderMinimal(p);
    default:
      return renderCompact(p);
  }
}
