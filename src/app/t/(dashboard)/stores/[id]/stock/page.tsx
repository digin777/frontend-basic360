'use client';

import { use } from 'react';
import { StockView } from '@/components/stock/StockView';

export default function StoreStockPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: storeId } = use(params);
  return <StockView storeId={storeId} />;
}
