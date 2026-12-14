'use client';

import { use } from 'react';
import { ShiftsDrawerView } from '@/components/shifts/ShiftsDrawerView';

export default function StoreCashDrawerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: storeId } = use(params);
  return <ShiftsDrawerView storeId={storeId} section="drawer" />;
}
