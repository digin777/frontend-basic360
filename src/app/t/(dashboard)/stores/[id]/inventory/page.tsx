'use client';

import { formatMoney } from '@/lib/currency';
import { useState, useEffect, useCallback, use } from 'react';
import { useToast } from '@/components/ui/Toast';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { TableSkeleton } from '@/components/ui/Loading';
import { Modal } from '@/components/ui/Modal';
import { useCanManage } from '@/hooks/useCanManage';
import { ReadOnlyNotice } from '@/components/ui/ReadOnlyNotice';
import { inventoryApi, getStockStatus } from '@/lib/api/inventory';
import { inventoryLevelApi } from '@/lib/api/inventoryLevels';
import { productApi } from '@/lib/api/products';
import { useStoreCurrency } from '@/context/StoreContext';
import { getErrorMessage } from '@/lib/api/index';
import { formatBatchLabel, isDefaultBatchLot } from '@/lib/inventory';
import type { InventoryItem, InventoryLevel, ProductListItem } from '@/types';
import {
  Search,
  Plus,
  Package,
  Layers,
  Trash2,
  Pencil,
  Warehouse,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Calendar,
} from 'lucide-react';
import Link from 'next/link';

type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';

const STOCK_BADGE: Record<StockStatus, { variant: 'success' | 'warning' | 'error'; label: string }> = {
  in_stock: { variant: 'success', label: 'In Stock' },
  low_stock: { variant: 'warning', label: 'Low Stock' },
  out_of_stock: { variant: 'error', label: 'Out of Stock' },
};

