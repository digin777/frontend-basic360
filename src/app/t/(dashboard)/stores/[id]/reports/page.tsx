'use client';

import { use } from 'react';
import { ReportsView } from '@/components/reports/ReportsView';

export default function StoreReportsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: storeId } = use(params);
  return <ReportsView storeId={storeId} />;
}
