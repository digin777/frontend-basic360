'use client';

import { useState, useEffect, useCallback } from 'react';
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
import { Pagination } from '@/components/ui/Pagination';
import { supplierApi } from '@/lib/api/suppliers';
import { getErrorMessage } from '@/lib/api/index';
import type { PaginationMeta } from '@/lib/api/pagination';
import { useCanManage } from '@/hooks/useCanManage';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import type { SupplierListItem, CreateSupplierData } from '@/types';
import { Search, Plus, Truck, Star, Pencil, Trash2, Mail, Phone } from 'lucide-react';

const PAGE_SIZE = 10;

type FormState = {
  name: string;
  supplierCode: string;
  contactPerson: string;
  email: string;
  phone: string;
  country: string;
  paymentTerms: string;
  leadTimeDays: string;
  notes: string;
  isPreferred: boolean;
  isActive: boolean;
};

const emptyForm: FormState = {
  name: '', supplierCode: '', contactPerson: '', email: '', phone: '', country: '',
  paymentTerms: '', leadTimeDays: '', notes: '', isPreferred: false, isActive: true,
};

/** Converts the form into an API payload. Blank optional fields are omitted (the API cannot clear a field to empty). */
const toPayload = (f: FormState): CreateSupplierData => {
  const out: CreateSupplierData = { name: f.name.trim(), isPreferred: f.isPreferred, isActive: f.isActive };
  if (f.supplierCode.trim()) out.supplierCode = f.supplierCode.trim().toUpperCase();
  if (f.contactPerson.trim()) out.contactPerson = f.contactPerson.trim();
  if (f.email.trim()) out.email = f.email.trim();
  if (f.phone.trim()) out.phone = f.phone.trim();
  if (f.country.trim()) out.country = f.country.trim().toUpperCase();
  if (f.paymentTerms.trim()) out.paymentTerms = f.paymentTerms.trim();
  if (f.leadTimeDays.trim()) out.leadTimeDays = Number(f.leadTimeDays);
  if (f.notes.trim()) out.notes = f.notes.trim();
  return out;
};

const validate = (f: FormState): Record<string, string> => {
  const e: Record<string, string> = {};
  if (!f.name.trim()) e.name = 'Supplier name is required';
  if (f.supplierCode && !/^[A-Za-z0-9_-]+$/.test(f.supplierCode)) e.supplierCode = 'Letters, numbers, hyphens and underscores only';
  if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) e.email = 'Enter a valid email';
  if (f.country && f.country.length !== 2) e.country = '2-letter country code (e.g. US)';
  if (f.leadTimeDays && (!/^\d+$/.test(f.leadTimeDays) || Number(f.leadTimeDays) > 365)) e.leadTimeDays = 'Whole days, 0–365';
  return e;
};

