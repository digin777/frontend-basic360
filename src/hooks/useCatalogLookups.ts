'use client';

import { useEffect, useMemo, useState } from 'react';
import { categoryApi, flattenCategoryTree } from '@/lib/api/categories';
import { supplierApi } from '@/lib/api/suppliers';
import { taxRateApi } from '@/lib/api/taxRates';
import type { CategoryTreeNode, SupplierListItem, TaxRateListItem } from '@/types';

/**
 * Category tree + active suppliers for product forms and tables.
 * Failures are swallowed on purpose: the product screens must still work without them.
 */
export function useCatalogLookups() {
  const [tree, setTree] = useState<CategoryTreeNode[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierListItem[]>([]);
  const [taxRates, setTaxRates] = useState<TaxRateListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([categoryApi.getTree(true), supplierApi.getAll({ limit: 100, isActive: true }), taxRateApi.getAll({ limit: 100 })]).then(
      ([cats, sups, taxes]) => {
        if (cancelled) return;
        if (cats.status === 'fulfilled') setTree(cats.value.data?.categories ?? []);
        if (sups.status === 'fulfilled') setSuppliers(sups.value.data?.data ?? []);
        if (taxes.status === 'fulfilled') setTaxRates(taxes.value.data?.data ?? []);
        setIsLoading(false);
      },
    );
    return () => { cancelled = true; };
  }, []);

  const categoryOptions = useMemo(() => flattenCategoryTree(tree), [tree]);

  /** Full path label ("Food › Beverages") by id, for table cells. */
  const categoryPathById = useMemo(() => {
    const map = new Map<string, string>();
    const walk = (nodes: CategoryTreeNode[], trail: string[]) =>
      nodes.forEach((n) => {
        const t = [...trail, n.name];
        map.set(n.id, t.join(' › '));
        walk(n.children, t);
      });
    walk(tree, []);
    return map;
  }, [tree]);

  return { categoryOptions, categoryPathById, suppliers, taxRates, isLoading };
}
