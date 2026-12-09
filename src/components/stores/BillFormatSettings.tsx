'use client';

import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { storeApi } from '@/lib/api/stores';
import { getErrorMessage } from '@/lib/api/index';
import {
  RECEIPT_FORMATS, buildReceiptHtml, normalizeReceiptConfig, sampleReceiptOrder,
  type ReceiptConfig, type ReceiptFormat, type ReceiptRegistration,
} from '@/lib/receiptRenderer';
import { ReceiptPreview } from './ReceiptPreview';
import type { Store } from '@/types';
import { Check, Plus, Trash2, Receipt as ReceiptIcon } from 'lucide-react';

/** Editable form state: lists are kept raw so half-typed rows don't vanish while editing. */
interface FormState extends Omit<ReceiptConfig, 'addressLines' | 'registrations'> {
  addressText: string;
  registrations: ReceiptRegistration[];
}

const toForm = (c: ReceiptConfig): FormState => ({ ...c, addressText: c.addressLines.join('\n') });
const toConfig = (f: FormState): ReceiptConfig =>
  normalizeReceiptConfig({ ...f, addressLines: f.addressText.split('\n') });

const PRESETS: Array<{ id: string; label: string; hint: string; patch: Partial<ReceiptConfig> }> = [
  {
    id: 'gst',
    label: 'India GST bill',
    hint: 'Boxed bill, SGST + CGST split, amount in words',
    patch: { format: 'boxed', taxSplit: 'half', taxLabelA: 'SGST', taxLabelB: 'CGST', showTaxSummary: true, showAmountInWords: true, itemLabel: 'Item' },
  },
  {
    id: 'vat',
    label: 'Simple tax receipt',
    hint: 'Compact receipt with one tax line',
    patch: { format: 'compact', taxSplit: 'none', taxLabel: 'Tax', showAmountInWords: false },
  },
];

interface Props {
  store: Store;
  currency: string;
  readOnly: boolean;
  /** Called with the saved store so the parent page can refresh. */
  onSaved: (store: Store) => void;
}

