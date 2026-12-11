'use client';

import { CURRENCIES } from '@/lib/currency';
import { useState, useEffect, useCallback } from 'react';
import { StoreScopeNotice } from '@/components/access/StoreScopeNotice';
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
import { StoreThumb } from '@/components/ui/StoreThumb';
import { ImageUpload } from '@/components/ui/ImageUpload';
import { storeApi } from '@/lib/api/stores';
import { taxRateApi } from '@/lib/api/taxRates';
import { getErrorMessage } from '@/lib/api/index';
import { formatRelativeTime } from '@/lib/utils';
import type { StoreListItem, TaxRateListItem, CreateStoreData } from '@/types';
import {
  Search,
  Plus,
  Store,
  MapPin,
  Phone,
  Mail,
  Star,
  MoreVertical,
  Building2,
  Trash2,
  Receipt,
  Globe,
  CreditCard,
  Truck,
  Package,
  FileText,
  Calendar,
  Link as LinkIcon,
} from 'lucide-react';
import Link from 'next/link';

const STORE_TYPES = [
  { value: 'retail', label: 'Retail' },
  { value: 'warehouse', label: 'Warehouse' },
  { value: 'outlet', label: 'Outlet' },
  { value: 'kiosk', label: 'Kiosk' },
  { value: 'online', label: 'Online' },
  { value: 'popup', label: 'Pop-up' },
  { value: 'franchise', label: 'Franchise' },
];


const TIMEZONES = [
  'UTC', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles',
  'America/Toronto', 'America/Sao_Paulo', 'America/Mexico_City',
  'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Europe/Moscow',
  'Asia/Tokyo', 'Asia/Shanghai', 'Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore',
  'Australia/Sydney', 'Pacific/Auckland', 'Africa/Johannesburg',
];

const initialFormData: CreateStoreData = {
  name: '',
  storeCode: '',
  externalId: '',
  displayName: '',
  description: '',
  storeType: 'retail',
  email: '',
  phone: '',
  fax: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  postalCode: '',
  country: '',
  latitude: '',
  longitude: '',
  currency: 'USD',
  timezone: 'UTC',
  locale: 'en-US',
  managerName: '',
  managerEmail: '',
  managerPhone: '',
  acceptsCash: true,
  acceptsCards: true,
  acceptsOnlinePayments: false,
  hasPickup: false,
  hasDelivery: false,
  hasCurbside: false,
  trackInventory: true,
  allowNegativeInventory: false,
  isWarehouse: false,
  taxNumber: '',
  fiscalRegistrationNumber: '',
  receiptPrefix: '',
  logoUrl: '',
  website: '',
  notes: '',
  internalNotes: '',
  isDefault: false,
  openingDate: '',
};

