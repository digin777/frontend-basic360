'use client';

import { useEffect, useState, use } from 'react';
import { storeApi } from '@/lib/api/stores';
import { StoreSidebar } from '@/components/layout/StoreSidebar';
import { LoadingPage } from '@/components/ui/Loading';
import { StoreProvider } from '@/context/StoreContext';
import { StoreNotAssigned } from '@/components/access/StoreNotAssigned';
import { isApiError } from '@/lib/api';
import type { Store } from '@/types';

interface StoreLayoutProps {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}

export default function StoreLayout({ children, params }: StoreLayoutProps) {
  const { id } = use(params);
  const [store, setStore] = useState<Store | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notAssigned, setNotAssigned] = useState(false);

  useEffect(() => {
    setNotAssigned(false); // a different store: forget an earlier refusal
    const fetchStore = async () => {
      try {
        const response = await storeApi.getById(id);
        if (response.status === 'success' && response.data) {
          setStore(response.data.store);
        }
      } catch (err) {
        // The person is not assigned to this store: show that, not a half-empty store.
        if (isApiError(err) && err.errorCode === 'STORE_NOT_ASSIGNED') setNotAssigned(true);
        // anything else: handled silently, the page still renders
      } finally {
        setIsLoading(false);
      }
    };

    fetchStore();
  }, [id]);

  if (isLoading) {
    return <LoadingPage message="Loading store..." />;
  }

  if (notAssigned) return <StoreNotAssigned />;

  const storeName = store?.name ?? store?.displayName ?? 'Store';

  return (
    <div className="flex flex-col lg:flex-row -m-4 sm:-m-6 lg:-m-8">
      <StoreSidebar
        storeId={id}
        storeName={storeName}
        currency={store?.currency ?? undefined}
        imageUrl={store?.logoUrl || store?.imageUrl}
      />
      <div className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
        <StoreProvider storeId={id} store={store} onStoreChange={setStore}>
          {children}
        </StoreProvider>
      </div>
    </div>
  );
}