export default function SuppliersPage() {
  const { success, error: showError } = useToast();
  const canManage = useCanManage('suppliers.manage');

  const [suppliers, setSuppliers] = useState<SupplierListItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>();
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [page, setPage] = useState(1);

  const [editing, setEditing] = useState<SupplierListItem | 'new' | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleting, setDeleting] = useState<SupplierListItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchSuppliers = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await supplierApi.getAll({
        page,
        limit: PAGE_SIZE,
        search: debouncedSearch || undefined,
        isActive: statusFilter === 'all' ? undefined : statusFilter === 'active',
      });
      setSuppliers(res.data?.data ?? []);
      setPagination(res.data?.pagination);
    } catch (err) {
      showError('Failed to load suppliers', getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, showError]);

  useEffect(() => { fetchSuppliers(); }, [fetchSuppliers]);
  useEffect(() => { setPage(1); }, [debouncedSearch, statusFilter]);

  const openCreate = () => { setForm(emptyForm); setFormErrors({}); setEditing('new'); };

  const openEdit = async (s: SupplierListItem) => {
    setFormErrors({});
    setEditing(s);
    setForm({
      ...emptyForm,
      name: s.name, supplierCode: s.supplierCode ?? '', contactPerson: s.contactPerson ?? '',
      email: s.email ?? '', phone: s.phone ?? '', country: s.country ?? '',
      paymentTerms: s.paymentTerms ?? '', leadTimeDays: s.leadTimeDays?.toString() ?? '',
      isPreferred: s.isPreferred, isActive: s.isActive,
    });
    // The list item omits notes; load the full record so saving doesn't silently drop them.
    try {
      const res = await supplierApi.getById(s.id);
      if (res.data?.supplier) setForm((prev) => ({ ...prev, notes: res.data!.supplier.notes ?? '' }));
    } catch { /* non-fatal: notes just start empty */ }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;
    setForm((p) => ({ ...p, [name]: type === 'checkbox' ? checked : value }));
    if (formErrors[name]) setFormErrors((p) => { const n = { ...p }; delete n[name]; return n; });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors = validate(form);
    setFormErrors(errors);
    if (Object.keys(errors).length) return;

    setIsSubmitting(true);
    try {
      if (editing === 'new') {
        await supplierApi.create(toPayload(form));
        success('Supplier created', `${form.name} was added`);
      } else if (editing) {
        await supplierApi.update(editing.id, toPayload(form));
        success('Supplier updated', `${form.name} was saved`);
      }
      setEditing(null);
      await fetchSuppliers();
    } catch (err) {
      showError('Could not save supplier', getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setIsDeleting(true);
    try {
      await supplierApi.delete(deleting.id);
      success('Supplier deleted', `${deleting.name} was removed`);
      setDeleting(null);
      if (suppliers.length === 1 && page > 1) setPage(page - 1);
      else await fetchSuppliers();
    } catch (err) {
      // e.g. 409 when products still reference the supplier
      showError('Could not delete supplier', getErrorMessage(err));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white">Suppliers</h1>
          <p className="mt-1 text-neutral-600 dark:text-neutral-400">Vendors you buy products from</p>
        </div>
        {canManage && (
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>Add Supplier</Button>
        )}
      </div>

      {!canManage && <ReadOnlyNotice what="suppliers" />}

      <Card>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <Input
                placeholder="Search by name, code, email or contact..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search className="h-5 w-5" />}
                aria-label="Search suppliers"
              />
            </div>
            <div className="sm:w-44">
              <Select aria-label="Status filter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}>
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent padding="none">
          {isLoading ? (
            <div className="p-6"><TableSkeleton rows={5} columns={5} /></div>
          ) : suppliers.length === 0 ? (
            <div className="p-12 text-center">
              <div className="mx-auto h-12 w-12 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center mb-4">
                <Truck className="h-6 w-6 text-neutral-400" />
              </div>
              <h3 className="text-lg font-medium text-neutral-900 dark:text-white">No suppliers found</h3>
              <p className="mt-1 text-neutral-500">
                {debouncedSearch || statusFilter !== 'all' ? 'Try adjusting your filters' : 'Add a supplier so products can be linked to a vendor'}
              </p>
              {canManage && !debouncedSearch && statusFilter === 'all' && (
                <Button className="mt-4" leftIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>Add Supplier</Button>
              )}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-neutral-200 dark:border-neutral-700">
                      {['Supplier', 'Contact', 'Terms', 'Status'].map((h) => (
                        <th key={h} className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500">{h}</th>
                      ))}
                      {canManage && <th className="px-6 py-4 text-right text-xs font-semibold uppercase tracking-wider text-neutral-500">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
                    {suppliers.map((s) => (
                      <tr key={s.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-neutral-900 dark:text-white">{s.name}</p>
                            {s.isPreferred && <Star className="h-4 w-4 text-warning-500 fill-warning-500" aria-label="Preferred supplier" />}
                          </div>
                          {s.supplierCode && <p className="text-xs text-neutral-400">{s.supplierCode}</p>}
                        </td>
                        <td className="px-6 py-4 text-sm text-neutral-600 dark:text-neutral-400">
                          {s.contactPerson && <p>{s.contactPerson}</p>}
                          {s.email && <p className="flex items-center gap-1"><Mail className="h-3 w-3" />{s.email}</p>}
                          {s.phone && <p className="flex items-center gap-1"><Phone className="h-3 w-3" />{s.phone}</p>}
                          {!s.contactPerson && !s.email && !s.phone && <span className="text-neutral-400">—</span>}
                        </td>
                        <td className="px-6 py-4 text-sm text-neutral-600 dark:text-neutral-400">
                          {s.paymentTerms ?? '—'}
                          {s.leadTimeDays != null && <p className="text-xs text-neutral-400">{s.leadTimeDays}d lead time</p>}
                        </td>
                        <td className="px-6 py-4">
                          <Badge variant={s.isActive ? 'success' : 'secondary'} size="sm" dot>{s.isActive ? 'Active' : 'Inactive'}</Badge>
                        </td>
                        {canManage && (
                          <td className="px-6 py-4 text-right">
                            <div className="inline-flex gap-1">
                              <Button variant="ghost" size="sm" aria-label={`Edit ${s.name}`} onClick={() => openEdit(s)}><Pencil className="h-4 w-4" /></Button>
                              <Button variant="ghost" size="sm" aria-label={`Delete ${s.name}`} onClick={() => setDeleting(s)}><Trash2 className="h-4 w-4 text-error-500" /></Button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination pagination={pagination} onPageChange={setPage} />
            </>
          )}
        </CardContent>
      </Card>

      <Modal
        isOpen={editing !== null}
        onClose={() => !isSubmitting && setEditing(null)}
        title={editing === 'new' ? 'Add Supplier' : 'Edit Supplier'}
        size="lg"
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setEditing(null)} disabled={isSubmitting}>Cancel</Button>
            <Button type="submit" form="supplier-form" isLoading={isSubmitting}>{editing === 'new' ? 'Create Supplier' : 'Save Changes'}</Button>
          </div>
        }
      >
        <form id="supplier-form" onSubmit={handleSubmit} noValidate className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2"><Input label="Name *" name="name" value={form.name} onChange={handleChange} error={formErrors.name} /></div>
          <Input label="Supplier code" name="supplierCode" value={form.supplierCode} onChange={handleChange} error={formErrors.supplierCode} placeholder="e.g. ACME-01" />
          <Input label="Contact person" name="contactPerson" value={form.contactPerson} onChange={handleChange} />
          <Input label="Email" name="email" type="email" value={form.email} onChange={handleChange} error={formErrors.email} />
          <Input label="Phone" name="phone" value={form.phone} onChange={handleChange} />
          <Input label="Country (ISO code)" name="country" value={form.country} onChange={handleChange} error={formErrors.country} maxLength={2} placeholder="US" />
          <Input label="Payment terms" name="paymentTerms" value={form.paymentTerms} onChange={handleChange} placeholder="Net 30" />
          <Input label="Lead time (days)" name="leadTimeDays" value={form.leadTimeDays} onChange={handleChange} error={formErrors.leadTimeDays} inputMode="numeric" />
          <div className="sm:col-span-2">
            <label htmlFor="notes" className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Notes</label>
            <textarea id="notes" name="notes" value={form.notes} onChange={handleChange} rows={3}
              className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-sm text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500" />
          </div>
          <label className="flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-300">
            <input type="checkbox" name="isPreferred" checked={form.isPreferred} onChange={handleChange} /> Preferred supplier
          </label>
          <label className="flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-300">
            <input type="checkbox" name="isActive" checked={form.isActive} onChange={handleChange} /> Active
          </label>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleting}
        title="Delete supplier?"
        description={<>This removes <strong>{deleting?.name}</strong>. Suppliers that still have products can&apos;t be deleted — deactivate them instead.</>}
        confirmLabel="Delete"
        destructive
        isLoading={isDeleting}
        onConfirm={handleDelete}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}
