'use client';

import { formatMoney } from '@/lib/currency';
import { useBaseCurrency } from '@/hooks/useBaseCurrency';
import { useCatalogLookups } from '@/hooks/useCatalogLookups';
import { useState, useEffect, use } from 'react';
import { useToast } from '@/components/ui/Toast';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { useCanManage } from '@/hooks/useCanManage';
import { ImageUpload } from '@/components/ui/ImageUpload';
import { LoadingPage } from '@/components/ui/Loading';
import { productApi } from '@/lib/api/products';
import { getErrorMessage } from '@/lib/api/index';
import { formatRelativeTime } from '@/lib/utils';
import type { Product, UpdateProductData } from '@/types';
import {
  Package,
  Pencil,
  ArrowLeft,
  Tag,
  DollarSign,
  BarChart2,
  Warehouse,
  Star,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Image as ImageIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

const PRODUCT_TYPES = [
  { value: 'physical', label: 'Physical' },
  { value: 'digital', label: 'Digital' },
  { value: 'service', label: 'Service' },
];

const WEIGHT_UNITS = ['kg', 'lb', 'oz', 'g'] as const;
const UNIT_OF_MEASURES = [
  'unit', 'piece', 'kg', 'g', 'lb', 'oz', 'liter', 'ml', 'box', 'pack', 'dozen',
];

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();

  const { success, error: showError } = useToast();
  const baseCurrency = useBaseCurrency();
  const { categoryOptions, categoryPathById, suppliers: supplierOptions, taxRates } = useCatalogLookups();
  const [product, setProduct] = useState<Product | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [imageBusy, setImageBusy] = useState(false);
  const canUpdate = useCanManage('products.update');
  // ?edit=true only opens the editor for someone who may edit.
  const [showEditModal, setShowEditModal] = useState(searchParams.get('edit') === 'true' && canUpdate);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editData, setEditData] = useState<UpdateProductData>({});
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [activeFormTab, setActiveFormTab] = useState<'basic' | 'pricing' | 'inventory' | 'advanced'>('basic');

  const loadProduct = async () => {
    setIsLoading(true);
    try {
      const response = await productApi.getById(productId);
      if (response.data?.product) {
        setProduct(response.data.product);
        const p = response.data.product;
        setEditData({
          name: p.name,
          description: p.description ?? '',
          shortDescription: p.shortDescription ?? '',
          sku: p.sku ?? '',
          barcode: p.barcode ?? '',
          brand: p.brand ?? '',
          categoryId: p.categoryId ?? '',
          supplierId: p.supplierId ?? '',
          productType: (p.productType as 'physical' | 'digital' | 'service') ?? 'physical',
          sellingPrice: parseFloat(p.sellingPrice),
          costPrice: parseFloat(p.costPrice),
          compareAtPrice: p.compareAtPrice ? parseFloat(p.compareAtPrice) : undefined,
          unitOfMeasure: p.unitOfMeasure ?? 'unit',
          weight: p.weight ? parseFloat(p.weight) : undefined,
          weightUnit: (p.weightUnit as 'kg' | 'lb' | 'oz' | 'g') ?? 'kg',
          stock: p.stock,
          lowStockThreshold: p.lowStockThreshold ?? 10,
          reorderPoint: p.reorderPoint ?? 10,
          reorderQuantity: p.reorderQuantity ?? 50,
          trackInventory: p.trackInventory,
          allowBackorder: p.allowBackorder,
          taxable: p.taxable,
          taxRateId: p.taxRateId ?? '',
          isActive: p.isActive,
          isFeatured: p.isFeatured,
          imageUrl: p.imageUrl ?? '',
        });
      }
    } catch (err) {
      showError('Failed to load product', getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadProduct();
  }, [productId]);

  const handleEditChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;
    setEditData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : type === 'number' ? (value === '' ? undefined : parseFloat(value)) : value,
    }));
    if (formErrors[name]) {
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const validateEdit = (): boolean => {
    const errors: Record<string, string> = {};
    if (!editData.name?.trim()) errors.name = 'Product name is required';
    if (editData.sellingPrice !== undefined && editData.sellingPrice < 0)
      errors.sellingPrice = 'Selling price cannot be negative';
    if (editData.costPrice !== undefined && editData.costPrice < 0)
      errors.costPrice = 'Cost price cannot be negative';
    if (editData.imageUrl && !/^https?:\/\/.+/.test(editData.imageUrl))
      errors.imageUrl = 'Must be a valid URL';
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateEdit()) return;

    setIsSubmitting(true);
    try {
      const payload: Partial<UpdateProductData> = {};
      for (const [key, val] of Object.entries(editData)) {
        if (val !== '' && val !== undefined && val !== null) {
          (payload as Record<string, unknown>)[key] = val;
        }
      }
      // Empty strings are dropped above, but an emptied category/supplier means "remove the link".
      for (const key of ['categoryId', 'supplierId', 'taxRateId'] as const) {
        if (!editData[key]) payload[key] = null;
      }
      if (!editData.imageUrl) payload.imageUrl = null; // "Remove" in the image picker
      await productApi.update(productId, payload as UpdateProductData);
      success('Product updated', 'Changes saved successfully');
      setShowEditModal(false);
      await loadProduct();
    } catch (err) {
      showError('Failed to update product', getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) return <LoadingPage message="Loading product..." />;

  if (!product) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <Package className="h-12 w-12 text-neutral-300 mb-4" />
        <h2 className="text-xl font-semibold text-neutral-900 dark:text-white">Product not found</h2>
        <p className="mt-1 text-neutral-500">This product may have been removed.</p>
        <Button
          className="mt-6"
          variant="outline"
          leftIcon={<ArrowLeft className="h-4 w-4" />}
          onClick={() => router.back()}
        >
          Go Back
        </Button>
      </div>
    );
  }

  const sellingPrice = parseFloat(product.sellingPrice);
  const costPrice = parseFloat(product.costPrice);
  const marginPercent =
    product.marginPercent
      ? parseFloat(product.marginPercent).toFixed(1)
      : sellingPrice > 0
      ? (((sellingPrice - costPrice) / sellingPrice) * 100).toFixed(1)
      : '0';

  const formatPrice = (price: string | null): string => formatMoney(price, product.currency);

  const InfoRow = ({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) => (
    <div className="flex items-start justify-between py-3 border-b border-neutral-100 dark:border-neutral-800 last:border-0">
      <span className="text-sm text-neutral-500 dark:text-neutral-400 min-w-[140px]">{label}</span>
      <span className={`text-sm font-medium text-neutral-900 dark:text-white text-right ${mono ? 'font-mono' : ''}`}>
        {value ?? '—'}
      </span>
    </div>
  );

  const FormTabButton = ({ tab, label }: { tab: typeof activeFormTab; label: string }) => (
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
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <Link
            href="/products"
            className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-primary-600 transition-colors mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Products
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white flex items-center gap-2">
            {product.name}
            {product.isFeatured && <Star className="h-5 w-5 text-amber-400 fill-amber-400" />}
          </h1>
          {product.sku && (
            <p className="mt-1 text-sm font-mono text-neutral-500">SKU: {product.sku}</p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <Badge variant={product.isActive ? 'success' : 'error'} size="sm" dot>
            {product.isActive ? 'Active' : 'Inactive'}
          </Badge>
          {canUpdate && <Button leftIcon={<Pencil className="h-4 w-4" />} onClick={() => setShowEditModal(true)}>
            Edit Product
          </Button>}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Main details */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardContent>
              <div className="flex items-center gap-2 mb-4">
                <Tag className="h-4 w-4 text-primary-500" />
                <h2 className="font-semibold text-neutral-900 dark:text-white">Product Details</h2>
              </div>
              <InfoRow label="Name" value={product.name} />
              {product.shortDescription && <InfoRow label="Short Description" value={product.shortDescription} />}
              {product.description && (
                <div className="py-3 border-b border-neutral-100 dark:border-neutral-800">
                  <span className="text-sm text-neutral-500 dark:text-neutral-400 block mb-1">Description</span>
                  <p className="text-sm text-neutral-900 dark:text-white leading-relaxed">{product.description}</p>
                </div>
              )}
              <InfoRow label="SKU" value={product.sku} mono />
              <InfoRow label="Barcode" value={product.barcode} mono />
              <InfoRow label="UPC" value={product.upc} mono />
              <InfoRow label="EAN" value={product.ean} mono />
              <InfoRow label="Brand" value={product.brand} />
              <InfoRow label="Category" value={product.categoryId ? categoryPathById.get(product.categoryId) ?? '—' : null} />
              <InfoRow label="Supplier" value={product.supplierId ? supplierOptions.find((sp) => sp.id === product.supplierId)?.name ?? '—' : null} />
              <InfoRow
                label="Product Type"
                value={
                  product.productType ? (
                    <Badge
                      variant={product.productType === 'physical' ? 'primary' : product.productType === 'digital' ? 'info' : 'success'}
                      size="sm"
                    >
                      {product.productType.charAt(0).toUpperCase() + product.productType.slice(1)}
                    </Badge>
                  ) : null
                }
              />
              <InfoRow label="Unit of Measure" value={product.unitOfMeasure} />
              {product.weight && (
                <InfoRow label="Weight" value={`${product.weight} ${product.weightUnit ?? 'kg'}`} />
              )}
              <InfoRow label="Created" value={formatRelativeTime(product.createdAt)} />
              <InfoRow label="Last Updated" value={formatRelativeTime(product.updatedAt)} />
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <div className="flex items-center gap-2 mb-4">
                <DollarSign className="h-4 w-4 text-primary-500" />
                <h2 className="font-semibold text-neutral-900 dark:text-white">Pricing</h2>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
                {[
                  { label: 'Selling Price', value: formatPrice(product.sellingPrice) },
                  { label: 'Cost Price', value: formatPrice(product.costPrice) },
                  { label: 'Compare at', value: product.compareAtPrice ? formatPrice(product.compareAtPrice) : '—' },
                  { label: 'Wholesale', value: product.wholesalePrice ? formatPrice(product.wholesalePrice) : '—' },
                ].map(({ label, value }) => (
                  <div key={label} className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800">
                    <p className="text-xs text-neutral-500 mb-1">{label}</p>
                    <p className="text-base font-bold text-neutral-900 dark:text-white">{value}</p>
                  </div>
                ))}
              </div>
              <div className="p-4 rounded-xl bg-primary-500/5 border border-primary-500/20">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <BarChart2 className="h-4 w-4 text-primary-500" />
                    <span className="text-sm font-medium text-primary-700 dark:text-primary-400">Profit Margin</span>
                  </div>
                  <span className="text-lg font-bold text-primary-600 dark:text-primary-400">{marginPercent}%</span>
                </div>
                <div className="h-2 bg-neutral-200 dark:bg-neutral-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-primary-500 to-primary-600 rounded-full transition-all"
                    style={{ width: `${Math.min(Math.max(parseFloat(marginPercent), 0), 100)}%` }}
                  />
                </div>
                <p className="mt-1.5 text-xs text-neutral-400">
                  Gross profit:{' '}
                  {formatMoney(sellingPrice - costPrice, product.currency)}
                </p>
              </div>
              <InfoRow label="Taxable" value={product.taxable ? <CheckCircle2 className="h-4 w-4 text-success-500" /> : <XCircle className="h-4 w-4 text-neutral-400" />} />
              <InfoRow
                label="Tax rate"
                value={
                  !product.taxable
                    ? 'None (not taxable)'
                    : product.taxRateId
                      ? (() => { const t = taxRates.find((x) => x.id === product.taxRateId); return t ? `${t.name} (${t.ratePercent}%)` : 'Custom rate'; })()
                      : 'Inherited: category rate, else the store rate'
                }
              />
              <InfoRow label="Price currency" value={product.currency} />
            </CardContent>
          </Card>
        </div>

        {/* Right */}
        <div className="space-y-6">
          <Card>
            <CardContent>
              <div className="flex items-center gap-2 mb-4">
                <ImageIcon className="h-4 w-4 text-primary-500" />
                <h2 className="font-semibold text-neutral-900 dark:text-white">Image</h2>
              </div>
              <div className="aspect-square rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center overflow-hidden">
                {product.imageUrl ? (
                  <img src={product.imageUrl} alt={product.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-neutral-400">
                    <Package className="h-12 w-12" />
                    <p className="text-xs">No image</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <div className="flex items-center gap-2 mb-4">
                <Warehouse className="h-4 w-4 text-primary-500" />
                <h2 className="font-semibold text-neutral-900 dark:text-white">Global Stock</h2>
              </div>
              <div className="grid grid-cols-2 gap-3 mb-4">
                {[
                  { label: 'Total Stock', value: product.stock, variant: product.stock === 0 ? 'error' : product.stock <= (product.lowStockThreshold ?? 10) ? 'warning' : 'success' },
                  { label: 'Reserved', value: product.reservedStock ?? 0, variant: 'secondary' },
                  { label: 'Available', value: product.availableStock ?? product.stock, variant: 'info' },
                  { label: 'Reorder At', value: product.reorderPoint ?? 10, variant: 'secondary' },
                ].map(({ label, value }) => (
                  <div key={label} className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 text-center">
                    <p className="text-2xl font-bold text-neutral-900 dark:text-white">{value}</p>
                    <p className="text-xs text-neutral-500 mt-0.5">{label}</p>
                  </div>
                ))}
              </div>
              <InfoRow label="Track Inventory" value={product.trackInventory ? <CheckCircle2 className="h-4 w-4 text-success-500" /> : <XCircle className="h-4 w-4 text-neutral-400" />} />
              <InfoRow label="Allow Backorder" value={product.allowBackorder ? <CheckCircle2 className="h-4 w-4 text-success-500" /> : <XCircle className="h-4 w-4 text-neutral-400" />} />
              <InfoRow label="Low Stock At" value={product.lowStockThreshold ?? 10} />
              <InfoRow label="Reorder Qty" value={product.reorderQuantity ?? 50} />
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <h2 className="font-semibold text-neutral-900 dark:text-white mb-4">Flags</h2>
              {[
                { label: 'Active', value: product.isActive },
                { label: 'Featured', value: product.isFeatured },
                { label: 'On Sale', value: product.isOnSale },
                { label: 'Visible on Storefront', value: product.visibleOnStorefront },
                { label: 'Visible on POS', value: product.visibleOnPos },
              ].map(({ label, value }) => (
                <div key={label} className="flex items-center justify-between py-2.5 border-b border-neutral-100 dark:border-neutral-800 last:border-0">
                  <span className="text-sm text-neutral-600 dark:text-neutral-400">{label}</span>
                  {value ? <CheckCircle2 className="h-4 w-4 text-success-500" /> : <XCircle className="h-4 w-4 text-neutral-300 dark:text-neutral-600" />}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Edit Modal */}
      <Modal
        isOpen={showEditModal}
        onClose={() => { setShowEditModal(false); setFormErrors({}); setActiveFormTab('basic'); }}
        title="Edit Product"
        description="Update the product details"
        size="xl"
        stable
        footer={
          <>
            <Button type="button" variant="ghost" onClick={() => { setShowEditModal(false); setFormErrors({}); setActiveFormTab('basic'); }} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" form="edit-product-form" isLoading={isSubmitting} disabled={imageBusy} leftIcon={<RefreshCw className="h-4 w-4" />}>
              Save Changes
            </Button>
          </>
        }
      >
        <form id="edit-product-form" onSubmit={handleSave} className="space-y-6">
          <div className="flex flex-wrap gap-1 border-b border-neutral-200 dark:border-neutral-700 pb-3">
            <FormTabButton tab="basic" label="Basic Info" />
            <FormTabButton tab="pricing" label="Pricing" />
            <FormTabButton tab="inventory" label="Inventory" />
            <FormTabButton tab="advanced" label="Advanced" />
          </div>

          {activeFormTab === 'basic' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Product Name <span className="text-error-500">*</span>
                </label>
                <Input name="name" value={editData.name ?? ''} onChange={handleEditChange} placeholder="Product name" leftIcon={<Package className="h-4 w-4" />} error={formErrors.name} />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">SKU</label>
                <Input name="sku" value={editData.sku ?? ''} onChange={handleEditChange} placeholder="e.g. COF-001" leftIcon={<Tag className="h-4 w-4" />} />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Barcode</label>
                <Input name="barcode" value={editData.barcode ?? ''} onChange={handleEditChange} placeholder="Barcode" />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Brand</label>
                <Input name="brand" value={editData.brand ?? ''} onChange={handleEditChange} placeholder="Brand" />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Category</label>
                <select name="categoryId" value={editData.categoryId ?? ''} onChange={handleEditChange} className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all">
                  <option value="">No category</option>
                  {categoryOptions.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                  {editData.categoryId && !categoryOptions.some((c) => c.id === editData.categoryId) && <option value={editData.categoryId}>(current — inactive)</option>}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Supplier</label>
                <select name="supplierId" value={editData.supplierId ?? ''} onChange={handleEditChange} className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all">
                  <option value="">No supplier</option>
                  {supplierOptions.map((sp) => <option key={sp.id} value={sp.id}>{sp.name}</option>)}
                  {editData.supplierId && !supplierOptions.some((sp) => sp.id === editData.supplierId) && <option value={editData.supplierId}>(current — inactive)</option>}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Product Type</label>
                <select name="productType" value={editData.productType ?? 'physical'} onChange={handleEditChange} className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all">
                  {PRODUCT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Unit of Measure</label>
                <select name="unitOfMeasure" value={editData.unitOfMeasure ?? 'unit'} onChange={handleEditChange} className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all">
                  {UNIT_OF_MEASURES.map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Short Description</label>
                <Input name="shortDescription" value={editData.shortDescription ?? ''} onChange={handleEditChange} placeholder="Brief summary" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Description</label>
                <textarea name="description" value={editData.description ?? ''} onChange={handleEditChange} rows={3} className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all resize-none" />
              </div>
              <div className="sm:col-span-2">
                <ImageUpload
                  label="Product image"
                  kind="products"
                  value={editData.imageUrl}
                  onChange={(url) => setEditData((prev) => ({ ...prev, imageUrl: url ?? '' }))}
                  onBusyChange={setImageBusy}
                  error={formErrors.imageUrl}
                />
              </div>
              <div className="sm:col-span-2">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {([{ name: 'isActive', label: 'Active' }, { name: 'isFeatured', label: 'Featured' }, { name: 'taxable', label: 'Taxable' }] as const).map(({ name, label }) => (
                    <label key={name} className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" name={name} checked={!!editData[name]} onChange={handleEditChange} className="h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500 cursor-pointer" />
                      <span className="text-sm text-neutral-700 dark:text-neutral-300">{label}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Tax rate</label>
                <select name="taxRateId" value={editData.taxRateId ?? ''} onChange={handleEditChange} disabled={editData.taxable === false} className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all disabled:opacity-60">
                  <option value="">Use the category&apos;s rate, else the store&apos;s</option>
                  {taxRates.filter((t) => t.isActive || t.id === editData.taxRateId).map((t) => <option key={t.id} value={t.id}>{t.name} ({t.ratePercent}%){t.isActive ? '' : ' — inactive'}</option>)}
                </select>
                <p className="mt-1 text-xs text-neutral-500">
                  {editData.taxable === false ? 'Not taxable: no tax is charged on this product.' : 'Only pick one if this product is taxed differently from its category.'}
                </p>
              </div>
            </div>
          )}

          {activeFormTab === 'pricing' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Currency</label>
                <Input value={product.currency ?? baseCurrency} disabled readOnly aria-label="Currency" />
              </div>
              <div />
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Selling Price</label>
                <Input type="number" name="sellingPrice" value={editData.sellingPrice?.toString() ?? ''} onChange={handleEditChange} placeholder="0.00" min="0" step="0.01" leftIcon={<DollarSign className="h-4 w-4" />} error={formErrors.sellingPrice} />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Cost Price</label>
                <Input type="number" name="costPrice" value={editData.costPrice?.toString() ?? ''} onChange={handleEditChange} placeholder="0.00" min="0" step="0.01" leftIcon={<DollarSign className="h-4 w-4" />} error={formErrors.costPrice} />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Compare at Price</label>
                <Input type="number" name="compareAtPrice" value={editData.compareAtPrice?.toString() ?? ''} onChange={handleEditChange} placeholder="0.00" min="0" step="0.01" leftIcon={<DollarSign className="h-4 w-4" />} />
              </div>
            </div>
          )}

          {activeFormTab === 'inventory' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Global Stock</label>
                <Input type="number" name="stock" value={editData.stock?.toString() ?? '0'} onChange={handleEditChange} min="0" step="1" />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Low Stock Threshold</label>
                <Input type="number" name="lowStockThreshold" value={editData.lowStockThreshold?.toString() ?? '10'} onChange={handleEditChange} min="0" step="1" />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Reorder Point</label>
                <Input type="number" name="reorderPoint" value={editData.reorderPoint?.toString() ?? '10'} onChange={handleEditChange} min="0" step="1" />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Reorder Quantity</label>
                <Input type="number" name="reorderQuantity" value={editData.reorderQuantity?.toString() ?? '50'} onChange={handleEditChange} min="0" step="1" />
              </div>
              <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {([{ name: 'trackInventory', label: 'Track Inventory', desc: 'Monitor stock levels' }, { name: 'allowBackorder', label: 'Allow Backorder', desc: 'Sell when out of stock' }] as const).map(({ name, label, desc }) => (
                  <label key={name} className="flex items-start gap-3 p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 cursor-pointer">
                    <input type="checkbox" name={name} checked={!!editData[name]} onChange={handleEditChange} className="mt-0.5 h-4 w-4 rounded border-neutral-300 text-primary-600 cursor-pointer" />
                    <div>
                      <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">{label}</p>
                      <p className="text-xs text-neutral-400">{desc}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          {activeFormTab === 'advanced' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Weight</label>
                <Input type="number" name="weight" value={editData.weight?.toString() ?? ''} onChange={handleEditChange} placeholder="0.00" min="0" step="0.001" />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Weight Unit</label>
                <select name="weightUnit" value={editData.weightUnit ?? 'kg'} onChange={handleEditChange} className="w-full px-3 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all">
                  {WEIGHT_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
            </div>
          )}

        </form>
      </Modal>
    </div>
  );
}
