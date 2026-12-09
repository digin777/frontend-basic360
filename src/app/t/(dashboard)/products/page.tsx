'use client';

import { formatMoney } from '@/lib/currency';
import { useBaseCurrency } from '@/hooks/useBaseCurrency';
import { Select } from '@/components/ui/Select';
import { Pagination } from '@/components/ui/Pagination';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import type { PaginationMeta } from '@/lib/api/pagination';
import { useState, useEffect, useCallback } from 'react';
import { useToast } from '@/components/ui/Toast';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { TableSkeleton } from '@/components/ui/Loading';
import { useCanManage } from '@/hooks/useCanManage';
import { ReadOnlyNotice } from '@/components/ui/ReadOnlyNotice';
import { Modal } from '@/components/ui/Modal';
import { ImageUpload } from '@/components/ui/ImageUpload';
import { useCatalogLookups } from '@/hooks/useCatalogLookups';
import { productApi } from '@/lib/api/products';
import { getErrorMessage } from '@/lib/api/index';
import { formatRelativeTime } from '@/lib/utils';
import type { ProductListItem, CreateProductData } from '@/types';
import {
  Search,
  Plus,
  Package,
  MoreVertical,
  Trash2,
  Eye,
  Pencil,
  Tag,
  DollarSign,
  BarChart2,
  Star,
} from 'lucide-react';
import Link from 'next/link';

const PRODUCT_TYPES = [
  { value: 'physical', label: 'Physical' },
  { value: 'digital', label: 'Digital' },
  { value: 'service', label: 'Service' },
];

const WEIGHT_UNITS = ['kg', 'lb', 'oz', 'g'] as const;


const UNIT_OF_MEASURES = [
  'unit', 'piece', 'kg', 'g', 'lb', 'oz', 'liter', 'ml', 'box', 'pack', 'dozen',
];

const initialFormData: CreateProductData = {
  name: '',
  shortDescription: '',
  description: '',
  sku: '',
  barcode: '',
  brand: '',
  productType: 'physical',
  sellingPrice: 0,
  costPrice: 0,
  compareAtPrice: undefined,
  unitOfMeasure: 'unit',
  stock: 0,
  lowStockThreshold: 10,
  reorderPoint: 10,
  reorderQuantity: 50,
  trackInventory: true,
  allowBackorder: false,
  taxable: true,
  isActive: true,
  isFeatured: false,
  imageUrl: '',
};

