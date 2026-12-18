'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { TableSkeleton } from '@/components/ui/Loading';
import { useToast } from '@/components/ui/Toast';
import { useCan } from '@/context/PermissionsContext';
import { getErrorMessage } from '@/lib/api/index';
import { supplierApi } from '@/lib/api/suppliers';
import { purchaseOrdersApi, type PoDetail, type PoHead } from '@/lib/api/purchaseOrders';
import { Empty, Pager, ProductPicker, ReasonDialog, Row, StatusBadge, TD, TH, money, num, statusLabel, useAction, when } from '@/components/stock/shared';

const PAGE = 20;
const STATUSES = ['draft', 'pending_approval', 'approved', 'sent', 'partially_received', 'received', 'closed', 'cancelled'];
interface Line { productId: string; name: string; quantity: string; cost: string; tax: string }
const newRequestId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `req-${Date.now()}-${Math.random().toString(36).slice(2)}`);

function Editor({ storeId, currency, order, onClose, onSaved }: { storeId: string; currency: string; order: PoDetail | null; onClose: () => void; onSaved: (d: PoDetail) => void }) {
  const canApprove = useCan('purchasing.approve');
  const { error: showError } = useToast();
  const { busy, run } = useAction();
  const [suppliers, setSuppliers] = useState<Array<{ id: string; name: string }>>([]);
  const [supplierId, setSupplierId] = useState(order?.supplier.id ?? '');
  const [expected, setExpected] = useState(order?.expectedDeliveryDate ?? '');
  const [reference, setReference] = useState(order?.referenceNumber ?? '');
  const [notes, setNotes] = useState(order?.notes ?? '');
  const [shipping, setShipping] = useState(order ? (order.shippingInCents / 100).toFixed(2) : '');
  const [lines, setLines] = useState<Line[]>(order?.items.map((i) => ({ productId: i.productId, name: i.name, quantity: String(i.ordered), cost: (i.unitCostInCents / 100).toFixed(2), tax: i.taxPercent ? String(i.taxPercent) : '' })) ?? []);
  useEffect(() => { void supplierApi.getAll({ isActive: true, limit: 100 }).then((r) => setSuppliers((r.data?.data ?? []).map((s) => ({ id: s.id, name: s.name })))).catch((e) => showError('Could not load suppliers', getErrorMessage(e))); }, [showError]);
  const parsed = lines.map((l) => ({ q: Number(l.quantity), c: Number(l.cost), t: l.tax.trim() === '' ? 0 : Number(l.tax) }));
  const ok = !!supplierId && lines.length > 0 && parsed.every((p) => p.q > 0 && Number.isFinite(p.q) && p.c >= 0 && Number.isFinite(p.c) && p.t >= 0 && p.t <= 100) && (shipping.trim() === '' || Number(shipping) >= 0);
  const total = useMemo(() => parsed.reduce((a, p) => { const sub = Math.round(p.q * Math.round(p.c * 100)); return a + sub + Math.round((sub * (p.t || 0)) / 100); }, 0) + (shipping.trim() ? Math.round(Number(shipping) * 100) : 0), [parsed, shipping]);
  const save = async (submit: boolean) => {
    const body = {
      supplierId, expectedDeliveryDate: expected || null, referenceNumber: reference.trim() || null, notes: notes.trim() || null, shippingInCents: shipping.trim() ? Math.round(Number(shipping) * 100) : 0, submit,
      items: lines.map((l, i) => ({ productId: l.productId, quantity: parsed[i].q, unitCostInCents: Math.round(parsed[i].c * 100), ...(parsed[i].t ? { taxPercent: parsed[i].t } : {}) })),
    };
    const d = await run(() => (order ? purchaseOrdersApi.update(storeId, order.id, body) : purchaseOrdersApi.create(storeId, body)), submit ? (canApprove ? 'Order approved' : 'Sent for approval') : 'Draft saved');
    if (d?.data) onSaved(d.data);
  };
  const set = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, n) => (n === i ? { ...l, ...patch } : l)));
  const cell = 'rounded-lg border border-neutral-300 px-2 py-1 text-right dark:border-neutral-600 dark:bg-neutral-800';
  return (
    <Modal isOpen onClose={busy ? () => undefined : onClose} title={order ? `Edit ${order.number}` : 'New purchase order'} size="xl"
      footer={<><span className="mr-auto self-center text-sm text-neutral-500">Total <strong className="text-neutral-900 dark:text-white">{money(total, currency)}</strong></span><Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant="outline" disabled={!ok} isLoading={busy} onClick={() => void save(false)}>Save draft</Button><Button disabled={!ok} isLoading={busy} onClick={() => void save(true)}>{canApprove ? 'Approve' : 'Send for approval'}</Button></>}>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label="Supplier" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}><option value="">Choose a supplier…</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
          <Input label="Expected delivery" type="date" value={expected} onChange={(e) => setExpected(e.target.value)} />
          <Input label="Supplier reference (optional)" value={reference} maxLength={100} onChange={(e) => setReference(e.target.value)} />
          <Input label={`Shipping (${currency}, optional)`} inputMode="decimal" value={shipping} onChange={(e) => setShipping(e.target.value)} />
        </div>
        <ProductPicker onPick={(p) => setLines((ls) => ls.some((l) => l.productId === p.id) ? ls : [...ls, { productId: p.id, name: p.name, quantity: '', cost: p.costPrice ? Number(p.costPrice).toFixed(2) : '', tax: '' }])} placeholder="Add a product…" />
        {lines.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-700">
            <table className="w-full text-sm"><thead><tr><th className={TH}>Product</th><th className={`${TH} text-right`}>Qty</th><th className={`${TH} text-right`}>Unit cost</th><th className={`${TH} text-right`}>Tax %</th><th className={TH} /></tr></thead>
              <tbody>{lines.map((l, i) => (
                <tr key={l.productId} className="border-t border-neutral-100 dark:border-neutral-800"><td className={TD}>{l.name}</td>
                  <td className={`${TD} text-right`}><input aria-label={`Quantity of ${l.name}`} inputMode="decimal" className={`w-20 ${cell}`} value={l.quantity} onChange={(e) => set(i, { quantity: e.target.value })} /></td>
                  <td className={`${TD} text-right`}><input aria-label={`Unit cost of ${l.name}`} inputMode="decimal" className={`w-24 ${cell}`} value={l.cost} onChange={(e) => set(i, { cost: e.target.value })} /></td>
                  <td className={`${TD} text-right`}><input aria-label={`Tax percent for ${l.name}`} inputMode="decimal" className={`w-16 ${cell}`} value={l.tax} onChange={(e) => set(i, { tax: e.target.value })} /></td>
                  <td className={TD}><button type="button" aria-label={`Remove ${l.name}`} className="text-neutral-400 hover:text-error-600" onClick={() => setLines((ls) => ls.filter((_, n) => n !== i))}><Trash2 className="h-4 w-4" /></button></td></tr>))}</tbody></table>
          </div>
        )}
        <Input label="Notes for the supplier (optional)" value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
      </div>
    </Modal>
  );
}

