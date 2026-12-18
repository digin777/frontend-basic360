'use client';

import { use } from 'react';
import { PurchasingView } from '@/components/purchasing/PurchasingView';
import { useStoreCurrency } from '@/context/StoreContext';

export default function StorePurchasesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: storeId } = use(params);
  const currency = useStoreCurrency();
  return <PurchasingView storeId={storeId} currency={currency} />;
}
