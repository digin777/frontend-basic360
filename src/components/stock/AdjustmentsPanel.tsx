'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { TableSkeleton } from '@/components/ui/Loading';
import { useCan } from '@/context/PermissionsContext';
import { useStoreCurrency } from '@/context/StoreContext';
import { getErrorMessage } from '@/lib/api/index';
import { useToast } from '@/components/ui/Toast';
import { ADJUSTMENT_TYPES, stockControlApi, type AdjustmentDetail, type AdjustmentHead, type AdjustmentType } from '@/lib/api/stockControl';
import { Empty, Pager, ProductPicker, ReasonDialog, Row, StatusBadge, TD, TH, money, num, statusLabel, useAction, when } from './shared';

const TYPE_HINT: Record<AdjustmentType, string> = {
  shrinkage: 'Stock went missing (counts down)', damage: 'Broken or spoiled (counts down)', expired: 'Past its date (counts down)', theft: 'Stolen (counts down)',
  write_off: 'Removed from the books (counts down)', donation: 'Given away (counts down)', found: 'Stock turned up (counts up)', correction: 'Fix a wrong number (up or down)',
};
const DOWN_ONLY = new Set<AdjustmentType>(['shrinkage', 'damage', 'expired', 'theft', 'write_off', 'donation']);
const PAGE = 20;

interface Draft { productId: string; name: string; quantityChange: string; lotNumber: string; expirationDate: string; unitCost: string }

