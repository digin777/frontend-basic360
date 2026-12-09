'use client';

import { use } from 'react';
import { useStoreCurrency } from '@/context/StoreContext';
import { CustomersManager } from '@/components/customers/CustomersManager';

export default function StoreCustomersPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const currency = useStoreCurrency();
  return (
    <CustomersManager
      storeId={id}
      currency={currency}
      title="Store Customers"
      description="Customers registered at this store"
    />
  );
}
