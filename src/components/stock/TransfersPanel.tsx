'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { TableSkeleton } from '@/components/ui/Loading';
import { useToast } from '@/components/ui/Toast';
import { useCan } from '@/context/PermissionsContext';
import { useStoreCurrency } from '@/context/StoreContext';
import { getErrorMessage } from '@/lib/api/index';
import { storeApi } from '@/lib/api/stores';
import { stockControlApi, type TransferDetail, type TransferHead } from '@/lib/api/stockControl';
import { Empty, Pager, ProductPicker, ReasonDialog, Row, StatusBadge, TD, TH, money, num, statusLabel, useAction, when } from './shared';

const PAGE = 20;
interface Line { productId: string; name: string; quantity: string }

function NewTransfer({ storeId, currency, onClose, onSaved }: { storeId: string; currency: string; onClose: () => void; onSaved: (d: TransferDetail) => void }) {
  const canApprove = useCan('stock.approve');
  const { error: showError } = useToast();
  const { busy, run } = useAction();
  const [stores, setStores] = useState<Array<{ id: string; name: string }>>([]);
  const [dest, setDest] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  useEffect(() => { void storeApi.getAll({ limit: 100, isActive: true }).then((r) => setStores((r.data?.data ?? []).filter((s) => s.id !== storeId))).catch((e) => showError('Could not load stores', getErrorMessage(e))); }, [storeId, showError]);
  const q = lines.map((l) => Number(l.quantity));
  const ready = !!dest && lines.length > 0 && q.every((n) => Number.isFinite(n) && n > 0);
  const save = async (submit: boolean) => {
    const d = await run(() => stockControlApi.transfers.create(storeId, { destStoreId: dest, notes: notes.trim() || null, submit, items: lines.map((l, i) => ({ productId: l.productId, quantity: q[i] })) }),
      submit ? (canApprove ? 'Transfer approved' : 'Sent for approval') : 'Draft saved');
    if (d?.data) onSaved(d.data);
  };
  return (
    <Modal isOpen onClose={busy ? () => undefined : onClose} title="New transfer" size="lg"
      footer={<><Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button><Button variant="outline" disabled={!ready} isLoading={busy} onClick={() => void save(false)}>Save draft</Button>
        <Button disabled={!ready} isLoading={busy} onClick={() => void save(true)}>{canApprove ? 'Approve' : 'Send for approval'}</Button></>}>
      <div className="space-y-4">
        <Select label="Send to" value={dest} onChange={(e) => setDest(e.target.value)} helperText="Only stores that sell in the same currency can receive these products.">
          <option value="">Choose a store…</option>{stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
        <ProductPicker currency={currency} onPick={(p) => setLines((ls) => ls.some((l) => l.productId === p.id) ? ls : [...ls, { productId: p.id, name: p.name, quantity: '' }])} />
        {lines.length > 0 && (
          <ul className="divide-y divide-neutral-100 rounded-xl border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-700">
            {lines.map((l, i) => (
              <li key={l.productId} className="flex items-center justify-between gap-3 px-3 py-2 text-sm"><span className="truncate">{l.name}</span>
                <span className="flex items-center gap-2"><input aria-label={`Quantity of ${l.name}`} inputMode="decimal" placeholder="Qty" className="w-24 rounded-lg border border-neutral-300 px-2 py-1 text-right dark:border-neutral-600 dark:bg-neutral-800"
                  value={l.quantity} onChange={(e) => setLines((ls) => ls.map((x, n) => (n === i ? { ...x, quantity: e.target.value } : x)))} />
                  <button type="button" aria-label={`Remove ${l.name}`} className="text-neutral-400 hover:text-error-600" onClick={() => setLines((ls) => ls.filter((_, n) => n !== i))}><Trash2 className="h-4 w-4" /></button></span></li>))}
          </ul>
        )}
        <Input label="Notes (optional)" value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
        <p className="text-xs text-neutral-500">Stock leaves this store when the transfer is shipped, soonest-expiring lots first.</p>
      </div>
    </Modal>
  );
}

function Detail({ storeId, id, currency, onClose, onChanged }: { storeId: string; id: string; currency: string; onClose: () => void; onChanged: () => void }) {
  const canTransfer = useCan('stock.transfer');
  const canApprove = useCan('stock.approve');
  const { busy, run } = useAction();
  const { error: showError } = useToast();
  const [d, setD] = useState<TransferDetail | null>(null);
  const [asking, setAsking] = useState<null | 'reject' | 'cancel'>(null);
  const [recv, setRecv] = useState<Record<string, { received: string; damaged: string }>>({});
  const [carrier, setCarrier] = useState('');
  useEffect(() => { void stockControlApi.transfers.get(storeId, id).then((r) => setD(r.data ?? null)).catch((e) => { showError('Could not load it', getErrorMessage(e)); onClose(); }); }, [storeId, id, showError, onClose]);
  const act = async (fn: () => Promise<{ data?: TransferDetail | null }>, done: string) => { const r = await run(fn, done); if (r?.data) { setD(r.data); onChanged(); } return r; };
  if (!d) return <Modal isOpen onClose={onClose} title="Transfer" size="xl"><TableSkeleton rows={4} /></Modal>;
  const out = d.direction === 'out';
  const receiving = !out && d.status === 'shipped' && canTransfer;
  const fill = (l: TransferDetail['items'][number]) => recv[l.id] ?? { received: String(l.shipped), damaged: '' };
  const lines = d.items.map((l) => ({ l, r: fill(l) }));
  const valid = lines.every(({ l, r }) => { const a = Number(r.received), b = Number(r.damaged || 0); return Number.isFinite(a) && Number.isFinite(b) && a >= 0 && b >= 0 && a + b <= l.shipped; });
  return (
    <Modal isOpen onClose={onClose} title={`Transfer ${d.number}`} size="xl"
      footer={(
        <div className="flex w-full flex-wrap items-center justify-end gap-2">
          {out && ['draft', 'pending_approval', 'approved'].includes(d.status) && canTransfer && <Button variant="danger" size="sm" disabled={busy} onClick={() => setAsking('cancel')}>Cancel transfer</Button>}
          {out && d.status === 'draft' && canTransfer && <Button size="sm" isLoading={busy} onClick={() => void act(() => stockControlApi.transfers.submit(storeId, id), canApprove ? 'Transfer approved' : 'Sent for approval')}>{canApprove ? 'Approve' : 'Send for approval'}</Button>}
          {out && d.status === 'pending_approval' && canApprove && <><Button variant="danger" size="sm" disabled={busy} onClick={() => setAsking('reject')}>Reject</Button><Button size="sm" isLoading={busy} onClick={() => void act(() => stockControlApi.transfers.approve(storeId, id), 'Transfer approved')}>Approve</Button></>}
          {out && d.status === 'approved' && canTransfer && <><input aria-label="Carrier" placeholder="Carrier (optional)" className="w-40 rounded-lg border border-neutral-300 px-2 py-1 text-sm dark:border-neutral-600 dark:bg-neutral-800" value={carrier} onChange={(e) => setCarrier(e.target.value)} />
            <Button size="sm" isLoading={busy} onClick={() => void act(() => stockControlApi.transfers.ship(storeId, id, carrier.trim() ? { carrier: carrier.trim() } : {}), 'Shipped: stock has left this store')}>Ship now</Button></>}
          {receiving && <Button size="sm" isLoading={busy} disabled={!valid} onClick={() => void act(() => stockControlApi.transfers.receive(storeId, id, { lines: lines.map(({ l, r }) => ({ itemId: l.id, received: Number(r.received), ...(r.damaged ? { damaged: Number(r.damaged) } : {}) })) }), 'Received into stock')}>Receive into stock</Button>}
          <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
        </div>
      )}>
      <div className="space-y-4">
        <dl><Row label="Status"><StatusBadge status={d.status} /></Row><Row label="From">{d.source.name}</Row><Row label="To">{d.dest.name}</Row><Row label="Value">{money(d.valueInCents, currency)}</Row>
          {d.carrier && <Row label="Carrier">{d.carrier}</Row>}{d.shippedAt && <Row label="Shipped">{when(d.shippedAt)}</Row>}{d.receivedAt && <Row label="Received">{when(d.receivedAt)}</Row>}
          {d.rejectionReason && <Row label="Rejected">{d.rejectionReason}</Row>}{d.hasVariance && <Row label="Difference">{d.varianceNotes ?? 'Quantities differ from what was sent'}</Row>}</dl>
        <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-700">
          <table className="w-full text-sm"><thead><tr><th className={TH}>Product</th><th className={TH}>Lot</th><th className={`${TH} text-right`}>{d.status === 'shipped' || d.status === 'received' ? 'Sent' : 'Requested'}</th>
            {(receiving || d.status === 'received') && <><th className={`${TH} text-right`}>Received</th><th className={`${TH} text-right`}>Damaged</th></>}</tr></thead>
            <tbody>{d.items.map((l) => {
              const r = fill(l);
              return (
                <tr key={l.id} className="border-t border-neutral-100 dark:border-neutral-800"><td className={TD}>{l.name}</td><td className={TD}>{l.lotNumber ?? '–'}</td>
                  <td className={`${TD} text-right`}>{num(d.status === 'shipped' || d.status === 'received' ? l.shipped : l.requested)}</td>
                  {receiving && <><td className={`${TD} text-right`}><input aria-label={`Received ${l.name} ${l.lotNumber ?? ''}`} inputMode="decimal" className="w-20 rounded-lg border border-neutral-300 px-2 py-1 text-right dark:border-neutral-600 dark:bg-neutral-800" value={r.received} onChange={(e) => setRecv((x) => ({ ...x, [l.id]: { ...r, received: e.target.value } }))} /></td>
                    <td className={`${TD} text-right`}><input aria-label={`Damaged ${l.name} ${l.lotNumber ?? ''}`} inputMode="decimal" className="w-20 rounded-lg border border-neutral-300 px-2 py-1 text-right dark:border-neutral-600 dark:bg-neutral-800" value={r.damaged} onChange={(e) => setRecv((x) => ({ ...x, [l.id]: { ...r, damaged: e.target.value } }))} /></td></>}
                  {d.status === 'received' && <><td className={`${TD} text-right`}>{num(l.received)}</td><td className={`${TD} text-right`}>{num(l.damaged)}</td></>}</tr>);
            })}</tbody></table>
        </div>
        {receiving && !valid && <p className="text-xs text-warning-600">Received plus damaged cannot be more than was sent.</p>}
        {receiving && <p className="text-xs text-neutral-500">Count what actually arrived. Damaged items are not added to stock.</p>}
      </div>
      <ReasonDialog open={asking !== null} title={asking === 'reject' ? 'Reject transfer' : 'Cancel transfer'} label={asking === 'reject' ? 'Why is it being rejected?' : 'Why is it being cancelled?'}
        confirmLabel={asking === 'reject' ? 'Reject' : 'Cancel transfer'} busy={busy} onClose={() => setAsking(null)}
        onConfirm={async (reason) => { const r = await act(() => (asking === 'reject' ? stockControlApi.transfers.reject(storeId, id, reason) : stockControlApi.transfers.cancel(storeId, id, reason)), asking === 'reject' ? 'Transfer rejected' : 'Transfer cancelled'); if (r) setAsking(null); }} />
    </Modal>
  );
}

export function TransfersPanel({ storeId }: { storeId: string }) {
  const currency = useStoreCurrency();
  const canTransfer = useCan('stock.transfer');
  const { error: showError } = useToast();
  const [direction, setDirection] = useState<'' | 'in' | 'out'>('');
  const [offset, setOffset] = useState(0);
  const [rows, setRows] = useState<TransferHead[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await stockControlApi.transfers.list(storeId, { direction: direction || undefined, limit: PAGE, offset }); setRows(r.data?.transfers ?? []); setTotal(r.data?.total ?? 0); }
    catch (e) { showError('Could not load transfers', getErrorMessage(e)); } finally { setLoading(false); }
  }, [storeId, direction, offset, showError]);
  useEffect(() => { void load(); }, [load]);
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-neutral-200 px-6 py-4 dark:border-neutral-700">
        <div className="w-48"><Select label="Show" value={direction} onChange={(e) => { setDirection(e.target.value as '' | 'in' | 'out'); setOffset(0); }}>
          <option value="">All</option><option value="out">Sent from here</option><option value="in">Coming here</option></Select></div>
        {canTransfer && <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>New transfer</Button>}
      </div>
      {loading ? <div className="p-6"><TableSkeleton rows={5} /></div> : rows.length === 0 ? <Empty>No transfers yet. Move stock between your stores from here.</Empty> : (
        <div className="overflow-x-auto"><table className="w-full text-sm">
          <thead><tr><th className={TH}>Number</th><th className={TH}>Direction</th><th className={TH}>From → To</th><th className={`${TH} text-right`}>Lines</th><th className={`${TH} text-right`}>Value</th><th className={TH}>Status</th><th className={TH}>Created</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id} className="cursor-pointer border-t border-neutral-100 hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-800/50" onClick={() => setOpen(r.id)}>
              <td className={TD}><button type="button" className="font-medium text-primary-600 hover:underline" onClick={(e) => { e.stopPropagation(); setOpen(r.id); }}>{r.number}</button></td>
              <td className={TD}>{r.direction === 'out' ? 'Out' : 'In'}</td><td className={TD}>{r.source.name} → {r.dest.name}</td><td className={`${TD} text-right`}>{r.itemCount}</td>
              <td className={`${TD} text-right`}>{money(r.valueInCents, currency)}</td><td className={TD}><StatusBadge status={r.status} />{r.hasVariance && <span className="ml-2 text-xs text-warning-600">difference</span>}</td><td className={TD}>{when(r.createdAt)}</td>
            </tr>))}</tbody></table></div>
      )}
      <Pager total={total} offset={offset} limit={PAGE} onOffset={setOffset} />
      {creating && <NewTransfer storeId={storeId} currency={currency} onClose={() => setCreating(false)} onSaved={(d) => { setCreating(false); setOpen(d.id); void load(); }} />}
      {open && <Detail storeId={storeId} id={open} currency={currency} onClose={() => setOpen(null)} onChanged={() => void load()} />}
    </div>
  );
}