export function BillFormatSettings({ store, currency, readOnly, onSaved }: Props) {
  const { success, error: showError } = useToast();
  const saved = useMemo(
    () => normalizeReceiptConfig((store.settings as { receipt?: unknown } | null | undefined)?.receipt),
    [store.settings],
  );
  const [form, setForm] = useState<FormState>(() => toForm(saved));
  const [paper, setPaper] = useState<58 | 80>(80);
  // Preview only: shows how a bill looks when item prices already include the tax. Set per tax rate ("Tax included in price").
  const [previewInclusive, setPreviewInclusive] = useState(false);
  const [saving, setSaving] = useState(false);

  const config = useMemo(() => toConfig(form), [form]);
  const dirty = JSON.stringify(config) !== JSON.stringify(saved);
  const order = useMemo(() => sampleReceiptOrder(currency, previewInclusive), [currency, previewInclusive]);
  const storeName = store.displayName || store.name;

  const htmlFor = (format: ReceiptFormat) =>
    buildReceiptHtml(order, { storeName, cashierName: 'Cashier', paperWidthMm: paper, tendered: undefined }, { ...config, format });
  const mainHtml = useMemo(() => htmlFor(config.format), [config, order, paper, storeName]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((p) => ({ ...p, [key]: value }));
  const applyPreset = (patch: Partial<ReceiptConfig>) => setForm((p) => toForm({ ...toConfig(p), ...patch }));
  const setReg = (i: number, patch: Partial<ReceiptRegistration>) =>
    setForm((p) => ({ ...p, registrations: p.registrations.map((r, idx) => (idx === i ? { ...r, ...patch } : r)) }));

  const save = async () => {
    setSaving(true);
    try {
      const res = await storeApi.update(store.id, { settings: { receipt: config } });
      success('Bill format saved', 'New bills at this store will print in this format');
      if (res.data?.store) onSaved(res.data.store);
      setForm(toForm(config));
    } catch (err) {
      showError('Could not save bill format', getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggle = (key: 'showTaxSummary' | 'showAmountInWords' | 'showCashier' | 'showPayMode', label: string) => (
    <label className="flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-300">
      <input type="checkbox" checked={form[key]} onChange={(e) => set(key, e.target.checked)} /> {label}
    </label>
  );

  return (
    <Card>
      <CardHeader
        title="Bill format"
        description="How the bill prints at this store. Pick a layout, fill in your business details, and check the live sample."
      />
      <CardContent>
        {/* 1. Layout choice with live samples */}
        <div role="radiogroup" aria-label="Bill layout" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {RECEIPT_FORMATS.map((f) => {
            const active = config.format === f.value;
            return (
              <button
                key={f.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => set('format', f.value)}
                className={`text-left rounded-2xl border-2 p-3 transition-colors ${active ? 'border-primary-500 bg-primary-500/5' : 'border-neutral-200 dark:border-neutral-700 hover:border-neutral-300'}`}
              >
                <div className="h-[250px] overflow-hidden flex justify-center">
                  <ReceiptPreview html={htmlFor(f.value)} widthMm={paper} scale={paper === 80 ? 0.62 : 0.8} maxHeight={400} />
                </div>
                <div className="mt-3 flex items-start gap-2">
                  <span className={`mt-0.5 h-4 w-4 rounded-full flex items-center justify-center border ${active ? 'bg-primary-500 border-primary-500 text-white' : 'border-neutral-300'}`}>
                    {active && <Check className="h-3 w-3" />}
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-neutral-900 dark:text-white">{f.label}</span>
                    <span className="block text-xs text-neutral-500">{f.description}</span>
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-8">
          {/* 2. Details */}
          <div className="space-y-5 min-w-0">
            <div>
              <p className="text-xs font-medium text-neutral-500 mb-2">Quick presets</p>
              <div className="flex flex-wrap gap-2">
                {PRESETS.map((p) => (
                  <Button key={p.id} type="button" variant="outline" size="sm" onClick={() => applyPreset(p.patch)} title={p.hint}>
                    {p.label}
                  </Button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="Business name on bill" value={form.businessName} onChange={(e) => set('businessName', e.target.value)} placeholder={storeName} maxLength={100} />
              <Input label="Outlet / counter title" value={form.outletTitle} onChange={(e) => set('outletTitle', e.target.value)} placeholder="e.g. Convenience Cafe" maxLength={80} />
              <div className="sm:col-span-2">
                <label htmlFor="bill-address" className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Address (up to 4 lines)</label>
                <textarea id="bill-address" rows={3} value={form.addressText} onChange={(e) => set('addressText', e.target.value)}
                  placeholder={'Ernakulam, Cochin-18'}
                  className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-sm text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500" />
              </div>
              <Input label="Phone" value={form.phone} onChange={(e) => set('phone', e.target.value)} maxLength={30} />
              <Input label="Product column title" value={form.itemLabel} onChange={(e) => set('itemLabel', e.target.value)} helperText='e.g. "Item" or "Dish"' maxLength={12} />
            </div>

            <div>
              <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">Registration numbers (GSTIN, FSSAI, VAT no…)</p>
              <div className="space-y-2">
                {form.registrations.map((r, i) => (
                  <div key={i} className="grid grid-cols-[8rem_1fr_auto] gap-2 items-center">
                    <Input aria-label="Label" placeholder="GSTIN" value={r.label} maxLength={20} onChange={(e) => setReg(i, { label: e.target.value })} />
                    <Input aria-label="Number" placeholder="32AAATL1070D2ZA" value={r.value} maxLength={40} onChange={(e) => setReg(i, { value: e.target.value })} />
                    <Button type="button" variant="ghost" size="sm" aria-label="Remove number" onClick={() => set('registrations', form.registrations.filter((_, idx) => idx !== i))}>
                      <Trash2 className="h-4 w-4 text-error-500" />
                    </Button>
                  </div>
                ))}
                {form.registrations.length < 4 && (
                  <Button type="button" variant="outline" size="sm" leftIcon={<Plus className="h-4 w-4" />}
                    onClick={() => set('registrations', [...form.registrations, { label: '', value: '' }])}>
                    Add number
                  </Button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select label="Tax on the bill" value={form.taxSplit} onChange={(e) => set('taxSplit', e.target.value as 'none' | 'half')}>
                <option value="none">One tax line</option>
                <option value="half">Split in two equal parts (e.g. SGST + CGST)</option>
              </Select>
              {form.taxSplit === 'none' ? (
                <Input label="Tax line name" value={form.taxLabel} onChange={(e) => set('taxLabel', e.target.value)} maxLength={12} />
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Input label="First part" value={form.taxLabelA} onChange={(e) => set('taxLabelA', e.target.value)} maxLength={12} />
                  <Input label="Second part" value={form.taxLabelB} onChange={(e) => set('taxLabelB', e.target.value)} maxLength={12} />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {toggle('showTaxSummary', 'Tax summary table')}
              {toggle('showAmountInWords', 'Amount in words')}
              {toggle('showCashier', 'Show cashier name')}
              {toggle('showPayMode', 'Show payment mode')}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(['headerText', 'footerText'] as const).map((k) => (
                <div key={k}>
                  <label htmlFor={`bill-${k}`} className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    {k === 'headerText' ? 'Extra header lines' : 'Footer message'}
                  </label>
                  <textarea id={`bill-${k}`} rows={3} maxLength={300} value={form[k]} onChange={(e) => set(k, e.target.value)}
                    placeholder={k === 'footerText' ? 'Thank you! Visit again.' : ''}
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-sm text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500" />
                </div>
              ))}
            </div>
          </div>

          {/* 3. Live sample */}
          <div className="lg:sticky lg:top-20 self-start">
            <div className="flex items-center justify-between mb-2">
              <p className="flex items-center gap-1.5 text-sm font-medium text-neutral-700 dark:text-neutral-300"><ReceiptIcon className="h-4 w-4" /> Final print</p>
              <div className="inline-flex rounded-lg border border-neutral-200 dark:border-neutral-700 overflow-hidden text-xs" role="group" aria-label="Paper width">
                {([80, 58] as const).map((w) => (
                  <button key={w} type="button" aria-pressed={paper === w} onClick={() => setPaper(w)}
                    className={`px-2.5 py-1 ${paper === w ? 'bg-primary-500 text-white' : 'bg-white dark:bg-neutral-800 text-neutral-600'}`}>
                    {w} mm
                  </button>
                ))}
              </div>
            </div>
            <label className="mb-2 flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400">
              <input type="checkbox" checked={previewInclusive} onChange={(e) => setPreviewInclusive(e.target.checked)} />
              Preview with tax-inclusive prices
            </label>
            <ReceiptPreview html={mainHtml} widthMm={paper} />
            <p className="mt-2 text-xs text-neutral-500 max-w-[20rem]">
              Sample data in {currency}. The cashier name, amounts and bill numbers come from each real sale; paper width and printer are chosen on the POS terminal.
            </p>
          </div>
        </div>

        {!readOnly && (
          <div className="mt-6 flex items-center justify-end gap-3 border-t border-neutral-200 dark:border-neutral-700 pt-4">
            {dirty && <span className="text-xs text-warning-600 mr-auto">Unsaved changes</span>}
            <Button variant="ghost" type="button" onClick={() => setForm(toForm(saved))} disabled={!dirty || saving}>Discard</Button>
            <Button type="button" onClick={save} isLoading={saving} disabled={!dirty}>Save bill format</Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
