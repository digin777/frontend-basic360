'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/Toast';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { TableSkeleton } from '@/components/ui/Loading';
import { useCanManage } from '@/hooks/useCanManage';
import { ReadOnlyNotice } from '@/components/ui/ReadOnlyNotice';
import { Modal } from '@/components/ui/Modal';
import { taxRateApi } from '@/lib/api/taxRates';
import { getErrorMessage } from '@/lib/api/index';
import { formatRelativeTime } from '@/lib/utils';
import type { TaxRateListItem, CreateTaxRateData } from '@/types';
import {
  Search,
  Plus,
  Receipt,
  Star,
  MoreVertical,
  Trash2,
  Percent,
  Globe,
} from 'lucide-react';

const TAX_TYPES = [
  { value: 'sales', label: 'Sales Tax' },
  { value: 'vat', label: 'VAT' },
  { value: 'gst', label: 'GST' },
  { value: 'pst', label: 'PST' },
  { value: 'hst', label: 'HST' },
  { value: 'use', label: 'Use Tax' },
  { value: 'excise', label: 'Excise Tax' },
];

const TAX_CATEGORIES = [
  { value: 'standard', label: 'Standard' },
  { value: 'reduced', label: 'Reduced' },
  { value: 'zero', label: 'Zero Rate' },
  { value: 'exempt', label: 'Exempt' },
];

const initialFormData: CreateTaxRateData = {
  name: '',
  code: '',
  description: '',
  rate: '',
  ratePercent: '',
  country: '',
  state: '',
  taxType: 'sales',
  taxCategory: 'standard',
  isCompound: false,
  isIncludedInPrice: false,
  appliesToShipping: false,
  priority: 0,
  isDefault: false,
};