function Receive({ storeId, order, onClose, onDone }: { storeId: string; order: PoDetail; onClose: () => void; onDone: (d: PoDetail) => void }) {
  const { busy, run } = useAction();
  const [requestId] = useState(newRequestId); // one id per open dialog: pressing the button twice cannot add the delivery twice
  const open = order.items.filter((i) => i.outstanding > 0 || i.ordered > i.received);
  const [vals, setVals] = useState<Record<string, { qty: string; lot: string; expiry: string; rej: string }>>(() => Object.fromEntries(open.map((i) => [i.id, { qty: String(i.outstanding), lot: '', expiry: '', rej: '' }])));
  const [over, setOver] = useState(false);
  const rows = open.map((i) => ({ i, v: vals[i.id] }));
  const any = rows.some(({ v }) => Number(v.qty) > 0 || Number(v.rej) > 0);
  const bad = rows.some(({ v }) => !Number.isFinite(Number(v.qty || 0)) || Number(v.qty || 0) < 0 || !Number.isFinite(Number(v.rej || 0)) || Number(v.rej || 0) < 0);
  const exceeds = rows.some(({ i, v }) => Number(v.qty) > i.outstanding);
  const set = (id: string, patch: Partial<{ qty: string; lot: string; expiry: string; rej: string }>) => setVals((x) => ({ ...x, [id]: { ...x[id], ...patch } }));
  const inp = 'rounded-lg border border-neutral-300 px-2 py-1 dark:border-neutral-600 dark:bg-neutral-800';
  const go = async () => {
    const d = await run(() => purchaseOrdersApi.receive(storeId, order.id, {
      requestId, acceptOver: over,
      lines: rows.filter(({ v }) => Number(v.qty) > 0 || Number(v.rej) > 0).map(({ i, v }) => ({ itemId: i.id, quantity: Number(v.qty || 0), ...(Number(v.rej) > 0 ? { rejected: Number(v.rej) } : {}), ...(v.lot.trim() ? { lotNumber: v.lot.trim() } : {}), ...(v.expiry ? { expirationDate: v.expiry } : {}) })),
    }), 'Delivery added to stock');
    if (d?.data) onDone(d.data);
  };
  return (
    <Modal isOpen onClose={busy ? () => undefined : onClose} title={`Receive delivery for ${order.number}`} size="xl"
      footer={<><Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={() => void go()} isLoading={busy} disabled={!any || bad || (exceeds && !over)}>Add to stock</Button></>}>
      <div className="space-y-4">
        <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-700">
          <table className="w-full text-sm"><thead><tr><th className={TH}>Product</th><th className={`${TH} text-right`}>Still expected</th><th className={`${TH} text-right`}>Arrived</th><th className={`${TH} text-right`}>Rejected</th><th className={TH}>Lot</th><th className={TH}>Expiry</th></tr></thead>
            <tbody>{rows.map(({ i, v }) => (
              <tr key={i.id} className="border-t border-neutral-100 dark:border-neutral-800"><td className={TD}>{i.name}</td><td className={`${TD} text-right`}>{num(i.outstanding)}</td>
                <td className={`${TD} text-right`}><input aria-label={`Arrived ${i.name}`} inputMode="decimal" className={`w-20 text-right ${inp}`} value={v.qty} onChange={(e) => set(i.id, { qty: e.target.value })} /></td>
                <td className={`${TD} text-right`}><input aria-label={`Rejected ${i.name}`} inputMode="decimal" className={`w-16 text-right ${inp}`} value={v.rej} onChange={(e) => set(i.id, { rej: e.target.value })} /></td>
                <td className={TD}><input aria-label={`Lot for ${i.name}`} placeholder="Auto" className={`w-28 ${inp}`} value={v.lot} onChange={(e) => set(i.id, { lot: e.target.value })} /></td>
                <td className={TD}><input type="date" aria-label={`Expiry for ${i.name}`} className={inp} value={v.expiry} onChange={(e) => set(i.id, { expiry: e.target.value })} /></td></tr>))}</tbody></table>
        </div>
        {exceeds && <label className="flex items-center gap-2 text-sm text-warning-700"><input type="checkbox" checked={over} onChange={(e) => setOver(e.target.checked)} />More arrived than was ordered. Tick to accept the extra.</label>}
        <p className="text-xs text-neutral-500">Products that expire need an expiry date. Rejected items are recorded but not added to stock. Pressing the button twice will not add the delivery twice.</p>
      </div>
    </Modal>
  );
}

