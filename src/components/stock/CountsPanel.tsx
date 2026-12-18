'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { TableSkeleton } from '@/components/ui/Loading';
import { useToast } from '@/components/ui/Toast';
import { useCan } from '@/context/PermissionsContext';
import { useStoreCurrency } from '@/context/StoreContext';
import { getErrorMessage } from '@/lib/api/index';
import { stockControlApi, type CountDetail, type CountHead } from '@/lib/api/stockControl';
import type { ProductListItem } from '@/types';
import { Empty, Pager, ProductPicker, ReasonDialog, Row, StatusBadge, TD, TH, money, num, statusLabel, useAction, when } from './shared';

const PAGE = 20;

function NewCount({ storeId, currency, onClose, onSaved }: { storeId: string; currency: string; onClose: () => void; onSaved: (d: CountDetail) => void }) {
  const { busy, run } = useAction();
  const [scope, setScope] = useState<'all' | 'product'>('all');
  const [products, setProducts] = useState<ProductListItem[]>([]);
  const [blind, setBlind] = useState(false);
  const [notes, setNotes] = useState('');
  const start = async () => {
    const d = await run(() => stockControlApi.counts.create(storeId, {
      type: scope === 'all' ? 'full' : 'spot', scope, blind, notes: notes.trim() || null, ...(scope === 'product' ? { productIds: products.map((p) => p.id) } : {}),
    }), 'Count started');
    if (d?.data) onSaved(d.data);
  };
  return (
    <Modal isOpen onClose={busy ? () => undefined : onClose} title="Start a stock count" size="lg"
      footer={<><Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={() => void start()} isLoading={busy} disabled={scope === 'product' && !products.length}>Start counting</Button></>}>
      <div className="space-y-4">
        <Select label="What to count" value={scope} onChange={(e) => setScope(e.target.value as 'all' | 'product')}>
          <option value="all">Everything stocked here</option><option value="product">Chosen products only</option>
        </Select>
        {scope === 'product' && (
          <div className="space-y-2">
            <ProductPicker currency={currency} onPick={(p) => setProducts((ps) => ps.some((x) => x.id === p.id) ? ps : [...ps, p])} />
            <ul className="flex flex-wrap gap-2">{products.map((p) => (
              <li key={p.id} className="inline-flex items-center gap-2 rounded-full bg-neutral-100 px-3 py-1 text-xs dark:bg-neutral-800">{p.name}
                <button type="button" aria-label={`Remove ${p.name}`} onClick={() => setProducts((ps) => ps.filter((x) => x.id !== p.id))}>×</button></li>))}</ul>
          </div>
        )}
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={blind} onChange={(e) => setBlind(e.target.checked)} />
          <span><span className="font-medium">Blind count</span><span className="block text-xs text-neutral-500">Counters are not shown what the system expects, so they count what is really there.</span></span></label>
        <Input label="Notes (optional)" value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
        <p className="text-xs text-neutral-500">The system quantity is recorded now. Sales made while you count are kept: finishing the count corrects only the difference.</p>
      </div>
    </Modal>
  );
}

