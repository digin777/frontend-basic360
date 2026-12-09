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
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Pagination } from '@/components/ui/Pagination';
import { customerApi } from '@/lib/api/customers';
import { getErrorMessage } from '@/lib/api/index';
import type { PaginationMeta } from '@/lib/api/pagination';
import { formatMoney } from '@/lib/currency';
import { useCanManage } from '@/hooks/useCanManage';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import type { CustomerListItem, CreateCustomerData, CustomerType } from '@/types';
import { Search, Plus, Users, Pencil, Trash2, Ban, CheckCircle2, Award, Mail, Phone } from 'lucide-react';

const PAGE_SIZE = 10;

const CUSTOMER_TYPES: Array<{ value: CustomerType; label: string }> = [
  { value: 'retail', label: 'Retail' },
  { value: 'wholesale', label: 'Wholesale' },
  { value: 'b2b', label: 'B2B' },
  { value: 'vip', label: 'VIP' },
];

const TIER_VARIANT: Record<string, 'default' | 'secondary' | 'warning' | 'info' | 'primary'> = {
  bronze: 'warning', silver: 'secondary', gold: 'warning', platinum: 'primary',
};

type FormState = {
  firstName: string; lastName: string; company: string; email: string; phone: string;
  customerType: CustomerType; loyaltyCardNumber: string; taxExempt: boolean; taxExemptReason: string;
  acceptsMarketing: boolean; notes: string;
};

const emptyForm: FormState = {
  firstName: '', lastName: '', company: '', email: '', phone: '', customerType: 'retail',
  loyaltyCardNumber: '', taxExempt: false, taxExemptReason: '', acceptsMarketing: false, notes: '',
};

const displayName = (c: Pick<CustomerListItem, 'fullName' | 'company' | 'email' | 'phone'>) =>
  c.fullName || c.company || c.email || c.phone || 'Unnamed customer';

interface Props {
  /** When set, the list is limited to one store and new customers are registered to it. */
  storeId?: string;
  /** On a store page, amounts are shown in that store's currency instead of each customer's stored one. */
  currency?: string;
  title?: string;
  description?: string;
}