function Detail({ storeId, id, currency, onClose, onChanged }: { storeId: string; id: string; currency: string; onClose: () => void; onChanged: () => void }) {
  const canCreate = useCan('purchasing.create');
  const canApprove = useCan('purchasing.approve');
  const canReceive = useCan('purchasing.receive');
  const { busy, run } = useAction();
  const { error: showError } = useToast();
  const [d, setD] = useState<PoDetail | null>(null);
  const [mode, setMode] = useState<null | 'edit' | 'receive' | 'reject' | 'cancel' | 'close'>(null);
  useEffect(() => { void purchaseOrdersApi.get(storeId, id).then((r) => setD(r.data ?? null)).catch((e) => { showError('Could not load it', getErrorMessage(e)); onClose(); }); }, [storeId, id, showError, onClose]);
  const act = async (fn: () => Promise<{ data?: PoDetail | null }>, done: string) => { const r = await run(fn, done); if (r?.data) { setD(r.data); onChanged(); } return r; };
  if (!d) return <Modal isOpen onClose={onClose} title="Purchase order" size="xl"><TableSkeleton rows={4} /></Modal>;
  if (mode === 'edit') return <Editor storeId={storeId} currency={d.currency} order={d} onClose={() => setMode(null)} onSaved={(x) => { setD(x); setMode(null); onChanged(); }} />;
  if (mode === 'receive') return <Receive storeId={storeId} order={d} onClose={() => setMode(null)} onDone={(x) => { setD(x); setMode(null); onChanged(); }} />;
  const receivable = ['approved', 'sent', 'partially_received'].includes(d.status);
  const cur = d.currency; // orders are priced in the company's base currency
  return (
    <Modal isOpen onClose={onClose} title={`Purchase order ${d.number}`} size="xl"
      footer={(
        <div className="flex w-full flex-wrap justify-end gap-2">
          {['draft', 'pending_approval', 'approved', 'sent'].includes(d.status) && canCreate && <Button variant="danger" size="sm" disabled={busy} onClick={() => setMode('cancel')}>Cancel order</Button>}
          {d.status === 'draft' && canCreate && <><Button variant="outline" size="sm" onClick={() => setMode('edit')}>Edit</Button><Button size="sm" isLoading={busy} onClick={() => void act(() => purchaseOrdersApi.submit(storeId, id), canApprove ? 'Order approved' : 'Sent for approval')}>{canApprove ? 'Approve' : 'Send for approval'}</Button></>}
          {d.status === 'pending_approval' && canApprove && <><Button variant="danger" size="sm" disabled={busy} onClick={() => setMode('reject')}>Reject</Button><Button size="sm" isLoading={busy} onClick={() => void act(() => purchaseOrdersApi.approve(storeId, id), 'Order approved')}>Approve</Button></>}
          {d.status === 'approved' && canCreate && <Button size="sm" isLoading={busy} onClick={() => void act(() => purchaseOrdersApi.send(storeId, id, 'manual'), 'Marked as sent to the supplier')}>Mark as sent</Button>}
          {receivable && canReceive && <Button size="sm" onClick={() => setMode('receive')}>Receive delivery</Button>}
          {['partially_received', 'received'].includes(d.status) && canReceive && <Button variant="outline" size="sm" disabled={busy} onClick={() => setMode('close')}>Close order</Button>}
          <Button variant="ghost" size="sm" onClick={onClose}>Close window</Button>
        </div>
      )}>
      <div className="space-y-4">
        <dl><Row label="Status"><StatusBadge status={d.status} /></Row><Row label="Supplier">{d.supplier.name}</Row>{d.referenceNumber && <Row label="Supplier reference">{d.referenceNumber}</Row>}
          {d.expectedDeliveryDate && <Row label="Expected">{d.expectedDeliveryDate}</Row>}<Row label="Created">{when(d.createdAt)}{d.createdBy ? ` · ${d.createdBy.name}` : ''}</Row>
          {d.approvedBy && <Row label="Approved by">{d.approvedBy.name}</Row>}{d.rejectionReason && <Row label="Rejected">{d.rejectionReason}</Row>}{d.cancellationReason && <Row label="Cancelled">{d.cancellationReason}</Row>}
          <Row label="Subtotal">{money(d.subtotalInCents, cur)}</Row><Row label="Tax">{money(d.taxInCents, cur)}</Row><Row label="Shipping">{money(d.shippingInCents, cur)}</Row><Row label="Total">{money(d.totalInCents, cur)}</Row>
          {d.finalTotals && <Row label="Final total (what arrived)">{money(d.finalTotals.totalInCents, cur)}</Row>}</dl>
        <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-700">
          <table className="w-full text-sm"><thead><tr><th className={TH}>Product</th><th className={`${TH} text-right`}>Ordered</th><th className={`${TH} text-right`}>Received</th><th className={`${TH} text-right`}>Unit cost</th><th className={`${TH} text-right`}>Total</th><th className={TH}>Status</th></tr></thead>
            <tbody>{d.items.map((l) => (
              <tr key={l.id} className="border-t border-neutral-100 dark:border-neutral-800"><td className={TD}>{l.name}</td><td className={`${TD} text-right`}>{num(l.ordered)}</td><td className={`${TD} text-right`}>{num(l.received)}{l.rejected > 0 ? ` (+${num(l.rejected)} rejected)` : ''}</td>
                <td className={`${TD} text-right`}>{money(l.unitCostInCents, cur)}</td><td className={`${TD} text-right`}>{money(l.totalInCents, cur)}</td><td className={TD}>{statusLabel(l.status)}</td></tr>))}</tbody></table>
        </div>
        {d.receipts.length > 0 && (
          <div><h3 className="mb-1 text-sm font-semibold">Deliveries</h3>
            <ul className="space-y-1 text-sm text-neutral-600 dark:text-neutral-300">{d.receipts.map((r, n) => <li key={r.requestId ?? n}>{when(r.at)} · {r.by.name}: {r.lines.map((x) => `${num(x.quantity)} × ${x.name}`).join(', ')}</li>)}</ul></div>
        )}
      </div>
      <ReasonDialog open={mode === 'reject' || mode === 'cancel'} title={mode === 'reject' ? 'Reject order' : 'Cancel order'} label={mode === 'reject' ? 'Why is it being rejected?' : 'Why is it being cancelled?'}
        confirmLabel={mode === 'reject' ? 'Reject' : 'Cancel order'} busy={busy} onClose={() => setMode(null)}
        onConfirm={async (reason) => { const r = await act(() => (mode === 'reject' ? purchaseOrdersApi.reject(storeId, id, reason) : purchaseOrdersApi.cancel(storeId, id, reason)), mode === 'reject' ? 'Order sent back to draft' : 'Order cancelled'); if (r) setMode(null); }} />
      <Modal isOpen={mode === 'close'} onClose={() => setMode(null)} title="Close this order?" size="sm"
        footer={<><Button variant="ghost" onClick={() => setMode(null)} disabled={busy}>Back</Button><Button isLoading={busy} onClick={async () => { const r = await act(() => purchaseOrdersApi.close(storeId, id), 'Order closed'); if (r) setMode(null); }}>Close order</Button></>}>
        <p className="text-sm text-neutral-600 dark:text-neutral-300">Anything that has not arrived is cancelled and no more deliveries are accepted. The final total follows what was actually received.</p>
      </Modal>
    </Modal>
  );
}