export default function ProductsPage() {
  const { success, error: showError } = useToast();
  const baseCurrency = useBaseCurrency();
  const { categoryOptions, categoryPathById, suppliers: supplierOptions, taxRates } = useCatalogLookups();

  const [products, setProducts] = useState<ProductListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebouncedValue(searchQuery);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<PaginationMeta>();
  const [imageBusy, setImageBusy] = useState(false);
  const canCreate = useCanManage('products.create');
  const canUpdate = useCanManage('products.update');
  const canDelete = useCanManage('products.delete');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState<CreateProductData>(initialFormData);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [activeFormTab, setActiveFormTab] = useState<'basic' | 'pricing' | 'inventory' | 'advanced'>('basic');
  const [showActionsId, setShowActionsId] = useState<string | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<{ top: number; right: number } | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchProducts = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await productApi.getAll({
        page,
        limit: 20,
        search: debouncedSearch || undefined,
        categoryId: categoryFilter || undefined,
        supplierId: supplierFilter || undefined,
      });
      setProducts(response.data?.data ?? []);
      setPagination(response.data?.pagination);
    } catch (err) {
      showError('Failed to load products', getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, [page, debouncedSearch, categoryFilter, supplierFilter, showError]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, categoryFilter, supplierFilter]);

  // Search/filter run on the server so results aren't limited to the first page.
  const filteredProducts = products;

  const handleFormChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : type === 'number' ? (value === '' ? 0 : parseFloat(value)) : value,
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
    if (!formData.name?.trim()) errors.name = 'Product name is required';
    if (formData.sellingPrice === undefined || formData.sellingPrice < 0)
      errors.sellingPrice = 'Selling price must be 0 or greater';
    if (formData.costPrice === undefined || formData.costPrice < 0)
      errors.costPrice = 'Cost price must be 0 or greater';
    if (formData.imageUrl && !/^https?:\/\/.+/.test(formData.imageUrl))
      errors.imageUrl = 'Must be a valid URL';
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      const payload: Partial<CreateProductData> = {};
      for (const [key, val] of Object.entries(formData)) {
        if (val !== '' && val !== undefined && val !== null) {
          (payload as Record<string, unknown>)[key] = val;
        }
      }
      payload.sellingPrice = formData.sellingPrice;
      payload.costPrice = formData.costPrice;

      await productApi.create(payload as CreateProductData);
      success('Product created', 'The product has been created successfully');
      setShowCreateModal(false);
      setFormData(initialFormData);
      setFormErrors({});
      setActiveFormTab('basic');
      await fetchProducts();
    } catch (err) {
      showError('Failed to create product', getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    setShowActionsId(null);
    setDeletingId(productId);
    try {
      await productApi.delete(productId);
      success('Product deleted', 'The product has been removed');
      await fetchProducts();
    } catch (err) {
      showError('Failed to delete product', getErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  const getProductTypeBadgeVariant = (
    type: string | null,
  ): 'primary' | 'info' | 'success' | 'secondary' => {
    const map: Record<string, 'primary' | 'info' | 'success' | 'secondary'> = {
      physical: 'primary',
      digital: 'info',
      service: 'success',
    };
    return map[type ?? ''] ?? 'secondary';
  };

  const formatPrice = (price: string, currency: string | null): string => formatMoney(price, currency);

  const getStockBadgeVariant = (
    stock: number,
    threshold: number | null,
  ): 'success' | 'warning' | 'error' => {
    if (stock === 0) return 'error';
    if (threshold !== null && stock <= threshold) return 'warning';
    return 'success';
  };

  const FormTabButton = ({
    tab,
    label,
  }: {
    tab: typeof activeFormTab;
    label: string;
  }) => (
    <button
      type="button"
      onClick={() => setActiveFormTab(tab)}
      className={`px-4 py-2 text-sm font-medium rounded-lg transition-all ${
        activeFormTab === tab
          ? 'bg-primary-500/10 text-primary-600 dark:text-primary-400'
          : 'text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white">
            Products
          </h1>
          <p className="mt-1 text-neutral-600 dark:text-neutral-400">
            Global product catalogue — available across all stores
          </p>
        </div>
        {canCreate && (
          <Button
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setShowCreateModal(true)}
          >
            Add Product
          </Button>
        )}
      </div>

      {!canCreate && !canUpdate && !canDelete && <ReadOnlyNotice what="products" />}

      {/* Search */}
      <Card>
        <CardContent>
          <div className="flex flex-col md:flex-row gap-3">
            <div className="flex-1">
              <Input
                placeholder="Search by name, SKU, barcode or brand..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                leftIcon={<Search className="h-5 w-5" />}
                aria-label="Search products"
              />
            </div>
            <div className="md:w-52">
              <Select aria-label="Filter by category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                <option value="">All categories</option>
                {categoryOptions.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </Select>
            </div>
            <div className="md:w-52">
              <Select aria-label="Filter by supplier" value={supplierFilter} onChange={(e) => setSupplierFilter(e.target.value)}>
                <option value="">All suppliers</option>
                {supplierOptions.map((sp) => <option key={sp.id} value={sp.id}>{sp.name}</option>)}
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Products Table */}
      <Card>
        <CardContent padding="none">
          {isLoading ? (
            <div className="p-6">
              <TableSkeleton rows={5} columns={6} />
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="p-12 text-center">
              <div className="mx-auto h-12 w-12 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center mb-4">
                <Package className="h-6 w-6 text-neutral-400" />
              </div>
              <h3 className="text-lg font-medium text-neutral-900 dark:text-white">
                No products found
              </h3>
              <p className="mt-1 text-neutral-500">
                {searchQuery || categoryFilter || supplierFilter
                  ? 'Try adjusting your search or filters'
                  : 'Add your first product to get started'}
              </p>
              {!searchQuery && !categoryFilter && !supplierFilter && canCreate && (
                <Button
                  className="mt-4"
                  leftIcon={<Plus className="h-4 w-4" />}
                  onClick={() => setShowCreateModal(true)}
                >
                  Add Product
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-neutral-700">
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500">
                      Product
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500 hidden md:table-cell">
                      Type
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500 hidden sm:table-cell">
                      Price
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500">
                      Global Stock
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500">
                      Status
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500 hidden lg:table-cell">
                      Added
                    </th>
                    <th className="px-6 py-4 text-right text-xs font-semibold uppercase tracking-wider text-neutral-500">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
                  {filteredProducts.map((product) => (
                    <tr
                      key={product.id}
                      className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center flex-shrink-0 overflow-hidden">
                            {product.imageUrl ? (
                              <img
                                src={product.imageUrl}
                                alt={product.name}
                                className="h-full w-full object-cover rounded-xl"
                              />
                            ) : (
                              <Package className="h-5 w-5 text-neutral-400" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <Link
                              href={`/products/${product.id}`}
                              className="font-medium text-neutral-900 dark:text-white hover:text-primary-600 dark:hover:text-primary-400 transition-colors truncate block"
                            >
                              {product.name}
                              {product.isFeatured && (
                                <Star className="inline h-3.5 w-3.5 ml-1 text-amber-400 fill-amber-400" />
                              )}
                            </Link>
                            {product.sku && (
                              <p className="text-xs font-mono text-neutral-400">
                                SKU: {product.sku}
                              </p>
                            )}
                            {product.brand && (
                              <p className="text-xs text-neutral-400">{product.brand}</p>
                            )}
                            {product.categoryId && categoryPathById.get(product.categoryId) && (
                              <p className="text-xs text-primary-500">{categoryPathById.get(product.categoryId)}</p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4 hidden md:table-cell">
                        {product.productType && (
                          <Badge
                            variant={getProductTypeBadgeVariant(product.productType)}
                            size="sm"
                          >
                            {product.productType.charAt(0).toUpperCase() +
                              product.productType.slice(1)}
                          </Badge>
                        )}
                      </td>

                      <td className="px-6 py-4 hidden sm:table-cell">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-sm font-semibold text-neutral-900 dark:text-white">
                            {formatPrice(product.sellingPrice, product.currency)}
                          </span>
                          <span className="text-xs text-neutral-400">
                            Cost: {formatPrice(product.costPrice, product.currency)}
                          </span>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <Badge
                          variant={getStockBadgeVariant(product.stock, null)}
                          size="sm"
                          dot
                        >
                          {product.stock} units
                        </Badge>
                      </td>

                      <td className="px-6 py-4">
                        <Badge
                          variant={product.isActive ? 'success' : 'error'}
                          size="sm"
                          dot
                        >
                          {product.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>

                      <td className="px-6 py-4 text-sm text-neutral-500 hidden lg:table-cell">
                        {formatRelativeTime(product.createdAt)}
                      </td>

                      <td className="px-6 py-4 text-right">
                        <div className="inline-block">
                          <button
                            type="button"
                            onClick={(e) => {
                              if (showActionsId === product.id) {
                                setShowActionsId(null);
                                setMenuAnchor(null);
                              } else {
                                const rect = e.currentTarget.getBoundingClientRect();
                                setMenuAnchor({
                                  top: rect.bottom + 4,
                                  right: window.innerWidth - rect.right,
                                });
                                setShowActionsId(product.id);
                              }
                            }}
                            className="p-2 rounded-lg text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                            aria-label="Product actions"
                            aria-expanded={showActionsId === product.id}
                            tabIndex={0}
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>

                          {showActionsId === product.id && menuAnchor && (
                            <>
                              <div
                                className="fixed inset-0 z-[998]"
                                onClick={() => { setShowActionsId(null); setMenuAnchor(null); }}
                                aria-hidden="true"
                              />
                              <div
                                className="fixed w-44 z-[999] rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 shadow-xl py-1"
                                style={{ top: menuAnchor.top, right: menuAnchor.right }}
                              >
                                <Link
                                  href={`/products/${product.id}`}
                                  className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors"
                                  onClick={() => { setShowActionsId(null); setMenuAnchor(null); }}
                                >
                                  <Eye className="h-4 w-4" />
                                  View Details
                                </Link>
                                {canUpdate && (<Link
                                  href={`/products/${product.id}?edit=true`}
                                  className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors"
                                  onClick={() => { setShowActionsId(null); setMenuAnchor(null); }}
                                >
                                  <Pencil className="h-4 w-4" />
                                  Edit Product
                                </Link>)}
                                {canDelete && (<><div className="h-px bg-neutral-200 dark:bg-neutral-700 mx-2 my-1" />
                                <button
                                  type="button"
                                  onClick={() => { handleDeleteProduct(product.id); setMenuAnchor(null); }}
                                  disabled={deletingId === product.id}
                                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-error-600 dark:text-error-400 hover:bg-error-50 dark:hover:bg-error-500/10 transition-colors disabled:opacity-50"
                                >
                                  <Trash2 className="h-4 w-4" />
                                  Delete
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
              <Pagination pagination={pagination} onPageChange={setPage} />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Product Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => {
          setShowCreateModal(false);
          setFormData(initialFormData);
          setFormErrors({});
          setActiveFormTab('basic');
        }}
        title="Add Product"
        description="Fill in the details to add a new product to your catalogue"
        size="xl"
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
                setActiveFormTab('basic');
              }}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" form="create-product-form" isLoading={isSubmitting} disabled={imageBusy}>
              Create Product
            </Button>
          </>
        }
      >
        <form id="create-product-form" onSubmit={handleCreateProduct} className="space-y-6">
          <div className="flex flex-wrap gap-1 border-b border-neutral-200 dark:border-neutral-700 pb-3">
            <FormTabButton tab="basic" label="Basic Info" />
            <FormTabButton tab="pricing" label="Pricing" />
            <FormTabButton tab="inventory" label="Inventory" />
            <FormTabButton tab="advanced" label="Advanced" />
          </div>

          {activeFormTab === 'basic' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Product Name <span className="text-error-500">*</span>
                  </label>
                  <Input
                    name="name"
                    value={formData.name}
                    onChange={handleFormChange}
                    placeholder="e.g. Premium Coffee Beans"
                    leftIcon={<Package className="h-4 w-4" />}
                    error={formErrors.name}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    SKU
                  </label>
                  <Input
                    name="sku"
                    value={formData.sku ?? ''}
                    onChange={handleFormChange}
                    placeholder="e.g. COF-001"
                    leftIcon={<Tag className="h-4 w-4" />}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Barcode
                  </label>
                  <Input
                    name="barcode"
                    value={formData.barcode ?? ''}
                    onChange={handleFormChange}
                    placeholder="e.g. 1234567890123"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Brand
                  </label>
                  <Input
                    name="brand"
                    value={formData.brand ?? ''}
                    onChange={handleFormChange}
                    placeholder="e.g. Nespresso"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Category
                  </label>
                  <select
                    name="categoryId"
                    value={formData.categoryId ?? ''}
                    onChange={handleFormChange}
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                  >
                    <option value="">No category</option>
                    {categoryOptions.map((c) => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Supplier
                  </label>
                  <select
                    name="supplierId"
                    value={formData.supplierId ?? ''}
                    onChange={handleFormChange}
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                  >
                    <option value="">No supplier</option>
                    {supplierOptions.map((sp) => (
                      <option key={sp.id} value={sp.id}>{sp.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Product Type
                  </label>
                  <select
                    name="productType"
                    value={formData.productType ?? 'physical'}
                    onChange={handleFormChange}
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                  >
                    {PRODUCT_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Unit of Measure
                  </label>
                  <select
                    name="unitOfMeasure"
                    value={formData.unitOfMeasure ?? 'unit'}
                    onChange={handleFormChange}
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                  >
                    {UNIT_OF_MEASURES.map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Short Description
                  </label>
                  <Input
                    name="shortDescription"
                    value={formData.shortDescription ?? ''}
                    onChange={handleFormChange}
                    placeholder="Brief product summary"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Description
                  </label>
                  <textarea
                    name="description"
                    value={formData.description ?? ''}
                    onChange={handleFormChange}
                    rows={3}
                    placeholder="Detailed product description..."
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all resize-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <ImageUpload
                    label="Product image"
                    kind="products"
                    value={formData.imageUrl}
                    onChange={(url) => setFormData((prev) => ({ ...prev, imageUrl: url ?? '' }))}
                    onBusyChange={setImageBusy}
                    error={formErrors.imageUrl}
                  />
                </div>
                <div className="sm:col-span-2">
                  <h4 className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-3">
                    Options
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {(
                      [
                        { name: 'isActive', label: 'Active' },
                        { name: 'isFeatured', label: 'Featured' },
                        { name: 'taxable', label: 'Taxable' },
                      ] as const
                    ).map(({ name, label }) => (
                      <label key={name} className="flex items-center gap-2 cursor-pointer group">
                        <input
                          type="checkbox"
                          name={name}
                          checked={!!formData[name]}
                          onChange={handleFormChange}
                          className="h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500 cursor-pointer"
                        />
                        <span className="text-sm text-neutral-700 dark:text-neutral-300">{label}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Tax rate</label>
                  <select
                    name="taxRateId"
                    value={formData.taxRateId ?? ''}
                    onChange={handleFormChange}
                    disabled={formData.taxable === false}
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all disabled:opacity-60"
                  >
                    <option value="">Use the category&apos;s rate, else the store&apos;s</option>
                    {taxRates.filter((t) => t.isActive).map((t) => (
                      <option key={t.id} value={t.id}>{t.name} ({t.ratePercent}%)</option>
                    ))}
                  </select>
                  <p className="mt-1 text-xs text-neutral-500">
                    {formData.taxable === false
                      ? 'Not taxable: no tax is charged on this product.'
                      : 'Only pick one if this product is taxed differently from its category (e.g. a 5% item in an 18% category).'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeFormTab === 'pricing' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Currency
                  </label>
                  <Input value={baseCurrency} disabled readOnly aria-label="Company currency" helperText="Set once for the company. Each store sets its own selling price in its currency." />
                </div>
                <div />
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Selling Price <span className="text-error-500">*</span>
                  </label>
                  <Input
                    type="number"
                    name="sellingPrice"
                    value={formData.sellingPrice?.toString() ?? '0'}
                    onChange={handleFormChange}
                    placeholder="0.00"
                    min="0"
                    step="0.01"
                    leftIcon={<DollarSign className="h-4 w-4" />}
                    error={formErrors.sellingPrice}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Cost Price <span className="text-error-500">*</span>
                  </label>
                  <Input
                    type="number"
                    name="costPrice"
                    value={formData.costPrice?.toString() ?? '0'}
                    onChange={handleFormChange}
                    placeholder="0.00"
                    min="0"
                    step="0.01"
                    leftIcon={<DollarSign className="h-4 w-4" />}
                    error={formErrors.costPrice}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Compare at Price
                  </label>
                  <Input
                    type="number"
                    name="compareAtPrice"
                    value={formData.compareAtPrice?.toString() ?? ''}
                    onChange={handleFormChange}
                    placeholder="0.00"
                    min="0"
                    step="0.01"
                    leftIcon={<DollarSign className="h-4 w-4" />}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Wholesale Price
                  </label>
                  <Input
                    type="number"
                    name="wholesalePrice"
                    value={formData.wholesalePrice?.toString() ?? ''}
                    onChange={handleFormChange}
                    placeholder="0.00"
                    min="0"
                    step="0.01"
                    leftIcon={<DollarSign className="h-4 w-4" />}
                  />
                </div>
                {(formData.sellingPrice ?? 0) > 0 && (formData.costPrice ?? 0) >= 0 && (
                  <div className="sm:col-span-2 p-4 rounded-xl bg-primary-500/5 border border-primary-500/20">
                    <div className="flex items-center gap-2 mb-2">
                      <BarChart2 className="h-4 w-4 text-primary-500" />
                      <span className="text-sm font-medium text-primary-700 dark:text-primary-400">
                        Margin Preview
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-neutral-500">Gross Profit:</span>{' '}
                        <span className="font-semibold text-neutral-900 dark:text-white">
                          {formatMoney((formData.sellingPrice ?? 0) - (formData.costPrice ?? 0), baseCurrency)}
                        </span>
                      </div>
                      <div>
                        <span className="text-neutral-500">Margin:</span>{' '}
                        <span className="font-semibold text-neutral-900 dark:text-white">
                          {(formData.sellingPrice ?? 0) > 0
                            ? ((((formData.sellingPrice ?? 0) - (formData.costPrice ?? 0)) / (formData.sellingPrice ?? 1)) * 100).toFixed(1)
                            : '0'}%
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeFormTab === 'inventory' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Initial Global Stock
                  </label>
                  <Input
                    type="number"
                    name="stock"
                    value={formData.stock?.toString() ?? '0'}
                    onChange={handleFormChange}
                    placeholder="0"
                    min="0"
                    step="1"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Low Stock Threshold
                  </label>
                  <Input
                    type="number"
                    name="lowStockThreshold"
                    value={formData.lowStockThreshold?.toString() ?? '10'}
                    onChange={handleFormChange}
                    placeholder="10"
                    min="0"
                    step="1"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Reorder Point
                  </label>
                  <Input
                    type="number"
                    name="reorderPoint"
                    value={formData.reorderPoint?.toString() ?? '10'}
                    onChange={handleFormChange}
                    placeholder="10"
                    min="0"
                    step="1"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Reorder Quantity
                  </label>
                  <Input
                    type="number"
                    name="reorderQuantity"
                    value={formData.reorderQuantity?.toString() ?? '50'}
                    onChange={handleFormChange}
                    placeholder="50"
                    min="0"
                    step="1"
                  />
                </div>
                <div className="sm:col-span-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(
                      [
                        { name: 'trackInventory', label: 'Track Inventory', desc: 'Monitor stock levels' },
                        { name: 'allowBackorder', label: 'Allow Backorder', desc: 'Sell when out of stock' },
                      ] as const
                    ).map(({ name, label, desc }) => (
                      <label
                        key={name}
                        className="flex items-start gap-3 p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 cursor-pointer hover:border-primary-300 dark:hover:border-primary-700 transition-colors"
                      >
                        <input
                          type="checkbox"
                          name={name}
                          checked={!!formData[name]}
                          onChange={handleFormChange}
                          className="mt-0.5 h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500 cursor-pointer"
                        />
                        <div>
                          <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">{label}</p>
                          <p className="text-xs text-neutral-400">{desc}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeFormTab === 'advanced' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Weight
                  </label>
                  <Input
                    type="number"
                    name="weight"
                    value={formData.weight?.toString() ?? ''}
                    onChange={handleFormChange}
                    placeholder="0.00"
                    min="0"
                    step="0.001"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Weight Unit
                  </label>
                  <select
                    name="weightUnit"
                    value={formData.weightUnit ?? 'kg'}
                    onChange={handleFormChange}
                    className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                  >
                    {WEIGHT_UNITS.map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

        </form>
      </Modal>
    </div>
  );
}