export default function StoresPage() {
  const { isPlatformAdmin } = useAuth();
  const { success, error: showError } = useToast();

  const [stores, setStores] = useState<StoreListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [logoBusy, setLogoBusy] = useState(false);
  const canCreate = useCanManage('stores.create');
  const canUpdate = useCanManage('stores.update');
  const canDelete = useCanManage('stores.delete');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState<CreateStoreData>(initialFormData);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [taxRates, setTaxRates] = useState<TaxRateListItem[]>([]);
  const [selectedTaxRateId, setSelectedTaxRateId] = useState<string>('');
  const [isAssigning, setIsAssigning] = useState(false);
  const [isTaxRatesLoading, setIsTaxRatesLoading] = useState(false);

  const [showActionsId, setShowActionsId] = useState<string | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<{ top: number; right: number } | null>(null);

  const fetchStores = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await storeApi.getAll({ limit: 50 });
      if (response.data?.data) {
        setStores(response.data.data);
      }
    } catch (err) {
      showError('Failed to load stores', getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    fetchStores();
  }, [fetchStores]);

  const filteredStores = stores.filter((store) => {
    const query = searchQuery.toLowerCase();
    return (
      store.name.toLowerCase().includes(query) ||
      store.storeCode?.toLowerCase().includes(query) ||
      store.city?.toLowerCase().includes(query) ||
      store.email?.toLowerCase().includes(query)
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

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    if (!formData.name?.trim()) errors.name = 'Store name is required';
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = 'Must be a valid email';
    }
    if (formData.managerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.managerEmail)) {
      errors.managerEmail = 'Must be a valid email';
    }
    if (formData.storeCode && !/^[A-Z0-9_-]*$/.test(formData.storeCode)) {
      errors.storeCode = 'Only uppercase letters, numbers, hyphens, underscores';
    }
    if (formData.country && formData.country.length !== 2) {
      errors.country = 'Must be a 2-letter ISO code';
    }
    if (formData.logoUrl && !/^https?:\/\/.+/.test(formData.logoUrl)) {
      errors.logoUrl = 'Must be a valid URL';
    }
    if (formData.website && !/^https?:\/\/.+/.test(formData.website)) {
      errors.website = 'Must be a valid URL';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleCreateStore = async (e: React.FormEvent) => {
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
      await storeApi.create(payload as unknown as CreateStoreData);
      success('Store created', 'The store has been created successfully');
      setShowCreateModal(false);
      setFormData(initialFormData);
      setFormErrors({});
      await fetchStores();
    } catch (err) {
      showError('Failed to create store', getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenAssignModal = async (storeId: string) => {
    setSelectedStoreId(storeId);
    setSelectedTaxRateId('');
    setShowAssignModal(true);
    setShowActionsId(null);
    setIsTaxRatesLoading(true);
    try {
      const response = await taxRateApi.getAll({ limit: 100, isActive: true });
      if (response.data?.data) {
        setTaxRates(response.data.data);
      }
    } catch (err) {
      showError('Failed to load tax rates', getErrorMessage(err));
    } finally {
      setIsTaxRatesLoading(false);
    }
  };

  const handleAssignTaxRate = async () => {
    if (!selectedStoreId || !selectedTaxRateId) return;

    setIsAssigning(true);
    try {
      await storeApi.assignTaxRate(selectedStoreId, selectedTaxRateId);
      success('Tax rate assigned', 'Tax rate has been assigned to the store');
      setShowAssignModal(false);
      setSelectedStoreId(null);
      setSelectedTaxRateId('');
      await fetchStores();
    } catch (err) {
      showError('Failed to assign tax rate', getErrorMessage(err));
    } finally {
      setIsAssigning(false);
    }
  };

  const handleSetDefault = async (storeId: string) => {
    setShowActionsId(null);
    try {
      await storeApi.setDefault(storeId);
      success('Default store updated', 'The default store has been changed');
      await fetchStores();
    } catch (err) {
      showError('Failed to set default store', getErrorMessage(err));
    }
  };

  const handleDeleteStore = async (storeId: string) => {
    setShowActionsId(null);
    try {
      await storeApi.delete(storeId);
      success('Store deleted', 'The store has been removed');
      await fetchStores();
    } catch (err) {
      showError('Failed to delete store', getErrorMessage(err));
    }
  };

  const getStoreTypeBadgeVariant = (type: string | null) => {
    const map: Record<string, 'primary' | 'info' | 'warning' | 'secondary' | 'success' | 'error'> = {
      retail: 'primary',
      warehouse: 'info',
      outlet: 'warning',
      kiosk: 'secondary',
      online: 'success',
      popup: 'error',
      franchise: 'primary',
    };
    return map[type || ''] || 'default';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white">
            Stores
          </h1>
          <p className="mt-1 text-neutral-600 dark:text-neutral-400">
            Manage your organization&apos;s store locations
          </p>
        </div>

        {canCreate && (
          <Button
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setShowCreateModal(true)}
          >
            Create Store
          </Button>
        )}
      </div>

      <StoreScopeNotice />

      {!canCreate && !canUpdate && !canDelete && <ReadOnlyNotice what="stores" />}

      {/* Filters */}
      <Card>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <Input
                placeholder="Search stores..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                leftIcon={<Search className="h-5 w-5" />}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stores Table */}
      <Card>
        <CardContent padding="none">
          {isLoading ? (
            <div className="p-6">
              <TableSkeleton rows={5} columns={6} />
            </div>
          ) : filteredStores.length === 0 ? (
            <div className="p-12 text-center">
              <div className="mx-auto h-12 w-12 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center mb-4">
                <Store className="h-6 w-6 text-neutral-400" />
              </div>
              <h3 className="text-lg font-medium text-neutral-900 dark:text-white">
                No stores found
              </h3>
              <p className="mt-1 text-neutral-500">
                {searchQuery
                  ? 'Try adjusting your search query'
                  : 'Create your first store to get started'}
              </p>
              {!searchQuery && canCreate && (
                <Button
                  className="mt-4"
                  leftIcon={<Plus className="h-4 w-4" />}
                  onClick={() => setShowCreateModal(true)}
                >
                  Create Store
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-neutral-700">
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500">
                      Store
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500 hidden md:table-cell">
                      Type
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500 hidden lg:table-cell">
                      Location
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500">
                      Status
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500 hidden lg:table-cell">
                      Created
                    </th>
                    <th className="px-6 py-4 text-right text-xs font-semibold uppercase tracking-wider text-neutral-500">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
                  {filteredStores.map((store) => (
                    <tr
                      key={store.id}
                      className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <Link
                            href={`/stores/${store.id}`}
                            className="flex-shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                            aria-label={`Open ${store.displayName || store.name}`}
                          >
                            <StoreThumb src={store.logoUrl || store.imageUrl} />
                          </Link>
                          <div className="min-w-0">
                            <p className="font-medium text-neutral-900 dark:text-white truncate">
                              <Link
                                href={`/stores/${store.id}`}
                                className="hover:text-primary-600 dark:hover:text-primary-400"
                              >
                                {store.displayName || store.name}
                              </Link>
                              {store.isDefault && (
                                <Badge variant="warning" size="sm" className="ml-2">
                                  <Star className="h-3 w-3 mr-0.5" />
                                  Default
                                </Badge>
                              )}
                            </p>
                            {store.storeCode && (
                              <p className="text-xs font-mono text-neutral-400 truncate">
                                {store.storeCode}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 hidden md:table-cell">
                        {store.storeType && (
                          <Badge
                            variant={getStoreTypeBadgeVariant(store.storeType)}
                            size="sm"
                          >
                            {store.storeType.charAt(0).toUpperCase() + store.storeType.slice(1)}
                          </Badge>
                        )}
                      </td>
                      <td className="px-6 py-4 hidden lg:table-cell">
                        <div className="flex flex-col gap-0.5 text-sm text-neutral-500">
                          {store.city || store.country ? (
                            <span className="flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5" />
                              {[store.city, store.state, store.country].filter(Boolean).join(', ')}
                            </span>
                          ) : (
                            <span className="text-neutral-400">No location</span>
                          )}
                          {store.phone && (
                            <span className="flex items-center gap-1">
                              <Phone className="h-3.5 w-3.5" />
                              {store.phone}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <Badge
                          variant={store.isActive ? 'success' : 'error'}
                          size="sm"
                          dot
                        >
                          {store.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 hidden lg:table-cell">
                        <span className="text-sm text-neutral-500">
                          {formatRelativeTime(store.createdAt)}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-block">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              if (showActionsId === store.id) {
                                setShowActionsId(null);
                                setMenuAnchor(null);
                              } else {
                                const rect = e.currentTarget.getBoundingClientRect();
                                setMenuAnchor({
                                  top: rect.bottom + 4,
                                  right: window.innerWidth - rect.right,
                                });
                                setShowActionsId(store.id);
                              }
                            }}
                            aria-label="Store actions"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                          {showActionsId === store.id && menuAnchor && (
                            <>
                              <div
                                className="fixed inset-0 z-[998]"
                                onClick={() => { setShowActionsId(null); setMenuAnchor(null); }}
                                aria-hidden="true"
                              />
                              <div
                                className="fixed w-48 z-[999] bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200 dark:border-neutral-700 shadow-xl py-1"
                                style={{ top: menuAnchor.top, right: menuAnchor.right }}
                              >
                                <Link
                                  href={`/stores/${store.id}/inventory`}
                                  className="w-full px-4 py-2.5 text-left text-sm text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 flex items-center gap-2"
                                  tabIndex={0}
                                  onClick={() => { setShowActionsId(null); setMenuAnchor(null); }}
                                >
                                  <Package className="h-4 w-4" />
                                  Inventory
                                </Link>
                                {canUpdate && (<button
                                  type="button"
                                  onClick={() => handleOpenAssignModal(store.id)}
                                  className="w-full px-4 py-2.5 text-left text-sm text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 flex items-center gap-2"
                                  tabIndex={0}
                                >
                                  <Receipt className="h-4 w-4" />
                                  Assign Tax Rate
                                </button>)}
                                {canUpdate && !store.isDefault && (
                                  <button
                                    type="button"
                                    onClick={() => handleSetDefault(store.id)}
                                    className="w-full px-4 py-2.5 text-left text-sm text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 flex items-center gap-2"
                                    tabIndex={0}
                                  >
                                    <Star className="h-4 w-4" />
                                    Set as Default
                                  </button>
                                )}
                                {canDelete && (<><div className="h-px bg-neutral-100 dark:bg-neutral-700 mx-2 my-1" />
                                <button
                                  type="button"
                                  onClick={() => handleDeleteStore(store.id)}
                                  className="w-full px-4 py-2.5 text-left text-sm text-error-600 dark:text-error-400 hover:bg-error-50 dark:hover:bg-error-500/10 flex items-center gap-2"
                                  tabIndex={0}
                                >
                                  <Trash2 className="h-4 w-4" />
                                  Delete Store
                                </button></>)}
                              </div>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Store Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => {
          setShowCreateModal(false);
          setFormData(initialFormData);
          setFormErrors({});
        }}
        title="Create Store"
        description="Add a new store location to your organization"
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
            <Button type="submit" form="create-store-form" isLoading={isSubmitting} disabled={logoBusy}>
              Create Store
            </Button>
          </>
        }
      >
        <form id="create-store-form" onSubmit={handleCreateStore} className="space-y-6">
          {/* Basic Information */}
          <div>
            <h4 className="text-sm font-semibold text-neutral-900 dark:text-white mb-3 flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary-500" />
              Basic Information
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Store Name"
                name="name"
                value={formData.name}
                onChange={handleFormChange}
                error={formErrors.name}
                placeholder="Main Street Store"
                required
              />
              <Input
                label="Store Code"
                name="storeCode"
                value={formData.storeCode}
                onChange={handleFormChange}
                error={formErrors.storeCode}
                placeholder="MAIN-001"
                helperText="Uppercase letters, numbers, hyphens, underscores"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              <Input
                label="Display Name"
                name="displayName"
                value={formData.displayName}
                onChange={handleFormChange}
                placeholder="Main Street"
              />
              <div className="w-full">
                <label htmlFor="storeType" className="block text-sm font-medium text-neutral-700 dark:text-neutral-200 mb-1.5">
                  Store Type
                </label>
                <select
                  id="storeType"
                  name="storeType"
                  value={formData.storeType}
                  onChange={handleFormChange}
                  className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-4 py-2.5 text-sm text-neutral-900 dark:text-white transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 hover:border-neutral-400 dark:hover:border-neutral-600"
                >
                  {STORE_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="mt-4">
              <Input
                label="Description"
                name="description"
                value={formData.description}
                onChange={handleFormChange}
                placeholder="Brief description of the store"
              />
            </div>
            <div className="mt-4">
              <Input
                label="External ID"
                name="externalId"
                value={formData.externalId}
                onChange={handleFormChange}
                placeholder="ERP or external system ID"
                helperText="ID from an external system (ERP, POS provider, etc.)"
              />
            </div>
          </div>

          {/* Contact Information */}
          <div className="border-t border-neutral-200 dark:border-neutral-700 pt-4">
            <h4 className="text-sm font-semibold text-neutral-900 dark:text-white mb-3 flex items-center gap-2">
              <Mail className="h-4 w-4 text-primary-500" />
              Contact Information
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Input
                label="Email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleFormChange}
                error={formErrors.email}
                placeholder="store@example.com"
                leftIcon={<Mail className="h-5 w-5" />}
              />
              <Input
                label="Phone"
                name="phone"
                value={formData.phone}
                onChange={handleFormChange}
                placeholder="+1 (555) 000-0000"
                leftIcon={<Phone className="h-5 w-5" />}
              />
              <Input
                label="Fax"
                name="fax"
                value={formData.fax}
                onChange={handleFormChange}
                placeholder="+1 (555) 000-0001"
              />
            </div>
          </div>

          {/* Address */}
          <div className="border-t border-neutral-200 dark:border-neutral-700 pt-4">
            <h4 className="text-sm font-semibold text-neutral-900 dark:text-white mb-3 flex items-center gap-2">
              <MapPin className="h-4 w-4 text-primary-500" />
              Address
            </h4>
            <div className="space-y-4">
              <Input
                label="Address Line 1"
                name="addressLine1"
                value={formData.addressLine1}
                onChange={handleFormChange}
                placeholder="123 Main Street"
                leftIcon={<MapPin className="h-5 w-5" />}
              />
              <Input
                label="Address Line 2"
                name="addressLine2"
                value={formData.addressLine2}
                onChange={handleFormChange}
                placeholder="Suite 100, Floor 2"
              />
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Input label="City" name="city" value={formData.city} onChange={handleFormChange} placeholder="New York" />
                <Input label="State" name="state" value={formData.state} onChange={handleFormChange} placeholder="NY" />
                <Input label="Postal Code" name="postalCode" value={formData.postalCode} onChange={handleFormChange} placeholder="10001" />
                <Input label="Country" name="country" value={formData.country} onChange={handleFormChange} error={formErrors.country} placeholder="US" helperText="2-letter ISO" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input label="Latitude" name="latitude" value={formData.latitude} onChange={handleFormChange} placeholder="40.7128" />
                <Input label="Longitude" name="longitude" value={formData.longitude} onChange={handleFormChange} placeholder="-74.0060" />
              </div>
            </div>
          </div>

          {/* Currency, Timezone & Locale */}
          <div className="border-t border-neutral-200 dark:border-neutral-700 pt-4">
            <h4 className="text-sm font-semibold text-neutral-900 dark:text-white mb-3 flex items-center gap-2">
              <Globe className="h-4 w-4 text-primary-500" />
              Regional Settings
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="w-full">
                <label htmlFor="currency" className="block text-sm font-medium text-neutral-700 dark:text-neutral-200 mb-1.5">Currency</label>
                <select id="currency" name="currency" value={formData.currency} onChange={handleFormChange} className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-4 py-2.5 text-sm text-neutral-900 dark:text-white transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 hover:border-neutral-400 dark:hover:border-neutral-600">
                  {CURRENCIES.map((c) => (<option key={c} value={c}>{c}</option>))}
                </select>
              </div>
              <div className="w-full">
                <label htmlFor="timezone" className="block text-sm font-medium text-neutral-700 dark:text-neutral-200 mb-1.5">Timezone</label>
                <select id="timezone" name="timezone" value={formData.timezone} onChange={handleFormChange} className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-4 py-2.5 text-sm text-neutral-900 dark:text-white transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 hover:border-neutral-400 dark:hover:border-neutral-600">
                  {TIMEZONES.map((tz) => (<option key={tz} value={tz}>{tz}</option>))}
                </select>
              </div>
              <Input label="Locale" name="locale" value={formData.locale} onChange={handleFormChange} placeholder="en-US" helperText="e.g. en-US, fr-FR" />
            </div>
          </div>

          {/* Manager */}
          <div className="border-t border-neutral-200 dark:border-neutral-700 pt-4">
            <h4 className="text-sm font-semibold text-neutral-900 dark:text-white mb-3 flex items-center gap-2">
              <Store className="h-4 w-4 text-primary-500" />
              Manager
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Input label="Manager Name" name="managerName" value={formData.managerName} onChange={handleFormChange} placeholder="John Doe" />
              <Input label="Manager Email" name="managerEmail" type="email" value={formData.managerEmail} onChange={handleFormChange} error={formErrors.managerEmail} placeholder="manager@example.com" />
              <Input label="Manager Phone" name="managerPhone" value={formData.managerPhone} onChange={handleFormChange} placeholder="+1 (555) 000-0000" />
            </div>
          </div>

          {/* Payment Methods */}
          <div className="border-t border-neutral-200 dark:border-neutral-700 pt-4">
            <h4 className="text-sm font-semibold text-neutral-900 dark:text-white mb-3 flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-primary-500" />
              Payment Methods
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="flex items-center gap-2 cursor-pointer p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors">
                <input type="checkbox" name="acceptsCash" checked={formData.acceptsCash} onChange={handleFormChange} className="h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500" />
                <span className="text-sm text-neutral-700 dark:text-neutral-300">Accepts Cash</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors">
                <input type="checkbox" name="acceptsCards" checked={formData.acceptsCards} onChange={handleFormChange} className="h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500" />
                <span className="text-sm text-neutral-700 dark:text-neutral-300">Accepts Cards</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors">
                <input type="checkbox" name="acceptsOnlinePayments" checked={formData.acceptsOnlinePayments} onChange={handleFormChange} className="h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500" />
                <span className="text-sm text-neutral-700 dark:text-neutral-300">Online Payments</span>
              </label>
            </div>
          </div>

          {/* Fulfillment Services */}
          <div className="border-t border-neutral-200 dark:border-neutral-700 pt-4">
            <h4 className="text-sm font-semibold text-neutral-900 dark:text-white mb-3 flex items-center gap-2">
              <Truck className="h-4 w-4 text-primary-500" />
              Fulfillment Services
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="flex items-center gap-2 cursor-pointer p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors">
                <input type="checkbox" name="hasPickup" checked={formData.hasPickup} onChange={handleFormChange} className="h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500" />
                <span className="text-sm text-neutral-700 dark:text-neutral-300">In-store Pickup</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors">
                <input type="checkbox" name="hasDelivery" checked={formData.hasDelivery} onChange={handleFormChange} className="h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500" />
                <span className="text-sm text-neutral-700 dark:text-neutral-300">Delivery</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors">
                <input type="checkbox" name="hasCurbside" checked={formData.hasCurbside} onChange={handleFormChange} className="h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500" />
                <span className="text-sm text-neutral-700 dark:text-neutral-300">Curbside Pickup</span>
              </label>
            </div>
          </div>

          {/* Inventory Settings */}
          <div className="border-t border-neutral-200 dark:border-neutral-700 pt-4">
            <h4 className="text-sm font-semibold text-neutral-900 dark:text-white mb-3 flex items-center gap-2">
              <Package className="h-4 w-4 text-primary-500" />
              Inventory
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="flex items-center gap-2 cursor-pointer p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors">
                <input type="checkbox" name="trackInventory" checked={formData.trackInventory} onChange={handleFormChange} className="h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500" />
                <span className="text-sm text-neutral-700 dark:text-neutral-300">Track Inventory</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors">
                <input type="checkbox" name="allowNegativeInventory" checked={formData.allowNegativeInventory} onChange={handleFormChange} className="h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500" />
                <span className="text-sm text-neutral-700 dark:text-neutral-300">Allow Negative Stock</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors">
                <input type="checkbox" name="isWarehouse" checked={formData.isWarehouse} onChange={handleFormChange} className="h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500" />
                <span className="text-sm text-neutral-700 dark:text-neutral-300">Is Warehouse</span>
              </label>
            </div>
          </div>

          {/* Tax & Fiscal */}
          <div className="border-t border-neutral-200 dark:border-neutral-700 pt-4">
            <h4 className="text-sm font-semibold text-neutral-900 dark:text-white mb-3 flex items-center gap-2">
              <Receipt className="h-4 w-4 text-primary-500" />
              Tax &amp; Fiscal
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Input label="Tax Number" name="taxNumber" value={formData.taxNumber} onChange={handleFormChange} placeholder="Tax identification number" />
              <Input label="Fiscal Registration No." name="fiscalRegistrationNumber" value={formData.fiscalRegistrationNumber} onChange={handleFormChange} placeholder="Fiscal registration number" />
              <Input label="Receipt Prefix" name="receiptPrefix" value={formData.receiptPrefix} onChange={handleFormChange} placeholder="RCP-" helperText="Prefix for receipt numbers" />
            </div>
          </div>

          {/* Online Presence */}
          <div className="border-t border-neutral-200 dark:border-neutral-700 pt-4">
            <h4 className="text-sm font-semibold text-neutral-900 dark:text-white mb-3 flex items-center gap-2">
              <LinkIcon className="h-4 w-4 text-primary-500" />
              Online Presence
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input label="Website" name="website" value={formData.website} onChange={handleFormChange} error={formErrors.website} placeholder="https://store.example.com" leftIcon={<Globe className="h-5 w-5" />} />
              <ImageUpload
                label="Store logo"
                kind="stores"
                value={formData.logoUrl}
                onChange={(url) => setFormData((prev) => ({ ...prev, logoUrl: url ?? '' }))}
                onBusyChange={setLogoBusy}
                error={formErrors.logoUrl}
              />
            </div>
          </div>

          {/* Notes */}
          <div className="border-t border-neutral-200 dark:border-neutral-700 pt-4">
            <h4 className="text-sm font-semibold text-neutral-900 dark:text-white mb-3 flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary-500" />
              Notes
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input label="Notes" name="notes" value={formData.notes} onChange={handleFormChange} placeholder="Public notes about the store" />
              <Input label="Internal Notes" name="internalNotes" value={formData.internalNotes} onChange={handleFormChange} placeholder="Internal notes (not visible to customers)" />
            </div>
          </div>

          {/* Options */}
          <div className="border-t border-neutral-200 dark:border-neutral-700 pt-4">
            <h4 className="text-sm font-semibold text-neutral-900 dark:text-white mb-3 flex items-center gap-2">
              <Calendar className="h-4 w-4 text-primary-500" />
              Options
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input label="Opening Date" name="openingDate" type="date" value={formData.openingDate ? formData.openingDate.split('T')[0] : ''} onChange={(e) => setFormData((prev) => ({ ...prev, openingDate: e.target.value ? new Date(e.target.value).toISOString() : '' }))} />
              <div className="flex items-end pb-1">
                <label className="flex items-center gap-2 cursor-pointer p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors w-full">
                  <input type="checkbox" name="isDefault" checked={formData.isDefault} onChange={handleFormChange} className="h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500" />
                  <span className="text-sm text-neutral-700 dark:text-neutral-300">Set as default store</span>
                </label>
              </div>
            </div>
          </div>

        </form>
      </Modal>

      {/* Assign Tax Rate Modal */}
      <Modal
        isOpen={showAssignModal}
        onClose={() => {
          setShowAssignModal(false);
          setSelectedStoreId(null);
          setSelectedTaxRateId('');
        }}
        title="Assign Tax Rate"
        description="Select a tax rate to assign to this store"
        size="sm"
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setShowAssignModal(false);
                setSelectedStoreId(null);
                setSelectedTaxRateId('');
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleAssignTaxRate}
              isLoading={isAssigning}
              disabled={!selectedTaxRateId || taxRates.length === 0}
            >
              Assign Tax Rate
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {isTaxRatesLoading ? (
            <div className="py-8 text-center text-neutral-500">Loading tax rates...</div>
          ) : taxRates.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-neutral-500">No active tax rates found</p>
              <p className="mt-1 text-sm text-neutral-400">
                Create a tax rate first before assigning
              </p>
            </div>
          ) : (
              <div className="w-full">
                <label
                  htmlFor="taxRateSelect"
                  className="block text-sm font-medium text-neutral-700 dark:text-neutral-200 mb-1.5"
                >
                  Tax Rate
                </label>
                <select
                  id="taxRateSelect"
                  value={selectedTaxRateId}
                  onChange={(e) => setSelectedTaxRateId(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-4 py-2.5 text-sm text-neutral-900 dark:text-white transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 hover:border-neutral-400 dark:hover:border-neutral-600"
                >
                  <option value="">Select a tax rate...</option>
                  {taxRates.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.name} — {tr.ratePercent}% ({tr.taxType}, {tr.country})
                    </option>
                  ))}
                </select>
              </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
