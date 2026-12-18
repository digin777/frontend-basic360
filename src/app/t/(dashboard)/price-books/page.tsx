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
import { PriceBookForm } from '@/components/pricing/PriceBookForm';
import { PriceBookItemsDialog } from '@/components/pricing/PriceBookItemsDialog';
import { pricingApi, type PriceBook } from '@/lib/api/pricing';
import { getErrorMessage } from '@/lib/api/index';
import { useCanManage } from '@/hooks/useCanManage';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { TYPE_LABEL, describeAudience, describeWindow, emptyBookForm, toBookForm, toBookInput, type BookForm } from '@/lib/pricing';
import { Search, Plus, BookOpen, Pencil, Trash2, Power, ListChecks } from 'lucide-react';

const PAGE_SIZE = 20;

export default function PriceBooksPage() {
  const canManage = useCanManage('pricing.manage');
  const { success, error: showError } = useToast();
  const [rows, setRows] = useState<PriceBook[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState<'' | 'active' | 'inactive'>('');
  const [search, setSearch] = useState('');
  const dSearch = useDebouncedValue(search, 300);
  const [editing, setEditing] = useState<PriceBook | 'new' | null>(null);
  const [form, setForm] = useState<BookForm>(emptyBookForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<PriceBook | null>(null);
  const [busy, setBusy] = useState(false);
  const [pricesOf, setPricesOf] = useState<PriceBook | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await pricingApi.list({ status: status || undefined, q: dSearch.trim() || undefined, limit: PAGE_SIZE, offset: page * PAGE_SIZE });
      setRows(r.data?.priceBooks ?? []); setTotal(r.data?.total ?? 0);
    } catch (e) { showError('Could not load price books', getErrorMessage(e)); }
    finally { setLoading(false); }
  }, [status, dSearch, page, showError]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { setPage(0); }, [status, dSearch]);

  const openCreate = () => { setForm(emptyBookForm()); setFormError(null); setEditing('new'); };
  const openEdit = (b: PriceBook) => { setForm(toBookForm(b)); setFormError(null); setEditing(b); };
  const save = async () => {
    const r = toBookInput(form);
    if (!r.ok) { setFormError(r.error); return; }
    setSaving(true); setFormError(null);
    try {
      if (editing === 'new') await pricingApi.create(r.input); else if (editing) await pricingApi.update(editing.id, { ...r.input, currency: editing.currency });
      success('Price book saved', form.name.trim()); setEditing(null); await load();
    } catch (e) { setFormError(getErrorMessage(e)); }
    finally { setSaving(false); }
  };
  const toggle = async (b: PriceBook) => {
    try {
      await pricingApi.setActive(b.id, !b.isActive);
      success(b.isActive ? 'Switched off' : 'Switched on', b.isActive ? `${b.name} stops pricing at once. Sales already made are not changed.` : b.name);
      await load();
    } catch (e) { showError('Could not change it', getErrorMessage(e)); }
  };
  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try { await pricingApi.remove(deleting.id); success('Price book deleted', deleting.name); setDeleting(null); await load(); }
    catch (e) { showError('Could not delete it', getErrorMessage(e)); }
    finally { setBusy(false); }
  };
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white">Price books</h1>
          <p className="mt-1 text-neutral-600 dark:text-neutral-400">Different prices for wholesale, staff, VIPs, seasons or hours. Applied at the till when a customer is on the sale.</p>
        </div>
        {canManage && <Button leftIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>New price book</Button>}
      </div>

      {!canManage && <ReadOnlyNotice what="price books" />}

      <Card><CardContent>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1"><Input placeholder="Search by name or code…" value={search} onChange={(e) => setSearch(e.target.value)} leftIcon={<Search className="h-5 w-5" />} aria-label="Search price books" /></div>
          <Select value={status} onChange={(e) => setStatus(e.target.value as '' | 'active' | 'inactive')} aria-label="Filter by status">
            <option value="">Any status</option><option value="active">Switched on</option><option value="inactive">Switched off</option>
          </Select>
        </div>
      </CardContent></Card>

      {loading ? <TableSkeleton rows={5} columns={4} /> : rows.length === 0 ? (
        <Card><CardContent>
          <div className="py-10 text-center text-neutral-600 dark:text-neutral-400">
            <BookOpen className="mx-auto mb-3 h-10 w-10 opacity-40" />
            <p className="font-medium text-neutral-800 dark:text-neutral-200">{status || dSearch ? 'No price books match those filters' : 'No price books yet'}</p>
            {!status && !dSearch && canManage && <p className="mt-1 text-sm">Create one, then add the products or categories it prices.</p>}
          </div>
        </CardContent></Card>
      ) : (
        <div className="space-y-3">
          {rows.map((b) => (
            <Card key={b.id}><CardContent>
              <div className="flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-6">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-neutral-900 dark:text-white truncate">{b.name}</h2>
                    <Badge variant={b.isActive ? 'success' : 'default'} size="sm">{b.isActive ? 'On' : 'Off'}</Badge>
                    <Badge size="sm">{TYPE_LABEL[b.type] ?? b.type}</Badge>
                    <Badge variant="info" size="sm">{b.code}</Badge>
                    <Badge size="sm">{b.currency}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-neutral-700 dark:text-neutral-300">For: {describeAudience(b)} · {describeWindow(b)}</p>
                  <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                    {b.itemCount ?? 0} price{b.itemCount === 1 ? '' : 's'}{b.defaultDiscountPercent ? ` · ${b.defaultDiscountPercent}% off everything else` : ''} · priority {b.priority}{b.applicableStores.length ? ` · ${b.applicableStores.length} store${b.applicableStores.length === 1 ? '' : 's'}` : ' · all stores'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" leftIcon={<ListChecks className="h-4 w-4" />} onClick={() => setPricesOf(b)}>Prices</Button>
                  {canManage && (
                    <>
                      <Button variant="outline" size="sm" leftIcon={<Power className="h-4 w-4" />} onClick={() => toggle(b)}>{b.isActive ? 'Switch off' : 'Switch on'}</Button>
                      <Button variant="outline" size="sm" leftIcon={<Pencil className="h-4 w-4" />} onClick={() => openEdit(b)}>Edit</Button>
                      <Button variant="outline" size="sm" leftIcon={<Trash2 className="h-4 w-4" />} onClick={() => setDeleting(b)} aria-label={`Delete ${b.name}`}>Delete</Button>
                    </>
                  )}
                </div>
              </div>
            </CardContent></Card>
          ))}
          {pages > 1 && (
            <div className="flex items-center justify-between text-sm text-neutral-600 dark:text-neutral-400">
              <span>{total} price books</span>
              <div className="flex gap-2"><Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button><span className="self-center">Page {page + 1} of {pages}</span><Button variant="outline" size="sm" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</Button></div>
            </div>
          )}
        </div>
      )}

      <Modal isOpen={editing !== null} onClose={() => !saving && setEditing(null)} title={editing === 'new' ? 'New price book' : 'Edit price book'} size="xl"
        footer={<div className="flex justify-end gap-3"><Button variant="outline" onClick={() => setEditing(null)} disabled={saving}>Cancel</Button><Button onClick={save} isLoading={saving}>Save</Button></div>}>
        <PriceBookForm form={form} set={(p) => setForm((f) => ({ ...f, ...p }))} error={formError} editing={editing !== 'new'} />
      </Modal>

      <ConfirmDialog isOpen={!!deleting} title="Delete price book?" description={<>This removes <strong>{deleting?.name}</strong> and all its prices. Sales already made keep what they were charged.</>} confirmLabel="Delete" destructive isLoading={busy} onConfirm={remove} onClose={() => setDeleting(null)} />
      {pricesOf && <PriceBookItemsDialog book={pricesOf} canManage={canManage} onClose={() => setPricesOf(null)} onChanged={load} />}
    </div>
  );
}