function NewAdjustment({ storeId, currency, onClose, onSaved }: { storeId: string; currency: string; onClose: () => void; onSaved: (d: AdjustmentDetail) => void }) {
  const canApprove = useCan('stock.approve');
  const { busy, run } = useAction();
  const [type, setType] = useState<AdjustmentType>('shrinkage');
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<Draft[]>([]);
  const down = DOWN_ONLY.has(type);
  const up = type === 'found';
  const parsed = lines.map((l) => Number(l.quantityChange));
  const problem = !reason.trim() ? 'Say why' : !lines.length ? 'Add a product' : parsed.some((n) => !Number.isFinite(n) || n === 0) ? 'Enter a quantity on every line'
    : down && parsed.some((n) => n > 0) ? 'This type can only take stock away' : up && parsed.some((n) => n < 0) ? 'Found stock can only add' : null;
  const save = async (submit: boolean) => {
    const d = await run(() => stockControlApi.adjustments.create(storeId, {
      type, reason: reason.trim(), notes: notes.trim() || null, submit,
      items: lines.map((l, i) => ({
        productId: l.productId, quantityChange: parsed[i], lotNumber: l.lotNumber.trim() || null, expirationDate: l.expirationDate || null,
        ...(l.unitCost.trim() ? { unitCostInCents: Math.round(Number(l.unitCost) * 100) } : {}),
      })),
    }), submit ? (canApprove ? 'Adjustment applied' : 'Sent for approval') : 'Draft saved');
    if (d?.data) onSaved(d.data);
  };
  const set = (i: number, patch: Partial<Draft>) => setLines((ls) => ls.map((l, n) => (n === i ? { ...l, ...patch } : l)));
  return (
    <Modal isOpen onClose={busy ? () => undefined : onClose} title="New stock adjustment" size="xl"
      footer={<><Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button><Button variant="outline" onClick={() => void save(false)} disabled={!!problem} isLoading={busy}>Save draft</Button>
        <Button onClick={() => void save(true)} disabled={!!problem} isLoading={busy}>{canApprove ? 'Apply now' : 'Send for approval'}</Button></>}>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label="Type" value={type} onChange={(e) => setType(e.target.value as AdjustmentType)} helperText={TYPE_HINT[type]}>
            {ADJUSTMENT_TYPES.map((t) => <option key={t} value={t}>{statusLabel(t)}</option>)}
          </Select>
          <Input label="Reason" value={reason} maxLength={255} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Dropped tray of milk" />
        </div>
        <Input label="Notes (optional)" value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
        <ProductPicker currency={currency} onPick={(p) => setLines((ls) => ls.some((l) => l.productId === p.id && !l.lotNumber) ? ls : [...ls, { productId: p.id, name: p.name, quantityChange: '', lotNumber: '', expirationDate: '', unitCost: '' }])} />
        {lines.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-700">
            <table className="w-full text-sm">
              <thead><tr><th className={TH}>Product</th><th className={TH}>{down ? 'Remove' : up ? 'Add' : 'Change (+/−)'}</th><th className={TH}>Lot (optional)</th>{(up || type === 'correction') && <th className={TH}>Expiry</th>}<th className={TH} /></tr></thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr key={i} className="border-t border-neutral-100 dark:border-neutral-800">
                    <td className={TD}>{l.name}</td>
                    <td className={TD}><input aria-label={`Quantity for ${l.name}`} className="w-28 rounded-lg border border-neutral-300 px-2 py-1 dark:border-neutral-600 dark:bg-neutral-800" inputMode="decimal"
                      value={l.quantityChange} onChange={(e) => set(i, { quantityChange: down && e.target.value && !e.target.value.startsWith('-') ? `-${e.target.value}` : e.target.value })} placeholder={down ? 'e.g. 3' : 'e.g. 5'} /></td>
                    <td className={TD}><input aria-label={`Lot for ${l.name}`} className="w-32 rounded-lg border border-neutral-300 px-2 py-1 dark:border-neutral-600 dark:bg-neutral-800" value={l.lotNumber} onChange={(e) => set(i, { lotNumber: e.target.value })} /></td>
                    {(up || type === 'correction') && <td className={TD}><input type="date" aria-label={`Expiry for ${l.name}`} className="rounded-lg border border-neutral-300 px-2 py-1 dark:border-neutral-600 dark:bg-neutral-800" value={l.expirationDate} onChange={(e) => set(i, { expirationDate: e.target.value })} /></td>}
                    <td className={TD}><button type="button" aria-label={`Remove ${l.name}`} className="text-neutral-400 hover:text-error-600" onClick={() => setLines((ls) => ls.filter((_, n) => n !== i))}><Trash2 className="h-4 w-4" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {problem && lines.length > 0 && <p className="text-xs text-warning-600">{problem}</p>}
        {!canApprove && <p className="text-xs text-neutral-500">A manager approves this before stock changes (small adjustments may be allowed without approval).</p>}
      </div>
    </Modal>
  );
}

function Detail({ storeId, id, currency, onClose, onChanged }: { storeId: string; id: string; currency: string; onClose: () => void; onChanged: () => void }) {
  const canAdjust = useCan('stock.adjust');
  const canApprove = useCan('stock.approve');
  const { busy, run } = useAction();
  const { error: showError } = useToast();
  const [d, setD] = useState<AdjustmentDetail | null>(null);
  const [rejecting, setRejecting] = useState(false);
  useEffect(() => { void stockControlApi.adjustments.get(storeId, id).then((r) => setD(r.data ?? null)).catch((e) => { showError('Could not load it', getErrorMessage(e)); onClose(); }); }, [storeId, id, showError, onClose]);
  const act = async (fn: () => Promise<{ data?: AdjustmentDetail | null }>, done: string) => { const r = await run(fn, done); if (r?.data) { setD(r.data); onChanged(); } };
  return (
    <Modal isOpen onClose={onClose} title={d ? `Adjustment ${d.number}` : 'Adjustment'} size="xl"
      footer={d && (
        <div className="flex w-full flex-wrap justify-end gap-2">
          {d.status === 'draft' && canAdjust && <Button variant="danger" size="sm" isLoading={busy} onClick={async () => { if (await run(() => stockControlApi.adjustments.remove(storeId, id), 'Draft deleted')) { onChanged(); onClose(); } }}>Delete draft</Button>}
          {d.status === 'draft' && canAdjust && <Button size="sm" isLoading={busy} onClick={() => void act(() => stockControlApi.adjustments.submit(storeId, id), canApprove ? 'Adjustment applied' : 'Sent for approval')}>{canApprove ? 'Apply now' : 'Send for approval'}</Button>}
          {d.status === 'pending_approval' && canApprove && <><Button variant="danger" size="sm" disabled={busy} onClick={() => setRejecting(true)}>Reject</Button><Button size="sm" isLoading={busy} onClick={() => void act(() => stockControlApi.adjustments.approve(storeId, id), 'Adjustment applied')}>Approve and apply</Button></>}
          <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
        </div>
      )}>
      {!d ? <TableSkeleton rows={4} /> : (
        <div className="space-y-4">
          <dl><Row label="Status"><StatusBadge status={d.status} /></Row><Row label="Type">{statusLabel(d.type)}</Row><Row label="Reason">{d.reason}</Row>
            <Row label="Created">{when(d.createdAt)}{d.createdBy ? ` · ${d.createdBy.name}` : ''}</Row>
            {d.approvedBy && <Row label="Approved by">{d.approvedBy.name}</Row>}{d.rejectionReason && <Row label="Rejected">{d.rejectionReason}</Row>}
            <Row label="Value">{money(d.valueInCents, currency)}</Row></dl>
          <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-700">
            <table className="w-full text-sm"><thead><tr><th className={TH}>Product</th><th className={TH}>Lot</th><th className={`${TH} text-right`}>Before</th><th className={`${TH} text-right`}>Change</th><th className={`${TH} text-right`}>After</th><th className={`${TH} text-right`}>Value</th></tr></thead>
              <tbody>{d.items.map((l) => (
                <tr key={l.id} className="border-t border-neutral-100 dark:border-neutral-800">
                  <td className={TD}>{l.name}{l.newLot && <span className="ml-2 text-xs text-neutral-500">new lot</span>}</td><td className={TD}>{l.lotNumber ?? '–'}</td>
                  <td className={`${TD} text-right`}>{d.status === 'completed' ? num(l.quantityBefore) : '–'}</td>
                  <td className={`${TD} text-right ${l.quantityChange < 0 ? 'text-error-600' : 'text-success-600'}`}>{l.quantityChange > 0 ? '+' : ''}{num(l.quantityChange)}</td>
                  <td className={`${TD} text-right`}>{d.status === 'completed' ? num(l.quantityAfter) : '–'}</td><td className={`${TD} text-right`}>{money(l.valueInCents, currency)}</td>
                </tr>))}</tbody></table>
          </div>
        </div>
      )}
      <ReasonDialog open={rejecting} title="Reject adjustment" label="Why is it being rejected?" confirmLabel="Reject" busy={busy} onClose={() => setRejecting(false)}
        onConfirm={async (reason) => { await act(() => stockControlApi.adjustments.reject(storeId, id, reason), 'Adjustment rejected'); setRejecting(false); }} />
    </Modal>
  );
}

export function AdjustmentsPanel({ storeId }: { storeId: string }) {
  const currency = useStoreCurrency();
  const canAdjust = useCan('stock.adjust');
  const { error: showError } = useToast();
  const [status, setStatus] = useState('');
  const [offset, setOffset] = useState(0);
  const [rows, setRows] = useState<AdjustmentHead[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await stockControlApi.adjustments.list(storeId, { status: status || undefined, limit: PAGE, offset }); setRows(r.data?.adjustments ?? []); setTotal(r.data?.total ?? 0); }
    catch (e) { showError('Could not load adjustments', getErrorMessage(e)); } finally { setLoading(false); }
  }, [storeId, status, offset, showError]);
  useEffect(() => { void load(); }, [load]);
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-neutral-200 px-6 py-4 dark:border-neutral-700">
        <div className="w-48"><Select label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setOffset(0); }}>
          <option value="">All</option>{['draft', 'pending_approval', 'completed', 'rejected'].map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}</Select></div>
        {canAdjust && <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>New adjustment</Button>}
      </div>
      {loading ? <div className="p-6"><TableSkeleton rows={5} /></div> : rows.length === 0 ? <Empty>No adjustments yet. Use one to record damaged, expired or missing stock.</Empty> : (
        <div className="overflow-x-auto"><table className="w-full text-sm">
          <thead><tr><th className={TH}>Number</th><th className={TH}>Type</th><th className={TH}>Reason</th><th className={`${TH} text-right`}>Lines</th><th className={`${TH} text-right`}>Value</th><th className={TH}>Status</th><th className={TH}>Created</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id} className="cursor-pointer border-t border-neutral-100 hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-800/50" onClick={() => setOpen(r.id)}>
              <td className={TD}><button type="button" className="font-medium text-primary-600 hover:underline" onClick={(e) => { e.stopPropagation(); setOpen(r.id); }}>{r.number}</button></td>
              <td className={TD}>{statusLabel(r.type)}</td><td className={`${TD} max-w-xs truncate`}>{r.reason}</td><td className={`${TD} text-right`}>{r.itemCount}</td>
              <td className={`${TD} text-right`}>{money(r.valueInCents, currency)}</td><td className={TD}><StatusBadge status={r.status} /></td><td className={TD}>{when(r.createdAt)}</td>
            </tr>))}</tbody></table></div>
      )}
      <Pager total={total} offset={offset} limit={PAGE} onOffset={setOffset} />
      {creating && <NewAdjustment storeId={storeId} currency={currency} onClose={() => setCreating(false)} onSaved={(d) => { setCreating(false); setOpen(d.id); void load(); }} />}
      {open && <Detail storeId={storeId} id={open} currency={currency} onClose={() => setOpen(null)} onChanged={() => void load()} />}
    </div>
  );
}
