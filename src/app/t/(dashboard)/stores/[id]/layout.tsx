'use client';

import { useEffect, useState, use } from 'react';
import { storeApi } from '@/lib/api/stores';
import { StoreSidebar } from '@/components/layout/StoreSidebar';
import { LoadingPage } from '@/components/ui/Loading';
import type { Store } from '@/types';

interface StoreLayoutProps {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}

export default function StoreLayout({ children, params }: StoreLayoutProps) {
  const { id } = use(params);
  const [store, setStore] = useState<Store | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchStore = async () => {
      try {
        const response = await storeApi.getById(id);
        if (response.status === 'success' && response.data) {
          setStore(response.data.store);
        }
      } catch {
        // silently handle — page will still render
      } finally {
        setIsLoading(false);
      }
    };

    fetchStore();
  }, [id]);

  if (isLoading) {
    return <LoadingPage message="Loading store..." />;
  }

  const storeName = store?.name ?? store?.displayName ?? 'Store';

  return (
    // Stretch to fill the full dashboard-main height, bleed out of its padding
    // so the StoreSidebar aligns flush with the main Sidebar border
    <div className="flex -m-4 sm:-m-6 lg:-m-8 lg:min-h-[calc(100vh-4rem)]">
      <StoreSidebar storeId={id} storeName={storeName} />
      <div className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 overflow-y-auto">
        {children}
      </div>
    </div>
  );
}