function Detail({ storeId, id, currency, onClose, onChanged }: { storeId: string; id: string; currency: string; onClose: () => void; onChanged: () => void }) {
  const canCount = useCan('stock.count');
  const canApprove = useCan('stock.approve');
  const { busy, run } = useAction();
  const { error: showError } = useToast();
  const [d, setD] = useState<CountDetail | null>(null);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [skip, setSkip] = useState<Set<string>>(new Set());
  const [cancelling, setCancelling] = useState(false);
  useEffect(() => { void stockControlApi.counts.get(storeId, id).then((r) => setD(r.data ?? null)).catch((e) => { showError('Could not load it', getErrorMessage(e)); onClose(); }); }, [storeId, id, showError, onClose]);
  const act = async (fn: () => Promise<{ data?: CountDetail | null }>, done: string) => { const r = await run(fn, done); if (r?.data) { setD(r.data); setTyped({}); onChanged(); } return r; };
  if (!d) return <Modal isOpen onClose={onClose} title="Stock count" size="xl"><TableSkeleton rows={4} /></Modal>;
  const counting = (d.status === 'planned' || d.status === 'in_progress') && canCount;
  const entries = Object.entries(typed).filter(([, v]) => v.trim() !== '' && Number.isFinite(Number(v)) && Number(v) >= 0).map(([itemId, v]) => ({ itemId, quantity: Number(v), recount: d.items.find((i) => i.id === itemId)?.firstCount != null }));
  const showVariance = d.items.some((i) => i.varianceQuantity !== null);
  return (
    <Modal isOpen onClose={onClose} title={`Count ${d.number}`} size="xl"
      footer={(
        <div className="flex w-full flex-wrap justify-end gap-2">
          {['planned', 'in_progress', 'reviewing'].includes(d.status) && (canCount || canApprove) && <Button variant="danger" size="sm" disabled={busy} onClick={() => setCancelling(true)}>Cancel count</Button>}
          {counting && <Button variant="outline" size="sm" disabled={!entries.length} isLoading={busy} onClick={() => void act(() => stockControlApi.counts.enter(storeId, id, entries), 'Counts saved')}>Save counts{entries.length ? ` (${entries.length})` : ''}</Button>}
          {counting && <Button size="sm" isLoading={busy} disabled={d.itemsCounted === 0 || entries.length > 0} onClick={async () => {
            const r = await run(() => stockControlApi.counts.submit(storeId, id), 'Sent for review');
            if (r?.data) { setD(r.data); onChanged(); }
          }}>Finish counting</Button>}
          {d.status === 'reviewing' && canApprove && <><Button variant="outline" size="sm" isLoading={busy} onClick={() => void act(() => stockControlApi.counts.reopen(storeId, id), 'Sent back for recounting')}>Send back</Button>
            <Button size="sm" isLoading={busy} onClick={() => void act(() => stockControlApi.counts.complete(storeId, id, [...skip]), 'Stock corrected')}>Approve and correct stock</Button></>}
          <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
        </div>
      )}>
      <div className="space-y-4">
        <dl><Row label="Status"><StatusBadge status={d.status} /></Row><Row label="Progress">{d.itemsCounted} of {d.itemsToCount} lots counted</Row>
          {showVariance && <Row label="Difference">{d.underCount} short · {d.overCount} over · {money(d.varianceValueInCents, currency)}</Row>}
          {d.adjustmentNumber && <Row label="Correction">{d.adjustmentNumber}</Row>}{d.blind && <Row label="Mode">Blind count</Row>}</dl>
        <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-700">
          <table className="w-full text-sm">
            <thead><tr><th className={TH}>Product</th><th className={TH}>Lot</th>{showVariance || !d.blind ? <th className={`${TH} text-right`}>System</th> : null}<th className={`${TH} text-right`}>Counted</th>
              {showVariance && <th className={`${TH} text-right`}>Difference</th>}{d.status === 'reviewing' && canApprove && <th className={TH}>Leave out</th>}</tr></thead>
            <tbody>{d.items.map((l) => (
              <tr key={l.id} className="border-t border-neutral-100 dark:border-neutral-800">
                <td className={TD}>{l.name}</td><td className={TD}>{l.lotNumber ?? '–'}</td>
                {showVariance || !d.blind ? <td className={`${TD} text-right`}>{l.systemQuantity === null ? '–' : num(l.systemQuantity)}</td> : null}
                <td className={`${TD} text-right`}>{counting ? (
                  <input aria-label={`Count for ${l.name} ${l.lotNumber ?? ''}`} inputMode="decimal" className="w-24 rounded-lg border border-neutral-300 px-2 py-1 text-right dark:border-neutral-600 dark:bg-neutral-800"
                    placeholder={l.finalCount === null ? '' : String(l.finalCount)} value={typed[l.id] ?? ''} onChange={(e) => setTyped((t) => ({ ...t, [l.id]: e.target.value }))} />
                ) : l.finalCount === null ? '–' : num(l.finalCount)}</td>
                {showVariance && <td className={`${TD} text-right ${l.varianceQuantity ? (l.varianceQuantity < 0 ? 'text-error-600' : 'text-success-600') : ''}`}>{l.varianceQuantity === null ? '–' : `${l.varianceQuantity > 0 ? '+' : ''}${num(l.varianceQuantity)}`}{l.significant ? ' ⚠' : ''}</td>}
                {d.status === 'reviewing' && canApprove && <td className={TD}><input type="checkbox" aria-label={`Leave out ${l.name}`} checked={skip.has(l.id)} onChange={(e) => setSkip((s) => { const n = new Set(s); if (e.target.checked) n.add(l.id); else n.delete(l.id); return n; })} /></td>}
              </tr>))}</tbody>
          </table>
        </div>
        {counting && <p className="text-xs text-neutral-500">Type what you counted and save. To change a lot you already counted, enter the new number: it replaces the earlier count.</p>}
      </div>
      <ReasonDialog open={cancelling} title="Cancel this count" label="Why is it being cancelled?" confirmLabel="Cancel count" busy={busy} onClose={() => setCancelling(false)}
        onConfirm={async (reason) => { const r = await act(() => stockControlApi.counts.cancel(storeId, id, reason), 'Count cancelled'); if (r) setCancelling(false); }} />
    </Modal>
  );
}

