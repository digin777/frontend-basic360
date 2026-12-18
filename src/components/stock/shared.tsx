'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { getErrorMessage } from '@/lib/api/index';
import { productApi } from '@/lib/api/products';
import { formatMoney } from '@/lib/currency';
import type { ProductListItem } from '@/types';

export const TH = 'px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500 whitespace-nowrap';
export const TD = 'px-4 py-2.5 tabular-nums';
export const money = (cents: number, currency: string) => formatMoney((cents / 100).toFixed(2), currency);
export const num = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 4 });
export const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '–');

const TONE: Record<string, BadgeVariant> = {
  draft: 'default', planned: 'default', pending_approval: 'warning', reviewing: 'warning', in_progress: 'info', approved: 'info', sent: 'info', shipped: 'info',
  partially_received: 'info', completed: 'success', received: 'success', closed: 'default', rejected: 'error', cancelled: 'error',
};
export const statusLabel = (s: string) => s.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
export function StatusBadge({ status }: { status: string }) {
  return <Badge variant={TONE[status] ?? 'default'} size="sm">{statusLabel(status)}</Badge>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="px-6 py-12 text-center text-sm text-neutral-500">{children}</div>;
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1 text-sm">
      <dt className="text-neutral-500">{label}</dt>
      <dd className="text-right font-medium text-neutral-900 dark:text-white">{children}</dd>
    </div>
  );
}

/** Runs an action, shows its error as a toast, and tells the caller whether it worked. */
export function useAction() {
  const { error: showError, success } = useToast();
  const [busy, setBusy] = useState(false);
  const run = async <T,>(fn: () => Promise<T>, done?: string): Promise<T | null> => {
    setBusy(true);
    try {
      const r = await fn();
      if (done) success(done);
      return r;
    } catch (err) {
      showError('That did not work', getErrorMessage(err));
      return null;
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

/** Asks for a reason (rejecting, cancelling) before going ahead. */
export function ReasonDialog({ open, title, label, confirmLabel, busy, onClose, onConfirm }: {
  open: boolean; title: string; label: string; confirmLabel: string; busy: boolean; onClose: () => void; onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  useEffect(() => { if (open) setReason(''); }, [open]);
  return (
    <Modal isOpen={open} onClose={busy ? () => undefined : onClose} title={title} size="sm"
      footer={<><Button variant="ghost" onClick={onClose} disabled={busy}>Back</Button><Button variant="danger" isLoading={busy} disabled={!reason.trim()} onClick={() => onConfirm(reason.trim())}>{confirmLabel}</Button></>}>
      <Input label={label} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} autoFocus />
    </Modal>
  );
}

/** Type to find a product by name, SKU or barcode. Only the 12 best matches are listed. */
export function ProductPicker({ currency, onPick, placeholder = 'Search a product…' }: { currency?: string; onPick: (p: ProductListItem) => void; placeholder?: string }) {
  const [text, setText] = useState('');
  const [found, setFound] = useState<ProductListItem[]>([]);
  const seq = useRef(0);
  useEffect(() => {
    if (text.trim().length < 2) { setFound([]); return; }
    const mine = ++seq.current;
    const t = setTimeout(async () => {
      try {
        const res = await productApi.getAll({ search: text.trim(), limit: 12, isActive: true, ...(currency ? { currency } : {}) });
        if (mine === seq.current) setFound(res.data?.data ?? []);
      } catch { if (mine === seq.current) setFound([]); }
    }, 250);
    return () => clearTimeout(t);
  }, [text, currency]);
  return (
    <div className="relative">
      <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label="Find a product" />
      {found.length > 0 && (
        <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-neutral-200 bg-white shadow-lg dark:border-neutral-700 dark:bg-neutral-800" role="listbox">
          {found.map((p) => (
            <li key={p.id}>
              <button type="button" role="option" aria-selected={false} className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-neutral-50 dark:hover:bg-neutral-700"
                onClick={() => { onPick(p); setText(''); setFound([]); }}>
                <span className="truncate">{p.name}</span><span className="shrink-0 text-xs text-neutral-500">{p.sku ?? ''}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Pager({ total, offset, limit, onOffset }: { total: number; offset: number; limit: number; onOffset: (o: number) => void }) {
  if (total <= limit) return null;
  const from = offset + 1, to = Math.min(offset + limit, total);
  return (
    <div className="flex items-center justify-between border-t border-neutral-200 px-4 py-3 text-sm text-neutral-500 dark:border-neutral-700">
      <span>{from}–{to} of {total}</span>
      <span className="flex gap-2">
        <Button size="sm" variant="outline" disabled={offset === 0} onClick={() => onOffset(Math.max(0, offset - limit))}>Previous</Button>
        <Button size="sm" variant="outline" disabled={to >= total} onClick={() => onOffset(offset + limit)}>Next</Button>
      </span>
    </div>
  );
}