export default function TaxRatesPage() {
  const { isPlatformAdmin } = useAuth();
  const { success, error: showError } = useToast();

  const [taxRates, setTaxRates] = useState<TaxRateListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const canCreate = useCanManage('taxRates.create');
  const canUpdate = useCanManage('taxRates.update');
  const canDelete = useCanManage('taxRates.delete');
  const showRowActions = canUpdate || canDelete;
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState<CreateTaxRateData>(initialFormData);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [showActionsId, setShowActionsId] = useState<string | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<{ top: number; right: number } | null>(null);

  const fetchTaxRates = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await taxRateApi.getAll({ limit: 50 });
      if (response.data?.data) {
        setTaxRates(response.data.data);
      }
    } catch (err) {
      showError('Failed to load tax rates', getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    fetchTaxRates();
  }, [fetchTaxRates]);

  const filteredTaxRates = taxRates.filter((tr) => {
    const query = searchQuery.toLowerCase();
    return (
      tr.name.toLowerCase().includes(query) ||
      tr.code?.toLowerCase().includes(query) ||
      tr.country.toLowerCase().includes(query) ||
      tr.taxType.toLowerCase().includes(query)
    );
  });

  const handleFormChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
    if (formErrors[name]) {
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const handleRatePercentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const ratePercent = e.target.value;
    const numericRate = parseFloat(ratePercent);
    const rate = isNaN(numericRate) ? '' : (numericRate / 100).toFixed(6);
    setFormData((prev) => ({ ...prev, ratePercent, rate }));
    if (formErrors.ratePercent) {
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next.ratePercent;
        delete next.rate;
        return next;
      });
    }
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    if (!formData.name?.trim()) errors.name = 'Tax rate name is required';
    if (!formData.ratePercent?.trim()) errors.ratePercent = 'Rate percent is required';
    if (formData.ratePercent && isNaN(parseFloat(formData.ratePercent))) {
      errors.ratePercent = 'Must be a valid number';
    }
    if (!formData.country?.trim()) errors.country = 'Country is required';
    if (formData.country && formData.country.length !== 2) {
      errors.country = 'Must be a 2-letter ISO code';
    }
    if (formData.code && !/^[A-Z0-9_-]*$/.test(formData.code)) {
      errors.code = 'Only uppercase letters, numbers, hyphens, underscores';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleCreateTaxRate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      const payload: Record<string, unknown> = {};
      for (const [key, val] of Object.entries(formData)) {
        if (val !== '' && val !== undefined && val !== null) {
          payload[key] = val;
        }
      }
      if (!payload.rate && payload.ratePercent) {
        payload.rate = (parseFloat(payload.ratePercent as string) / 100).toFixed(6);
      }
      await taxRateApi.create(payload as unknown as CreateTaxRateData);
      success('Tax rate created', 'The tax rate has been created successfully');
      setShowCreateModal(false);
      setFormData(initialFormData);
      setFormErrors({});
      await fetchTaxRates();
    } catch (err) {
      showError('Failed to create tax rate', getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSetDefault = async (id: string) => {
    setShowActionsId(null);
    setMenuAnchor(null);
    try {
      await taxRateApi.setDefault(id);
      success('Default tax rate updated', 'The default tax rate has been changed');
      await fetchTaxRates();
    } catch (err) {
      showError('Failed to set default tax rate', getErrorMessage(err));
    }
  };

  const handleDeleteTaxRate = async (id: string) => {
    setShowActionsId(null);
    setMenuAnchor(null);
    try {
      await taxRateApi.delete(id);
      success('Tax rate deleted', 'The tax rate has been removed');
      await fetchTaxRates();
    } catch (err) {
      showError('Failed to delete tax rate', getErrorMessage(err));
    }
  };

  const getTaxTypeBadge = (type: string) => {
    const map: Record<string, 'primary' | 'info' | 'warning' | 'secondary' | 'success'> = {
      sales: 'primary',
      vat: 'info',
      gst: 'success',
      pst: 'warning',
      hst: 'secondary',
      use: 'primary',
      excise: 'warning',
    };
    return map[type] || 'default';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white">
            Tax Rates
          </h1>
          <p className="mt-1 text-neutral-600 dark:text-neutral-400">
            Manage tax rates for your organization
          </p>
        </div>

        {canCreate && (
          <Button
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setShowCreateModal(true)}
          >
            Create Tax Rate
          </Button>
        )}
      </div>

      {!showRowActions && !canCreate && <ReadOnlyNotice what="tax rates" />}

      {/* Filters */}
      <Card>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <Input
                placeholder="Search tax rates..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                leftIcon={<Search className="h-5 w-5" />}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tax Rates Table */}
      <Card>
        <CardContent padding="none">
          {isLoading ? (
            <div className="p-6">
              <TableSkeleton rows={5} columns={6} />
            </div>
          ) : filteredTaxRates.length === 0 ? (
            <div className="p-12 text-center">
              <div className="mx-auto h-12 w-12 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center mb-4">
                <Receipt className="h-6 w-6 text-neutral-400" />
              </div>
              <h3 className="text-lg font-medium text-neutral-900 dark:text-white">
                No tax rates found
              </h3>
              <p className="mt-1 text-neutral-500">
                {searchQuery
                  ? 'Try adjusting your search query'
                  : 'Create your first tax rate to get started'}
              </p>
              {!searchQuery && canCreate && (
                <Button
                  className="mt-4"
                  leftIcon={<Plus className="h-4 w-4" />}
                  onClick={() => setShowCreateModal(true)}
                >
                  Create Tax Rate
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-neutral-700">
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500">
                      Tax Rate
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500">
                      Rate
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500 hidden md:table-cell">
                      Type
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500 hidden lg:table-cell">
                      Region
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500">
                      Status
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500 hidden lg:table-cell">
                      Created
                    </th>
                    {showRowActions && (<th className="px-6 py-4 text-right text-xs font-semibold uppercase tracking-wider text-neutral-500">
                      Actions
                    </th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
                  {filteredTaxRates.map((taxRate) => (
                    <tr
                      key={taxRate.id}
                      className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-accent-500 to-accent-600 flex items-center justify-center text-white flex-shrink-0">
                            <Percent className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-neutral-900 dark:text-white truncate">
                              {taxRate.name}
                              {taxRate.isDefault && (
                                <Badge variant="warning" size="sm" className="ml-2">
                                  <Star className="h-3 w-3 mr-0.5" />
                                  Default
                                </Badge>
                              )}
                            </p>
                            {taxRate.code && (
                              <p className="text-xs font-mono text-neutral-400 truncate">
                                {taxRate.code}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="text-lg font-semibold text-neutral-900 dark:text-white">
                            {taxRate.ratePercent}%
                          </span>
                          {taxRate.isCompound && (
                            <span className="text-xs text-neutral-400">Compound</span>
                          )}
                          {taxRate.isIncludedInPrice && (
                            <span className="text-xs text-info-500">Included in price</span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 hidden md:table-cell">
                        <div className="flex flex-col gap-1">
                          <Badge variant={getTaxTypeBadge(taxRate.taxType)} size="sm">
                            {taxRate.taxType.toUpperCase()}
                          </Badge>
                          {taxRate.taxCategory && (
                            <span className="text-xs text-neutral-400 capitalize">
                              {taxRate.taxCategory}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 hidden lg:table-cell">
                        <span className="flex items-center gap-1 text-sm text-neutral-500">
                          <Globe className="h-3.5 w-3.5" />
                          {[taxRate.state, taxRate.country].filter(Boolean).join(', ')}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <Badge
                          variant={taxRate.isActive ? 'success' : 'error'}
                          size="sm"
                          dot
                        >
                          {taxRate.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 hidden lg:table-cell">
                        <span className="text-sm text-neutral-500">
                          {formatRelativeTime(taxRate.createdAt)}
                        </span>
                      </td>
                      {showRowActions && (<td className="px-6 py-4 text-right">
                        <div className="inline-block">
                          <button
                            type="button"
                            onClick={(e) => {
                              if (showActionsId === taxRate.id) {
                                setShowActionsId(null);
                                setMenuAnchor(null);
                              } else {
                                const rect = e.currentTarget.getBoundingClientRect();
                                setMenuAnchor({
                                  top: rect.bottom + 4,
                                  right: window.innerWidth - rect.right,
                                });
                                setShowActionsId(taxRate.id);
                              }
                            }}
                            className="p-2 rounded-lg text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                            aria-label="Tax rate actions"
                            aria-expanded={showActionsId === taxRate.id}
                            tabIndex={0}
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>
                          {showActionsId === taxRate.id && menuAnchor && (
                            <>
                              <div
                                className="fixed inset-0 z-[998]"
                                onClick={() => { setShowActionsId(null); setMenuAnchor(null); }}
                                aria-hidden="true"
                              />
                              <div className="fixed w-48 z-[999] bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200 dark:border-neutral-700 shadow-xl py-1" style={{ top: menuAnchor.top, right: menuAnchor.right }}>
                                {canUpdate && !taxRate.isDefault && (
                                  <button
                                    type="button"
                                    onClick={() => handleSetDefault(taxRate.id)}
                                    className="w-full px-4 py-2 text-left text-sm text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 flex items-center gap-2"
                                    tabIndex={0}
                                  >
                                    <Star className="h-4 w-4" />
                                    Set as Default
                                  </button>
                                )}
                                {canDelete && (<button
                                  type="button"
                                  onClick={() => handleDeleteTaxRate(taxRate.id)}
                                  className="w-full px-4 py-2 text-left text-sm text-error-600 dark:text-error-400 hover:bg-error-50 dark:hover:bg-error-500/10 flex items-center gap-2"
                                  tabIndex={0}
                                >
                                  <Trash2 className="h-4 w-4" />
                                  Delete Tax Rate
                                </button>)}
                              </div>
                            </>
                          )}
                        </div>
                      </td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Tax Rate Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => {
          setShowCreateModal(false);
          setFormData(initialFormData);
          setFormErrors({});
        }}
        title="Create Tax Rate"
        description="Add a new tax rate for your organization"
        size="lg"
        stable
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setShowCreateModal(false);
                setFormData(initialFormData);
                setFormErrors({});
              }}
            >
              Cancel
            </Button>
            <Button type="submit" form="create-tax-rate-form" isLoading={isSubmitting}>
              Create Tax Rate
            </Button>
          </>
        }
      >
        <form id="create-tax-rate-form" onSubmit={handleCreateTaxRate} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Tax Rate Name"
              name="name"
              value={formData.name}
              onChange={handleFormChange}
              error={formErrors.name}
              placeholder="Standard Sales Tax"
              required
            />
            <Input
              label="Code"
              name="code"
              value={formData.code}
              onChange={handleFormChange}
              error={formErrors.code}
              placeholder="STD-SALES"
              helperText="Uppercase letters, numbers, hyphens, underscores"
            />
          </div>

          <Input
            label="Description"
            name="description"
            value={formData.description}
            onChange={handleFormChange}
            placeholder="Standard sales tax for retail transactions"
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Rate Percent"
              name="ratePercent"
              value={formData.ratePercent}
              onChange={handleRatePercentChange}
              error={formErrors.ratePercent}
              placeholder="8.25"
              helperText="e.g. 8.25 for 8.25%"
              rightIcon={<Percent className="h-4 w-4" />}
              required
            />
            <Input
              label="Rate (decimal)"
              name="rate"
              value={formData.rate}
              onChange={handleFormChange}
              placeholder="0.082500"
              helperText="Auto-calculated from percent"
              disabled
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="w-full">
              <label
                htmlFor="taxType"
                className="block text-sm font-medium text-neutral-700 dark:text-neutral-200 mb-1.5"
              >
                Tax Type
              </label>
              <select
                id="taxType"
                name="taxType"
                value={formData.taxType}
                onChange={handleFormChange}
                className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-4 py-2.5 text-sm text-neutral-900 dark:text-white transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 hover:border-neutral-400 dark:hover:border-neutral-600"
              >
                {TAX_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="w-full">
              <label
                htmlFor="taxCategory"
                className="block text-sm font-medium text-neutral-700 dark:text-neutral-200 mb-1.5"
              >
                Tax Category
              </label>
              <select
                id="taxCategory"
                name="taxCategory"
                value={formData.taxCategory}
                onChange={handleFormChange}
                className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-4 py-2.5 text-sm text-neutral-900 dark:text-white transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 hover:border-neutral-400 dark:hover:border-neutral-600"
              >
                {TAX_CATEGORIES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="border-t border-neutral-200 dark:border-neutral-700 pt-4">
            <h4 className="text-sm font-medium text-neutral-700 dark:text-neutral-200 mb-3">
              Region
            </h4>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <Input
                label="Country"
                name="country"
                value={formData.country}
                onChange={handleFormChange}
                error={formErrors.country}
                placeholder="US"
                helperText="2-letter ISO code"
                leftIcon={<Globe className="h-5 w-5" />}
                required
              />
              <Input
                label="State"
                name="state"
                value={formData.state}
                onChange={handleFormChange}
                placeholder="CA"
              />
              <Input
                label="County"
                name="county"
                value={formData.county}
                onChange={handleFormChange}
                placeholder="Los Angeles"
              />
            </div>
          </div>

          <div className="border-t border-neutral-200 dark:border-neutral-700 pt-4">
            <h4 className="text-sm font-medium text-neutral-700 dark:text-neutral-200 mb-3">
              Options
            </h4>
            <div className="flex flex-col gap-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  name="isCompound"
                  checked={formData.isCompound}
                  onChange={handleFormChange}
                  className="h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
                />
                <span className="text-sm text-neutral-700 dark:text-neutral-300">
                  Compound tax (applied on top of other taxes)
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  name="isIncludedInPrice"
                  checked={formData.isIncludedInPrice}
                  onChange={handleFormChange}
                  className="h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
                />
                <span className="text-sm text-neutral-700 dark:text-neutral-300">
                  Tax included in price
                  <span className="block text-xs text-neutral-500">
                    Shelf prices already contain this tax (typical for GST / VAT). The tax is taken out of the price, so the customer pays the price shown.
                    Leave off to add the tax on top at the till (typical for US sales tax).
                  </span>
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  name="appliesToShipping"
                  checked={formData.appliesToShipping}
                  onChange={handleFormChange}
                  className="h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
                />
                <span className="text-sm text-neutral-700 dark:text-neutral-300">
                  Applies to shipping
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  name="isDefault"
                  checked={formData.isDefault}
                  onChange={handleFormChange}
                  className="h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
                />
                <span className="text-sm text-neutral-700 dark:text-neutral-300">
                  Set as default tax rate
                </span>
              </label>
            </div>
          </div>

        </form>
      </Modal>
    </div>
  );
}
