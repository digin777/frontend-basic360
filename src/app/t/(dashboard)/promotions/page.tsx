'use client';

import { useCallback, useEffect, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { TableSkeleton } from '@/components/ui/Loading';
import { Modal } from '@/components/ui/Modal';
import { ReadOnlyNotice } from '@/components/ui/ReadOnlyNotice';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { PromotionForm } from '@/components/promotions/PromotionForm';
import { promotionApi, type Promotion, type PromotionKind, type PromotionStatus, type PromotionUsage } from '@/lib/api/promotions';
import { storeApi } from '@/lib/api/stores';
import { getErrorMessage } from '@/lib/api/index';
import { formatMoney } from '@/lib/currency';
import { useCanManage } from '@/hooks/useCanManage';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { describePromotion, emptyForm, KIND_LABEL, STATUS_LABEL, toForm, toInput, type PromoForm } from '@/lib/promotions';
import { Search, Plus, Percent, Pencil, Trash2, Power, ListChecks, Ticket } from 'lucide-react';

const PAGE_SIZE = 20;
const STATUS_VARIANT: Record<PromotionStatus, 'success' | 'info' | 'default' | 'warning' | 'error'> = {
  active: 'success', scheduled: 'info', expired: 'default', used_up: 'warning', inactive: 'default',
};
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export default function PromotionsPage() {
  const canManage = useCanManage('promotions.manage');
  const { success, error: showError } = useToast();
  const [rows, setRows] = useState<Promotion[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState<PromotionStatus | ''>('');
  const [kind, setKind] = useState<PromotionKind | ''>('');
  const [search, setSearch] = useState('');
  const dSearch = useDebouncedValue(search, 300);

  const [editing, setEditing] = useState<Promotion | 'new' | null>(null);
  const [form, setForm] = useState<PromoForm>(emptyForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Promotion | null>(null);
  const [busy, setBusy] = useState(false);
  const [usageOf, setUsageOf] = useState<Promotion | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await promotionApi.list({ status: status || undefined, kind: kind || undefined, q: dSearch.trim() || undefined, limit: PAGE_SIZE, offset: page * PAGE_SIZE });
      setRows(r.data?.promotions ?? []); setTotal(r.data?.total ?? 0);
    } catch (e) {
      showError('Could not load promotions', getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [status, kind, dSearch, page, showError]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { setPage(0); }, [status, kind, dSearch]);

  const openCreate = () => { setForm(emptyForm()); setFormError(null); setEditing('new'); };
  const openEdit = (p: Promotion) => { setForm(toForm(p)); setFormError(null); setEditing(p); };

  const save = async () => {
    const r = toInput(form);
    if (!r.ok) { setFormError(r.error); return; }
    // The currency is the promotion's own: new ones start in the company default (the API picks), edits keep theirs.
    const input = editing !== 'new' && editing ? { ...r.input, currency: editing.currency } : r.input;
    setSaving(true); setFormError(null);
    try {
      if (editing === 'new') await promotionApi.create(input); else if (editing) await promotionApi.update(editing.id, input);
      success('Promotion saved', form.name.trim());
      setEditing(null); await load();
    } catch (e) {
      setFormError(getErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (p: Promotion) => {
    try {
      await promotionApi.setActive(p.id, !p.isActive);
      success(p.isActive ? 'Switched off' : 'Switched on', p.isActive ? `${p.name} stops applying at once. Sales already made are not changed.` : p.name);
      await load();
    } catch (e) { showError('Could not change it', getErrorMessage(e)); }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try { await promotionApi.remove(deleting.id); success('Promotion deleted', deleting.name); setDeleting(null); await load(); }
    catch (e) { showError('Could not delete it', getErrorMessage(e)); }
    finally { setBusy(false); }
  };

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const [couponOpen, setCouponOpen] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white">Promotions</h1>
          <p className="mt-1 text-neutral-600 dark:text-neutral-400">Discounts, deals and coupon codes that apply at the till</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" leftIcon={<Ticket className="h-4 w-4" />} onClick={() => setCouponOpen(true)}>Test a coupon</Button>
          {canManage && <Button leftIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>New promotion</Button>}
        </div>
      </div>

      {!canManage && <ReadOnlyNotice what="promotions" />}

      <Card>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1"><Input placeholder="Search by name or coupon code…" value={search} onChange={(e) => setSearch(e.target.value)} leftIcon={<Search className="h-5 w-5" />} aria-label="Search promotions" /></div>
            <Select value={status} onChange={(e) => setStatus(e.target.value as PromotionStatus | '')} aria-label="Filter by status">
              <option value="">Any status</option>
              {(Object.keys(STATUS_LABEL) as PromotionStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
            </Select>
            <Select value={kind} onChange={(e) => setKind(e.target.value as PromotionKind | '')} aria-label="Filter by kind">
              <option value="">Any kind</option>
              {(Object.keys(KIND_LABEL) as PromotionKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
            </Select>
          </div>
        </CardContent>
      </Card>

      {loading ? <TableSkeleton rows={5} columns={4} /> : rows.length === 0 ? (
        <Card><CardContent>
          <div className="py-10 text-center text-neutral-600 dark:text-neutral-400">
            <Percent className="mx-auto mb-3 h-10 w-10 opacity-40" />
            <p className="font-medium text-neutral-800 dark:text-neutral-200">{status || kind || dSearch ? 'No promotions match those filters' : 'No promotions yet'}</p>
            {!status && !kind && !dSearch && canManage && <p className="mt-1 text-sm">Create one to give a percentage off, an amount off, a buy-X-get-Y deal or a multi-buy price.</p>}
          </div>
        </CardContent></Card>
      ) : (
        <div className="space-y-3">
          {rows.map((p) => {
            const fmt = (c: number) => formatMoney(c / 100, p.currency);
            return (
              <Card key={p.id}><CardContent>
                <div className="flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-6">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold text-neutral-900 dark:text-white truncate">{p.name}</h2>
                      <Badge variant={STATUS_VARIANT[p.status]} size="sm">{STATUS_LABEL[p.status]}</Badge>
                      <Badge size="sm">{KIND_LABEL[p.kind]}</Badge>
                      {p.code && <Badge variant="info" size="sm">{p.code}</Badge>}
                    </div>
                    <p className="mt-1 text-sm text-neutral-700 dark:text-neutral-300">{describePromotion(p, fmt)}</p>
                    <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                      {when(p.startDate)} – {when(p.endDate)} · used {p.usageCount}{p.usageLimit ? ` of ${p.usageLimit}` : ''} time{p.usageCount === 1 ? '' : 's'} · {fmt(p.totalDiscountInCents ?? 0)} given
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" leftIcon={<ListChecks className="h-4 w-4" />} onClick={() => setUsageOf(p)}>Usage</Button>
                    {canManage && (
                      <>
                        <Button variant="outline" size="sm" leftIcon={<Power className="h-4 w-4" />} onClick={() => toggle(p)}>{p.isActive ? 'Switch off' : 'Switch on'}</Button>
                        <Button variant="outline" size="sm" leftIcon={<Pencil className="h-4 w-4" />} onClick={() => openEdit(p)}>Edit</Button>
                        <Button variant="outline" size="sm" leftIcon={<Trash2 className="h-4 w-4" />} onClick={() => setDeleting(p)} aria-label={`Delete ${p.name}`}>Delete</Button>
                      </>
                    )}
                  </div>
                </div>
              </CardContent></Card>
            );
          })}
          {pages > 1 && (
            <div className="flex items-center justify-between text-sm text-neutral-600 dark:text-neutral-400">
              <span>{total} promotions</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button>
                <span className="self-center">Page {page + 1} of {pages}</span>
                <Button variant="outline" size="sm" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</Button>
              </div>
            </div>
          )}
        </div>
      )}

      <Modal
        isOpen={editing !== null}
        onClose={() => !saving && setEditing(null)}
        title={editing === 'new' ? 'New promotion' : 'Edit promotion'}
        size="xl"
        footer={<div className="flex justify-end gap-3"><Button variant="outline" onClick={() => setEditing(null)} disabled={saving}>Cancel</Button><Button onClick={save} isLoading={saving}>Save</Button></div>}
      >
        <PromotionForm form={form} set={(patch) => setForm((f) => ({ ...f, ...patch }))} kindLocked={editing !== 'new' && !!editing && editing.usageCount > 0} errors={formError} />
      </Modal>

      <ConfirmDialog
        isOpen={!!deleting}
        title="Delete promotion?"
        description={<>This removes <strong>{deleting?.name}</strong>. A promotion that has been used on sales cannot be deleted — switch it off instead.</>}
        confirmLabel="Delete" destructive isLoading={busy} onConfirm={remove} onClose={() => setDeleting(null)}
      />

      {usageOf && <UsageDialog promotion={usageOf} onClose={() => setUsageOf(null)} />}
      {couponOpen && <CouponDialog onClose={() => setCouponOpen(false)} />}
    </div>
  );
}

function UsageDialog({ promotion, onClose }: { promotion: Promotion; onClose: () => void }) {
  const { error: showError } = useToast();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [data, setData] = useState<{ usages: PromotionUsage[]; total: number; totalDiscountInCents: number } | null>(null);
  const fmt = (c: number) => formatMoney(c / 100, promotion.currency);
  useEffect(() => {
    let alive = true;
    promotionApi.usages(promotion.id, { from: from || undefined, to: to || undefined, limit: 100 })
      .then((r) => { if (alive) setData(r.data ?? null); }).catch((e) => showError('Could not load usage', getErrorMessage(e)));
    return () => { alive = false; };
  }, [promotion.id, from, to, showError]);
  return (
    <Modal isOpen onClose={onClose} title={`Usage: ${promotion.name}`} size="lg">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Input label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <Input label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        {!data ? <p className="text-sm text-neutral-500">Loading…</p> : (
          <>
            <p className="text-sm text-neutral-700 dark:text-neutral-300">{data.total} use{data.total === 1 ? '' : 's'} · {fmt(data.totalDiscountInCents)} given away</p>
            {data.usages.length === 0 ? <p className="text-sm text-neutral-500">No uses in this period.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-neutral-500"><th className="py-2 pr-3 font-medium">When</th><th className="py-2 pr-3 font-medium">Sale</th><th className="py-2 pr-3 font-medium">Customer</th><th className="py-2 pr-3 font-medium text-right">Cart</th><th className="py-2 font-medium text-right">Discount</th></tr></thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                    {data.usages.map((u) => (
                      <tr key={u.id}><td className="py-2 pr-3 whitespace-nowrap">{when(u.usedAt)}</td><td className="py-2 pr-3">{u.transactionNumber ?? '—'}</td><td className="py-2 pr-3">{u.customerName ?? 'Guest'}</td><td className="py-2 pr-3 text-right">{fmt(u.cartValueInCents)}</td><td className="py-2 text-right">{fmt(u.discountInCents)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

function CouponDialog({ onClose }: { onClose: () => void }) {
  const { error: showError } = useToast();
  const [stores, setStores] = useState<Array<{ id: string; name: string }>>([]);
  const [storeId, setStoreId] = useState('');
  const [code, setCode] = useState('');
  const [cart, setCart] = useState('');
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    storeApi.getAll({ limit: 100, isActive: true }).then((r) => { const s = (r.data?.data ?? []).map((x) => ({ id: x.id, name: x.displayName || x.name })); setStores(s); setStoreId((id) => id || s[0]?.id || ''); }).catch(() => undefined);
  }, []);
  const check = async () => {
    setBusy(true); setResult(null);
    try {
      const cents = cart.trim() ? Math.round(Number(cart) * 100) : undefined;
      const r = await promotionApi.validate({ code: code.trim(), storeId, cartTotalInCents: cents !== undefined && Number.isFinite(cents) ? cents : undefined });
      const d = r.data;
      setResult(d?.valid ? { ok: true, text: `Valid: ${d.promotion.name}` } : { ok: false, text: d?.reason ?? 'Not valid' });
    } catch (e) { showError('Could not check the code', getErrorMessage(e)); }
    finally { setBusy(false); }
  };
  return (
    <Modal isOpen onClose={onClose} title="Test a coupon" description="See whether a code would work in a store right now." footer={<div className="flex justify-end gap-3"><Button variant="outline" onClick={onClose}>Close</Button><Button onClick={check} isLoading={busy} disabled={!code.trim() || !storeId}>Check</Button></div>}>
      <div className="space-y-3">
        <Select label="Store" value={storeId} onChange={(e) => setStoreId(e.target.value)}>{stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
        <Input label="Coupon code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
        <Input label="Cart total (optional)" inputMode="decimal" value={cart} onChange={(e) => setCart(e.target.value)} helperText="Also checks the minimum spend." />
        {result && <p role="status" className={`rounded-lg px-3 py-2 text-sm ${result.ok ? 'bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-300' : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'}`}>{result.text}</p>}
      </div>
    </Modal>
  );
}