export function CountsPanel({ storeId }: { storeId: string }) {
  const currency = useStoreCurrency();
  const canCount = useCan('stock.count');
  const { error: showError } = useToast();
  const [status, setStatus] = useState('');
  const [offset, setOffset] = useState(0);
  const [rows, setRows] = useState<CountHead[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await stockControlApi.counts.list(storeId, { status: status || undefined, limit: PAGE, offset }); setRows(r.data?.counts ?? []); setTotal(r.data?.total ?? 0); }
    catch (e) { showError('Could not load counts', getErrorMessage(e)); } finally { setLoading(false); }
  }, [storeId, status, offset, showError]);
  useEffect(() => { void load(); }, [load]);
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-neutral-200 px-6 py-4 dark:border-neutral-700">
        <div className="w-48"><Select label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setOffset(0); }}>
          <option value="">All</option>{['in_progress', 'reviewing', 'completed', 'cancelled'].map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}</Select></div>
        {canCount && <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>Start a count</Button>}
      </div>
      {loading ? <div className="p-6"><TableSkeleton rows={5} /></div> : rows.length === 0 ? <Empty>No counts yet. Start one to compare the shelves with the system.</Empty> : (
        <div className="overflow-x-auto"><table className="w-full text-sm">
          <thead><tr><th className={TH}>Number</th><th className={TH}>Scope</th><th className={`${TH} text-right`}>Counted</th><th className={`${TH} text-right`}>Short / over</th><th className={`${TH} text-right`}>Difference</th><th className={TH}>Status</th><th className={TH}>Started</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id} className="cursor-pointer border-t border-neutral-100 hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-800/50" onClick={() => setOpen(r.id)}>
              <td className={TD}><button type="button" className="font-medium text-primary-600 hover:underline" onClick={(e) => { e.stopPropagation(); setOpen(r.id); }}>{r.number}</button></td>
              <td className={TD}>{r.scope === 'all' ? 'Everything' : statusLabel(r.scope)}</td><td className={`${TD} text-right`}>{r.itemsCounted}/{r.itemsToCount}</td>
              <td className={`${TD} text-right`}>{r.underCount} / {r.overCount}</td><td className={`${TD} text-right`}>{money(r.varianceValueInCents, currency)}</td>
              <td className={TD}><StatusBadge status={r.status} /></td><td className={TD}>{when(r.createdAt)}</td>
            </tr>))}</tbody></table></div>
      )}
      <Pager total={total} offset={offset} limit={PAGE} onOffset={setOffset} />
      {creating && <NewCount storeId={storeId} currency={currency} onClose={() => setCreating(false)} onSaved={(d) => { setCreating(false); setOpen(d.id); void load(); }} />}
      {open && <Detail storeId={storeId} id={open} currency={currency} onClose={() => setOpen(null)} onChanged={() => void load()} />}
    </div>
  );
}
