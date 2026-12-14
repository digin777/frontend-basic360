'use client';

import { use } from 'react';
import { ShiftsDrawerView } from '@/components/shifts/ShiftsDrawerView';

export default function StoreShiftsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: storeId } = use(params);
  return <ShiftsDrawerView storeId={storeId} section="shifts" />;
}