function formatDate(dateStr: string | null | undefined) {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

export default function StoreInventoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: storeId } = use(params);
  const { success, error: showError } = useToast();

  const [items, setItems] = useState<InventoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Add batch modal
  const canAdd = useCanManage('inventory.create');
  const canEdit = useCanManage('inventory.update');
  const canRemove = useCanManage('inventory.delete');
  const [showAddModal, setShowAddModal] = useState(false);
  // Only products priced in the store's currency can be stocked here.
  const storeCurrency = useStoreCurrency();
  const [products, setProducts] = useState<ProductListItem[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [selectedProductName, setSelectedProductName] = useState('');
  const [addQty, setAddQty] = useState(1);
  const [addBatchNumber, setAddBatchNumber] = useState('');
  const [addLotNumber, setAddLotNumber] = useState('');
  const [addExpiration, setAddExpiration] = useState('');
  const [addUnitCost, setAddUnitCost] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  // Manage batches modal
  const [batchProduct, setBatchProduct] = useState<InventoryItem | null>(null);
  const [batches, setBatches] = useState<InventoryLevel[]>([]);
  const [loadingBatches, setLoadingBatches] = useState(false);
  const [adjustBatch, setAdjustBatch] = useState<InventoryLevel | null>(null);
  const [adjustQty, setAdjustQty] = useState(0);
  const [adjustBatchNumber, setAdjustBatchNumber] = useState('');
  const [adjustExpiration, setAdjustExpiration] = useState('');
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const fetchInventory = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await inventoryApi.listByStore(
        storeId,
        debouncedSearch || undefined,
      );
      if (response.data?.items) {
        setItems(response.data.items);
      }
    } catch (err) {
      showError('Failed to load inventory', getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, [storeId, debouncedSearch, showError]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  useEffect(() => {
    if (!showAddModal || selectedProductId) return;

    const timer = setTimeout(async () => {
      setProductsLoading(true);
      try {
        const response = await productApi.getAll({
          limit: 20,
          search: productSearch.trim() || undefined,
          isActive: true,
          currency: storeCurrency,
        });
        setProducts(response.data?.data ?? []);
      } catch (err) {
        showError('Failed to search products', getErrorMessage(err));
        setProducts([]);
      } finally {
        setProductsLoading(false);
      }
    }, productSearch.trim() ? 300 : 0);

    return () => clearTimeout(timer);
  }, [showAddModal, productSearch, selectedProductId, storeCurrency, showError]);

  const handleOpenAddModal = () => {
    setShowAddModal(true);
  };

  const handleAddBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId || addQty <= 0) {
      showError('Invalid input', 'Select a product and enter quantity');
      return;
    }
    setIsAdding(true);
    try {
      await inventoryLevelApi.addBatch(storeId, {
        productId: selectedProductId,
        quantity: addQty,
        batchNumber: addBatchNumber || undefined,
        lotNumber: addLotNumber || undefined,
        expirationDate: addExpiration || undefined,
        unitCost: addUnitCost ? parseFloat(addUnitCost) : undefined,
      });
      success('Batch added', 'Inventory batch has been added to this store');
      setShowAddModal(false);
      resetAddForm();
      await fetchInventory();
    } catch (err) {
      showError('Failed to add batch', getErrorMessage(err));
    } finally {
      setIsAdding(false);
    }
  };

  const resetAddForm = () => {
    setSelectedProductId('');
    setSelectedProductName('');
    setAddQty(1);
    setAddBatchNumber('');
    setAddLotNumber('');
    setAddExpiration('');
    setAddUnitCost('');
    setProductSearch('');
    setProducts([]);
  };

  const openBatchManager = async (item: InventoryItem) => {
    setBatchProduct(item);
    setLoadingBatches(true);
    try {
      const res = await inventoryLevelApi.listByStore(storeId, { productId: item.productId });
      setBatches(res.data?.levels ?? []);
    } catch (err) {
      showError('Failed to load batches', getErrorMessage(err));
      setBatchProduct(null);
    } finally {
      setLoadingBatches(false);
    }
  };

  const handleOpenAdjustBatch = (batch: InventoryLevel) => {
    setAdjustBatch(batch);
    setAdjustQty(batch.quantityAvailable);
    setAdjustBatchNumber(
      batch.batchNumber && !isDefaultBatchLot(batch.batchNumber)
        ? batch.batchNumber
        : isDefaultBatchLot(batch.lotNumber)
          ? ''
          : batch.batchNumber ?? '',
    );
    setAdjustExpiration(batch.expirationDate?.split('T')[0] ?? '');
  };

  const handleAdjustBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustBatch) return;
    setIsAdjusting(true);
    try {
      await inventoryLevelApi.updateBatch(storeId, adjustBatch.id, {
        quantity: adjustQty,
        batchNumber: adjustBatchNumber.trim() || undefined,
        expirationDate: adjustExpiration || null,
      });
      success('Batch updated', 'Batch quantity has been updated');
      setAdjustBatch(null);
      if (batchProduct) await openBatchManager(batchProduct);
      await fetchInventory();
    } catch (err) {
      showError('Failed to update batch', getErrorMessage(err));
    } finally {
      setIsAdjusting(false);
    }
  };

  const handleRemoveBatch = async (levelId: string) => {
    setRemovingId(levelId);
    try {
      await inventoryLevelApi.removeBatch(storeId, levelId);
      success('Batch removed', 'Empty batch has been removed');
      if (batchProduct) await openBatchManager(batchProduct);
      await fetchInventory();
    } catch (err) {
      showError('Failed to remove batch', getErrorMessage(err));
    } finally {
      setRemovingId(null);
    }
  };

  const formatPrice = (price: string, currency: string | null) => formatMoney(price, currency);

  const stockSummary = {
    total: items.length,
    inStock: items.filter((i) => getStockStatus(i.quantity, i.reOrderLevel) === 'in_stock').length,
    lowStock: items.filter((i) => getStockStatus(i.quantity, i.reOrderLevel) === 'low_stock').length,
    outOfStock: items.filter((i) => getStockStatus(i.quantity, i.reOrderLevel) === 'out_of_stock').length,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white">
            Store Inventory
          </h1>
          <p className="mt-1 text-neutral-600 dark:text-neutral-400">
            Batch-level stock via inventory levels — FEFO applies on POS sales
          </p>
        </div>
        {canAdd && (
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={handleOpenAddModal}>
            Add Batch
          </Button>
        )}
      </div>
      {!canAdd && !canEdit && !canRemove && <ReadOnlyNotice what="inventory" />}

      {!isLoading && items.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Products', value: stockSummary.total, icon: <Package className="h-5 w-5" />, color: 'text-neutral-500' },
            { label: 'In Stock', value: stockSummary.inStock, icon: <CheckCircle2 className="h-5 w-5" />, color: 'text-success-500' },
            { label: 'Low Stock', value: stockSummary.lowStock, icon: <AlertTriangle className="h-5 w-5" />, color: 'text-warning-500' },
            { label: 'Out of Stock', value: stockSummary.outOfStock, icon: <XCircle className="h-5 w-5" />, color: 'text-error-500' },
          ].map(({ label, value, icon, color }) => (
            <Card key={label}>
              <CardContent>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-neutral-500 uppercase tracking-wider">{label}</p>
                    <p className="text-2xl font-bold text-neutral-900 dark:text-white mt-1">{value}</p>
                  </div>
                  <div className={color}>{icon}</div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <CardContent>
          <Input
            placeholder="Search by product name, SKU, barcode or brand..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            leftIcon={<Search className="h-5 w-5" />}
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent padding="none">
          {isLoading ? (
            <div className="p-6">
              <TableSkeleton rows={5} columns={6} />
            </div>
          ) : items.length === 0 ? (
            <div className="p-12 text-center">
              <Warehouse className="h-12 w-12 mx-auto text-neutral-400 mb-4" />
              <h3 className="text-lg font-medium text-neutral-900 dark:text-white">
                {searchQuery ? 'No matching products' : 'No inventory yet'}
              </h3>
              <p className="mt-1 text-neutral-500">
                Add a batch to start tracking stock for this store
              </p>
              {!searchQuery && canAdd && (
                <Button className="mt-4" leftIcon={<Plus className="h-4 w-4" />} onClick={handleOpenAddModal}>
                  Add Batch
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-neutral-200 dark:border-neutral-700">
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500">Product</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500 hidden sm:table-cell">Price</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500">Total Qty</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500 hidden md:table-cell">Batches</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500 hidden lg:table-cell">Nearest Expiry</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500">Status</th>
                    <th className="px-6 py-4 text-right text-xs font-semibold uppercase tracking-wider text-neutral-500">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
                  {items.map((item) => {
                    const status = getStockStatus(item.quantity, item.reOrderLevel);
                    const badge = STOCK_BADGE[status];
                    return (
                      <tr key={item.productId} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center overflow-hidden">
                              {item.productImageUrl ? (
                                <img src={item.productImageUrl} alt={item.productName} className="h-full w-full object-cover" />
                              ) : (
                                <Package className="h-5 w-5 text-neutral-400" />
                              )}
                            </div>
                            <div>
                              <Link href={`/products/${item.productId}`} className="font-medium text-neutral-900 dark:text-white hover:text-primary-600 flex items-center gap-1">
                                {item.productName}
                                <ExternalLink className="h-3 w-3 opacity-40" />
                              </Link>
                              {item.productSku && <p className="text-xs font-mono text-neutral-400">SKU: {item.productSku}</p>}
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 hidden sm:table-cell">
                          {item.sellable === false ? (
                            <span className="text-error-600">No price</span>
                          ) : (
                            formatPrice(item.productSellingPrice, item.productCurrency ?? storeCurrency)
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-lg font-bold">{item.quantity}</span>
                        </td>
                        <td className="px-6 py-4 hidden md:table-cell">
                          <Badge variant="default" size="sm">{item.batchCount ?? 1}</Badge>
                        </td>
                        <td className="px-6 py-4 hidden lg:table-cell text-sm text-neutral-500">
                          {formatDate(item.nearestExpiration ?? item.expirationDate)}
                        </td>
                        <td className="px-6 py-4">
                          <Badge variant={badge.variant} size="sm" dot>{badge.label}</Badge>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            leftIcon={<Layers className="h-4 w-4" />}
                            onClick={() => openBatchManager(item)}
                          >
                            Batches
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Batch Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => { setShowAddModal(false); resetAddForm(); }}
        title="Add Inventory Batch"
        description="Add stock with optional batch number and expiration date"
        size="lg"
        stable
        footer={
          <>
            <Button type="button" variant="ghost" onClick={() => { setShowAddModal(false); resetAddForm(); }}>Cancel</Button>
            <Button type="submit" form="add-batch-form" isLoading={isAdding} disabled={!selectedProductId}>Add Batch</Button>
          </>
        }
      >
        <form id="add-batch-form" onSubmit={handleAddBatch} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1.5">Product *</label>
            <Input
              placeholder="Search products..."
              value={productSearch}
              onChange={(e) => {
                setProductSearch(e.target.value);
                setSelectedProductId('');
                setSelectedProductName('');
              }}
              leftIcon={<Search className="h-4 w-4" />}
              className="mb-2"
            />
            <p className="mb-2 text-xs text-neutral-500">
              This store sells in <strong>{storeCurrency}</strong>, so only products priced in {storeCurrency} are listed.
            </p>
            {selectedProductId ? (
              <div className="p-3 rounded-xl border-2 border-primary-500 bg-primary-500/5 flex justify-between items-center">
                <span className="text-sm font-medium">{selectedProductName}</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedProductId('');
                    setSelectedProductName('');
                  }}
                  className="text-xs text-primary-600"
                >
                  Change
                </button>
              </div>
            ) : (
              <div className="max-h-40 overflow-y-auto rounded-xl border divide-y">
                {productsLoading ? (
                  <p className="px-4 py-3 text-sm text-neutral-500">Searching products…</p>
                ) : products.length === 0 ? (
                  <p className="px-4 py-3 text-sm text-neutral-500">
                    {productSearch.trim()
                      ? `No ${storeCurrency} products match your search`
                      : `No products priced in ${storeCurrency} found — create one in the catalog first`}
                  </p>
                ) : (
                  products.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedProductId(p.id);
                        setSelectedProductName(p.name);
                        setProductSearch(p.name);
                      }}
                      className="w-full px-4 py-2 text-left text-sm hover:bg-neutral-50 dark:hover:bg-neutral-800"
                    >
                      {p.name} {p.sku && <span className="text-neutral-400 font-mono text-xs">({p.sku})</span>}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1.5">Quantity *</label>
              <Input type="number" min={1} value={addQty} onChange={(e) => setAddQty(Math.max(1, parseInt(e.target.value) || 1))} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Batch Number</label>
              <Input value={addBatchNumber} onChange={(e) => setAddBatchNumber(e.target.value)} placeholder="BATCH-001" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Lot Number</label>
              <Input value={addLotNumber} onChange={(e) => setAddLotNumber(e.target.value)} placeholder="Optional" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Expiration Date</label>
              <Input type="date" value={addExpiration} onChange={(e) => setAddExpiration(e.target.value)} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Unit Cost ({storeCurrency})</label>
              <Input type="number" min={0} step="0.01" value={addUnitCost} onChange={(e) => setAddUnitCost(e.target.value)} placeholder="Optional" helperText={`Cost per unit in ${storeCurrency}`} />
            </div>
          </div>

        </form>
      </Modal>

      {/* Manage Batches Modal */}
      <Modal
        isOpen={!!batchProduct}
        onClose={() => { setBatchProduct(null); setBatches([]); setAdjustBatch(null); }}
        title={batchProduct ? `Batches — ${batchProduct.productName}` : 'Batches'}
        description={`Total available: ${batchProduct?.quantity ?? 0} units across ${batchProduct?.batchCount ?? 0} batch(es)`}
        size="lg"
        footer={
          batchProduct && canAdd ? (
            <Button
              variant="outline"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => {
                setSelectedProductId(batchProduct.productId);
                setSelectedProductName(batchProduct.productName);
                setProductSearch(batchProduct.productName);
                setBatchProduct(null);
                setShowAddModal(true);
              }}
            >
              Add Another Batch
            </Button>
          ) : undefined
        }
      >
        {loadingBatches ? (
          <TableSkeleton rows={3} columns={4} />
        ) : batches.length === 0 ? (
          <p className="text-neutral-500 text-sm py-4">No batch rows found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase text-neutral-500">
                  <th className="py-2 pr-4">Batch / Lot</th>
                  <th className="py-2 pr-4">Expiry</th>
                  <th className="py-2 pr-4">Available</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {batches.map((batch) => (
                  <tr key={batch.id}>
                    <td className="py-3 pr-4">
                      <p className="font-medium">{formatBatchLabel(batch)}</p>
                      {batch.lotNumber &&
                        batch.batchNumber &&
                        batch.lotNumber !== batch.batchNumber &&
                        !isDefaultBatchLot(batch.lotNumber) && (
                        <p className="text-xs text-neutral-400">Lot: {batch.lotNumber}</p>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-neutral-500">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {formatDate(batch.expirationDate)}
                      </span>
                    </td>
                    <td className="py-3 pr-4 font-semibold">{batch.quantityAvailable}</td>
                    <td className="py-3 text-right">
                      <div className="flex justify-end gap-1">
                        {canEdit && (
                        <Button size="sm" variant="ghost" leftIcon={<Pencil className="h-3.5 w-3.5" />} onClick={() => handleOpenAdjustBatch(batch)}>
                          Edit
                        </Button>
                        )}
                        {canRemove && (
                        <Button
                          size="sm"
                          variant="ghost"
                          leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                          disabled={batch.quantityAvailable > 0 || removingId === batch.id}
                          onClick={() => handleRemoveBatch(batch.id)}
                          title={batch.quantityAvailable > 0 ? 'Set qty to 0 before removing' : 'Remove batch'}
                        >
                          Remove
                        </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      </Modal>

      {/* Adjust Batch Modal */}
      <Modal
        isOpen={!!adjustBatch}
        onClose={() => setAdjustBatch(null)}
        title="Edit Batch"
        description={adjustBatch ? `Batch ${formatBatchLabel(adjustBatch)}` : ''}
        size="sm"
        footer={
          <>
            <Button type="button" variant="ghost" onClick={() => setAdjustBatch(null)}>Cancel</Button>
            <Button type="submit" form="adjust-batch-form" isLoading={isAdjusting}>Save</Button>
          </>
        }
      >
        <form id="adjust-batch-form" onSubmit={handleAdjustBatch} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1.5">Batch Number</label>
            <Input
              value={adjustBatchNumber}
              onChange={(e) => setAdjustBatchNumber(e.target.value)}
              placeholder="e.g. BATCH-001"
            />
            {adjustBatch && isDefaultBatchLot(adjustBatch.lotNumber) && (
              <p className="mt-1 text-xs text-neutral-500">
                This batch was created without a batch number. Set one here for easier tracking.
              </p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5">Available Quantity</label>
            <Input type="number" min={0} value={adjustQty} onChange={(e) => setAdjustQty(Math.max(0, parseInt(e.target.value) || 0))} />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5">Expiration Date</label>
            <Input type="date" value={adjustExpiration} onChange={(e) => setAdjustExpiration(e.target.value)} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