export function PurchasingView({ storeId, currency }: { storeId: string; currency: string }) {
  const canCreate = useCan('purchasing.create');
  const { error: showError } = useToast();
  const [status, setStatus] = useState('');
  const [offset, setOffset] = useState(0);
  const [rows, setRows] = useState<PoHead[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await purchaseOrdersApi.list(storeId, { status: status || undefined, limit: PAGE, offset }); setRows(r.data?.orders ?? []); setTotal(r.data?.total ?? 0); }
    catch (e) { showError('Could not load purchase orders', getErrorMessage(e)); } finally { setLoading(false); }
  }, [storeId, status, offset, showError]);
  useEffect(() => { void load(); }, [load]);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Purchases</h1>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">Order stock from suppliers, get it approved, and add each delivery to stock when it arrives.</p>
      </div>
      <Card padding="none">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-neutral-200 px-6 py-4 dark:border-neutral-700">
          <div className="w-52"><Select label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setOffset(0); }}><option value="">All</option>{STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}</Select></div>
          {canCreate && <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>New purchase order</Button>}
        </div>
        <CardContent className="p-0">
          {loading ? <div className="p-6"><TableSkeleton rows={5} /></div> : rows.length === 0 ? <Empty>No purchase orders yet.</Empty> : (
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead><tr><th className={TH}>Number</th><th className={TH}>Supplier</th><th className={`${TH} text-right`}>Lines</th><th className={`${TH} text-right`}>Total</th><th className={TH}>Expected</th><th className={TH}>Status</th><th className={TH}>Created</th></tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.id} className="cursor-pointer border-t border-neutral-100 hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-800/50" onClick={() => setOpen(r.id)}>
                  <td className={TD}><button type="button" className="font-medium text-primary-600 hover:underline" onClick={(e) => { e.stopPropagation(); setOpen(r.id); }}>{r.number}</button></td>
                  <td className={TD}>{r.supplier.name}</td><td className={`${TD} text-right`}>{r.itemCount}</td><td className={`${TD} text-right`}>{money(r.totalInCents, r.currency)}</td>
                  <td className={TD}>{r.expectedDeliveryDate ?? '–'}</td><td className={TD}><StatusBadge status={r.status} /></td><td className={TD}>{when(r.createdAt)}</td></tr>))}</tbody></table></div>
          )}
          <Pager total={total} offset={offset} limit={PAGE} onOffset={setOffset} />
        </CardContent>
      </Card>
      {creating && <Editor storeId={storeId} currency={currency} order={null} onClose={() => setCreating(false)} onSaved={(d) => { setCreating(false); setOpen(d.id); void load(); }} />}
      {open && <Detail storeId={storeId} id={open} currency={currency} onClose={() => setOpen(null)} onChanged={() => void load()} />}
    </div>
  );
}
