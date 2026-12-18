'use client';

import { use, useCallback, useEffect, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { TableSkeleton } from '@/components/ui/Loading';
import { overrideApi, type OverrideStatus, type OverrideSummary, type PriceOverride } from '@/lib/api/pricing';
import { getErrorMessage } from '@/lib/api/index';
import { formatMoney } from '@/lib/currency';
import { useStoreCurrency } from '@/context/StoreContext';
import { useCanManage } from '@/hooks/useCanManage';
import { Check, X, TicketPercent } from 'lucide-react';

const PAGE_SIZE = 25;
const STATUS_LABEL: Record<OverrideStatus, string> = { pending: 'Waiting', approved: 'Approved', rejected: 'Rejected', cancelled: 'Cancelled' };
const STATUS_VARIANT: Record<OverrideStatus, 'warning' | 'success' | 'error' | 'default'> = { pending: 'warning', approved: 'success', rejected: 'error', cancelled: 'default' };
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export default function PriceOverridesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: storeId } = use(params);
  const currency = useStoreCurrency();
  const fmt = useCallback((c: number) => formatMoney(c / 100, currency), [currency]);
  const canApprove = useCanManage('pricing.approve');
  const { success, error: showError } = useToast();
  const [rows, setRows] = useState<PriceOverride[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState<OverrideSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState<OverrideStatus | ''>('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [rejecting, setRejecting] = useState<PriceOverride | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await overrideApi.list(storeId, { status: status || undefined, from: from || undefined, to: to || undefined, limit: PAGE_SIZE, offset: page * PAGE_SIZE });
      setRows(r.data?.overrides ?? []); setTotal(r.data?.total ?? 0); setSummary(r.data?.summary ?? null);
    } catch (e) { showError('Could not load price changes', getErrorMessage(e)); }
    finally { setLoading(false); }
  }, [storeId, status, from, to, page, showError]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { setPage(0); }, [status, from, to]);

  const approve = async (o: PriceOverride) => {
    setBusy(true);
    try { await overrideApi.approve(storeId, o.id); success('Approved', `${o.product?.name ?? 'Product'} at ${fmt(o.newInCents)}. The cashier has 30 minutes to use it.`); await load(); }
    catch (e) { showError('Could not approve it', getErrorMessage(e)); await load(); }
    finally { setBusy(false); }
  };
  const reject = async () => {
    if (!rejecting) return;
    setBusy(true);
    try { await overrideApi.reject(storeId, rejecting.id, reason.trim() || undefined); success('Rejected', rejecting.number); setRejecting(null); setReason(''); await load(); }
    catch (e) { showError('Could not reject it', getErrorMessage(e)); }
    finally { setBusy(false); }
  };
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white">Price changes</h1>
        <p className="mt-1 text-neutral-600 dark:text-neutral-400">A cashier asks for a different price on a sale; a manager approves it here. An approved change can be used once, within 30 minutes.</p>
      </div>

      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[['Requests', String(summary.count)], ['Waiting', String(summary.pending)], ['Given away (approved cuts)', fmt(summary.cutInCents)], ['Added (approved increases)', fmt(summary.raisedInCents)]].map(([k, v]) => (
            <Card key={k}><CardContent><p className="text-xs text-neutral-500 dark:text-neutral-400">{k}</p><p className="mt-1 text-xl font-semibold text-neutral-900 dark:text-white">{v}</p></CardContent></Card>
          ))}
        </div>
      )}
      {summary && summary.topRequesters.length > 0 && (
        <p className="text-sm text-neutral-600 dark:text-neutral-400">Most requests: {summary.topRequesters.map((t) => `${t.name} (${t.count})`).join(', ')}</p>
      )}

      <Card><CardContent>
        <div className="grid sm:grid-cols-3 gap-3">
          <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value as OverrideStatus | '')}>
            <option value="">Any status</option>{(Object.keys(STATUS_LABEL) as OverrideStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </Select>
          <Input label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <Input label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      </CardContent></Card>

      {loading ? <TableSkeleton rows={5} columns={4} /> : rows.length === 0 ? (
        <Card><CardContent>
          <div className="py-10 text-center text-neutral-600 dark:text-neutral-400">
            <TicketPercent className="mx-auto mb-3 h-10 w-10 opacity-40" />
            <p className="font-medium text-neutral-800 dark:text-neutral-200">{status || from || to ? 'No price changes match those filters' : 'No price changes yet'}</p>
          </div>
        </CardContent></Card>
      ) : (
        <div className="space-y-3">
          {rows.map((o) => (
            <Card key={o.id}><CardContent>
              <div className="flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-6">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-neutral-900 dark:text-white truncate">{o.product?.name ?? 'Deleted product'}</h2>
                    <Badge variant={STATUS_VARIANT[o.status]} size="sm">{STATUS_LABEL[o.status]}</Badge>
                    {o.autoApproved && <Badge size="sm">Approved on the spot</Badge>}
                    {o.usedOnSale && <Badge variant="info" size="sm">Used on a sale</Badge>}
                  </div>
                  <p className="mt-1 text-sm text-neutral-700 dark:text-neutral-300">
                    <span className="line-through text-neutral-500">{fmt(o.originalInCents)}</span> → <strong>{fmt(o.newInCents)}</strong> ({o.differenceInCents < 0 ? '−' : '+'}{fmt(Math.abs(o.differenceInCents))}) · “{o.reason}”
                  </p>
                  <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                    {o.number} · asked by {o.requestedBy.name}, {when(o.requestedAt)}{o.decidedBy ? ` · ${o.status === 'rejected' ? 'rejected' : 'approved'} by ${o.decidedBy.name}${o.decidedAt ? `, ${when(o.decidedAt)}` : ''}` : ''}{o.rejectionReason ? ` · ${o.rejectionReason}` : ''}
                  </p>
                </div>
                {canApprove && o.status === 'pending' && (
                  <div className="flex gap-2">
                    <Button size="sm" leftIcon={<Check className="h-4 w-4" />} disabled={busy} onClick={() => approve(o)}>Approve</Button>
                    <Button size="sm" variant="outline" leftIcon={<X className="h-4 w-4" />} disabled={busy} onClick={() => { setReason(''); setRejecting(o); }}>Reject</Button>
                  </div>
                )}
              </div>
            </CardContent></Card>
          ))}
          {pages > 1 && (
            <div className="flex items-center justify-between text-sm text-neutral-600 dark:text-neutral-400">
              <span>{total} price changes</span>
              <div className="flex gap-2"><Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button><span className="self-center">Page {page + 1} of {pages}</span><Button variant="outline" size="sm" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</Button></div>
            </div>
          )}
        </div>
      )}

      <Modal isOpen={!!rejecting} onClose={() => !busy && setRejecting(null)} title="Reject this price change?" description={rejecting ? `${rejecting.product?.name ?? 'Product'}: ${fmt(rejecting.originalInCents)} → ${fmt(rejecting.newInCents)}` : undefined}
        footer={<div className="flex justify-end gap-3"><Button variant="outline" onClick={() => setRejecting(null)} disabled={busy}>Cancel</Button><Button onClick={reject} isLoading={busy}>Reject</Button></div>}>
        <Input label="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Shown to the cashier" />
      </Modal>
    </div>
  );
}