export function CustomersManager({ storeId, currency, title = 'Customers', description = 'Customer records, loyalty and purchase history' }: Props) {
  const { success, error: showError } = useToast();
  const canManage = useCanManage('customers.manage');

  const [customers, setCustomers] = useState<CustomerListItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>();
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'blocked'>('all');
  const [page, setPage] = useState(1);

  const [editing, setEditing] = useState<CustomerListItem | 'new' | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleting, setDeleting] = useState<CustomerListItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [blocking, setBlocking] = useState<CustomerListItem | null>(null);
  const [blockReason, setBlockReason] = useState('');
  const [isBlocking, setIsBlocking] = useState(false);

  const [adjusting, setAdjusting] = useState<CustomerListItem | null>(null);
  const [points, setPoints] = useState('');
  const [pointsReason, setPointsReason] = useState('');
  const [pointsError, setPointsError] = useState('');
  const [isAdjusting, setIsAdjusting] = useState(false);

  const fetchCustomers = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await customerApi.getAll({
        page,
        limit: PAGE_SIZE,
        storeId,
        search: debouncedSearch || undefined,
        customerType: typeFilter || undefined,
        isBlocked: statusFilter === 'blocked' ? true : statusFilter === 'active' ? false : undefined,
      });
      setCustomers(res.data?.data ?? []);
      setPagination(res.data?.pagination);
    } catch (err) {
      showError('Failed to load customers', getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, [page, storeId, debouncedSearch, typeFilter, statusFilter, showError]);

  useEffect(() => { fetchCustomers(); }, [fetchCustomers]);
  useEffect(() => { setPage(1); }, [debouncedSearch, typeFilter, statusFilter]);

  const openCreate = () => { setForm(emptyForm); setFormErrors({}); setEditing('new'); };

  const openEdit = async (c: CustomerListItem) => {
    setFormErrors({});
    setEditing(c);
    setForm({ ...emptyForm, company: c.company ?? '', email: c.email ?? '', phone: c.phone ?? '',
      customerType: (c.customerType as CustomerType) ?? 'retail', taxExempt: c.taxExempt });
    // List rows omit several fields; load the full record so saving doesn't wipe them.
    try {
      const res = await customerApi.getById(c.id);
      const full = res.data?.customer;
      if (full) {
        setForm({
          firstName: full.firstName ?? '', lastName: full.lastName ?? '', company: full.company ?? '',
          email: full.email ?? '', phone: full.phone ?? '', customerType: (full.customerType as CustomerType) ?? 'retail',
          loyaltyCardNumber: full.loyaltyCardNumber ?? '', taxExempt: full.taxExempt, taxExemptReason: full.taxExemptReason ?? '',
          acceptsMarketing: full.acceptsMarketing, notes: full.notes ?? '',
        });
      }
    } catch { /* keep partial data */ }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;
    setForm((p) => ({ ...p, [name]: type === 'checkbox' ? checked : value }));
    if (formErrors[name]) setFormErrors((p) => { const n = { ...p }; delete n[name]; return n; });
  };

  const validate = (): Record<string, string> => {
    const e: Record<string, string> = {};
    if (!form.firstName.trim() && !form.lastName.trim() && !form.company.trim()) e.firstName = 'Enter a name or company';
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) e.email = 'Enter a valid email';
    if (form.taxExempt && !form.taxExemptReason.trim()) e.taxExemptReason = 'A reason is required for tax-exempt customers';
    return e;
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const errors = validate();
    setFormErrors(errors);
    if (Object.keys(errors).length) return;

    const payload: CreateCustomerData = {
      customerType: form.customerType, taxExempt: form.taxExempt, acceptsMarketing: form.acceptsMarketing,
    };
    const optional: Array<[keyof FormState, keyof CreateCustomerData]> = [
      ['firstName', 'firstName'], ['lastName', 'lastName'], ['company', 'company'], ['email', 'email'],
      ['phone', 'phone'], ['loyaltyCardNumber', 'loyaltyCardNumber'], ['notes', 'notes'],
    ];
    for (const [from, to] of optional) {
      const v = (form[from] as string).trim();
      if (v) (payload as Record<string, unknown>)[to] = v;
    }
    if (form.taxExempt) payload.taxExemptReason = form.taxExemptReason.trim();
    if (editing === 'new' && storeId) payload.storeId = storeId;

    setIsSubmitting(true);
    try {
      if (editing === 'new') {
        await customerApi.create(payload);
        success('Customer added', 'The customer record was created');
      } else if (editing) {
        await customerApi.update(editing.id, payload);
        success('Customer updated', 'Changes were saved');
      }
      setEditing(null);
      await fetchCustomers();
    } catch (err) {
      showError('Could not save customer', getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setIsDeleting(true);
    try {
      await customerApi.delete(deleting.id);
      success('Customer deleted', `${displayName(deleting)} was removed`);
      setDeleting(null);
      if (customers.length === 1 && page > 1) setPage(page - 1);
      else await fetchCustomers();
    } catch (err) {
      showError('Could not delete customer', getErrorMessage(err));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleBlockToggle = async () => {
    if (!blocking) return;
    const block = !blocking.isBlocked;
    if (block && !blockReason.trim()) return;
    setIsBlocking(true);
    try {
      await customerApi.setBlocked(blocking.id, block, block ? blockReason.trim() : undefined);
      success(block ? 'Customer blocked' : 'Customer unblocked', displayName(blocking));
      setBlocking(null);
      setBlockReason('');
      await fetchCustomers();
    } catch (err) {
      showError('Could not update customer', getErrorMessage(err));
    } finally {
      setIsBlocking(false);
    }
  };

  const handleAdjust = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!adjusting) return;
    const n = Number(points);
    if (!Number.isInteger(n) || n === 0) { setPointsError('Enter a whole number other than 0 (negative to deduct)'); return; }
    if (!pointsReason.trim()) { setPointsError('A reason is required'); return; }
    if (n < 0 && -n > adjusting.loyaltyPoints) { setPointsError(`Only ${adjusting.loyaltyPoints} points available`); return; }

    setIsAdjusting(true);
    try {
      await customerApi.adjustLoyaltyPoints(adjusting.id, n, pointsReason.trim());
      success('Loyalty points adjusted', `${n > 0 ? '+' : ''}${n} for ${displayName(adjusting)}`);
      setAdjusting(null);
      await fetchCustomers();
    } catch (err) {
      setPointsError(getErrorMessage(err));
    } finally {
      setIsAdjusting(false);
    }
  };

  const filtersActive = !!debouncedSearch || !!typeFilter || statusFilter !== 'all';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white">{title}</h1>
          <p className="mt-1 text-neutral-600 dark:text-neutral-400">{description}</p>
        </div>
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>Add Customer</Button>
      </div>

      <Card>
        <CardContent>
          <div className="flex flex-col md:flex-row gap-3">
            <div className="flex-1">
              <Input placeholder="Search name, phone, email, customer # or loyalty card..." value={search}
                onChange={(e) => setSearch(e.target.value)} leftIcon={<Search className="h-5 w-5" />} aria-label="Search customers" />
            </div>
            <div className="md:w-40">
              <Select aria-label="Customer type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                <option value="">All types</option>
                {CUSTOMER_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </Select>
            </div>
            <div className="md:w-40">
              <Select aria-label="Status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}>
                <option value="all">All statuses</option>
                <option value="active">Not blocked</option>
                <option value="blocked">Blocked</option>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent padding="none">
          {isLoading ? (
            <div className="p-6"><TableSkeleton rows={5} columns={5} /></div>
          ) : customers.length === 0 ? (
            <div className="p-12 text-center">
              <div className="mx-auto h-12 w-12 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center mb-4">
                <Users className="h-6 w-6 text-neutral-400" />
              </div>
              <h3 className="text-lg font-medium text-neutral-900 dark:text-white">No customers found</h3>
              <p className="mt-1 text-neutral-500">{filtersActive ? 'Try adjusting your filters' : 'Add customers to track loyalty and purchase history'}</p>
              {!filtersActive && <Button className="mt-4" leftIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>Add Customer</Button>}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-neutral-200 dark:border-neutral-700">
                      {['Customer', 'Contact', 'Loyalty', 'Spend', 'Status'].map((h) => (
                        <th key={h} className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500">{h}</th>
                      ))}
                      <th className="px-6 py-4 text-right text-xs font-semibold uppercase tracking-wider text-neutral-500">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
                    {customers.map((c) => (
                      <tr key={c.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors">
                        <td className="px-6 py-4">
                          <p className="font-medium text-neutral-900 dark:text-white">{displayName(c)}</p>
                          <p className="text-xs text-neutral-400">{c.customerNumber}{c.customerType ? ` · ${c.customerType}` : ''}</p>
                        </td>
                        <td className="px-6 py-4 text-sm text-neutral-600 dark:text-neutral-400">
                          {c.email && <p className="flex items-center gap-1"><Mail className="h-3 w-3" />{c.email}</p>}
                          {c.phone && <p className="flex items-center gap-1"><Phone className="h-3 w-3" />{c.phone}</p>}
                          {!c.email && !c.phone && <span className="text-neutral-400">—</span>}
                        </td>
                        <td className="px-6 py-4 text-sm">
                          <p className="font-medium text-neutral-900 dark:text-white">{c.loyaltyPoints.toLocaleString()} pts</p>
                          {c.loyaltyTier && <Badge variant={TIER_VARIANT[c.loyaltyTier] ?? 'default'} size="sm">{c.loyaltyTier}</Badge>}
                        </td>
                        <td className="px-6 py-4 text-sm text-neutral-600 dark:text-neutral-400">
                          {formatMoney(c.totalSpend, currency ?? c.currency)}
                          {c.lastPurchaseDate && <p className="text-xs text-neutral-400">Last: {c.lastPurchaseDate}</p>}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-wrap gap-1">
                            {c.isBlocked ? <Badge variant="error" size="sm">Blocked</Badge> : <Badge variant="success" size="sm" dot>Active</Badge>}
                            {c.taxExempt && <Badge variant="info" size="sm">Tax exempt</Badge>}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="inline-flex gap-1">
                            <Button variant="ghost" size="sm" aria-label={`Edit ${displayName(c)}`} onClick={() => openEdit(c)}><Pencil className="h-4 w-4" /></Button>
                            {canManage && (
                              <>
                                <Button variant="ghost" size="sm" aria-label={`Adjust loyalty points for ${displayName(c)}`}
                                  onClick={() => { setAdjusting(c); setPoints(''); setPointsReason(''); setPointsError(''); }}><Award className="h-4 w-4" /></Button>
                                <Button variant="ghost" size="sm" aria-label={c.isBlocked ? `Unblock ${displayName(c)}` : `Block ${displayName(c)}`}
                                  onClick={() => { setBlocking(c); setBlockReason(''); }}>
                                  {c.isBlocked ? <CheckCircle2 className="h-4 w-4 text-success-500" /> : <Ban className="h-4 w-4 text-warning-500" />}
                                </Button>
                                <Button variant="ghost" size="sm" aria-label={`Delete ${displayName(c)}`} onClick={() => setDeleting(c)}><Trash2 className="h-4 w-4 text-error-500" /></Button>
                              </>
                            )}
                          </div>
                        </td>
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
        title={editing === 'new' ? 'Add Customer' : 'Edit Customer'}
        size="lg"
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setEditing(null)} disabled={isSubmitting}>Cancel</Button>
            <Button type="submit" form="customer-form" isLoading={isSubmitting}>{editing === 'new' ? 'Add Customer' : 'Save Changes'}</Button>
          </div>
        }
      >
        <form id="customer-form" onSubmit={handleSubmit} noValidate className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="First name" name="firstName" value={form.firstName} onChange={handleChange} error={formErrors.firstName} />
          <Input label="Last name" name="lastName" value={form.lastName} onChange={handleChange} />
          <div className="sm:col-span-2"><Input label="Company" name="company" value={form.company} onChange={handleChange} /></div>
          <Input label="Email" name="email" type="email" value={form.email} onChange={handleChange} error={formErrors.email} />
          <Input label="Phone" name="phone" value={form.phone} onChange={handleChange} />
          <Select label="Customer type" name="customerType" value={form.customerType} onChange={handleChange}>
            {CUSTOMER_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </Select>
          <Input label="Loyalty card #" name="loyaltyCardNumber" value={form.loyaltyCardNumber} onChange={handleChange} />
          <label className="flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-300">
            <input type="checkbox" name="taxExempt" checked={form.taxExempt} onChange={handleChange} /> Tax exempt
          </label>
          <label className="flex items-center gap-2 text-sm text-neutral-700 dark:text-neutral-300">
            <input type="checkbox" name="acceptsMarketing" checked={form.acceptsMarketing} onChange={handleChange} /> Accepts marketing
          </label>
          {form.taxExempt && (
            <div className="sm:col-span-2"><Input label="Tax exempt reason *" name="taxExemptReason" value={form.taxExemptReason} onChange={handleChange} error={formErrors.taxExemptReason} /></div>
          )}
          <div className="sm:col-span-2">
            <label htmlFor="notes" className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Notes</label>
            <textarea id="notes" name="notes" value={form.notes} onChange={handleChange} rows={3}
              className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-sm text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500" />
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={!!blocking}
        onClose={() => !isBlocking && setBlocking(null)}
        title={blocking?.isBlocked ? 'Unblock customer' : 'Block customer'}
        description={blocking ? displayName(blocking) : undefined}
        size="sm"
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setBlocking(null)} disabled={isBlocking}>Cancel</Button>
            <Button variant={blocking?.isBlocked ? 'primary' : 'danger'} onClick={handleBlockToggle} isLoading={isBlocking}
              disabled={!blocking?.isBlocked && !blockReason.trim()}>
              {blocking?.isBlocked ? 'Unblock' : 'Block'}
            </Button>
          </div>
        }
      >
        {blocking?.isBlocked ? (
          <p className="text-sm text-neutral-600 dark:text-neutral-400">This customer will be able to transact again.</p>
        ) : (
          <Input label="Reason *" value={blockReason} onChange={(e) => setBlockReason(e.target.value)} placeholder="e.g. Chargeback" maxLength={500} />
        )}
      </Modal>

      <Modal
        isOpen={!!adjusting}
        onClose={() => !isAdjusting && setAdjusting(null)}
        title="Adjust loyalty points"
        description={adjusting ? `${displayName(adjusting)} · balance ${adjusting.loyaltyPoints.toLocaleString()} pts` : undefined}
        size="sm"
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setAdjusting(null)} disabled={isAdjusting}>Cancel</Button>
            <Button type="submit" form="points-form" isLoading={isAdjusting}>Apply</Button>
          </div>
        }
      >
        <form id="points-form" onSubmit={handleAdjust} noValidate className="space-y-4">
          <Input label="Points (negative to deduct)" value={points} onChange={(e) => { setPoints(e.target.value); setPointsError(''); }} inputMode="numeric" placeholder="e.g. 100 or -50" />
          <Input label="Reason *" value={pointsReason} onChange={(e) => { setPointsReason(e.target.value); setPointsError(''); }} maxLength={255} />
          {pointsError && <p role="alert" className="text-sm text-error-500">{pointsError}</p>}
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleting}
        title="Delete customer?"
        description={<>This removes <strong>{deleting ? displayName(deleting) : ''}</strong> and their loyalty balance from active lists.</>}
        confirmLabel="Delete"
        destructive
        isLoading={isDeleting}
        onConfirm={handleDelete}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}
