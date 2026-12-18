'use client';

import { useState } from 'react';
import { ArrowLeftRight, ClipboardCheck, SlidersHorizontal } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';
import { AdjustmentsPanel } from './AdjustmentsPanel';
import { CountsPanel } from './CountsPanel';
import { TransfersPanel } from './TransfersPanel';

type Tab = 'adjustments' | 'counts' | 'transfers';
const TABS: Array<{ id: Tab; label: string; icon: typeof SlidersHorizontal }> = [
  { id: 'adjustments', label: 'Adjustments', icon: SlidersHorizontal }, { id: 'counts', label: 'Stock counts', icon: ClipboardCheck }, { id: 'transfers', label: 'Transfers', icon: ArrowLeftRight },
];

/** Stock control: fix quantities, count the shelves, and move stock between stores. */
export function StockView({ storeId }: { storeId: string }) {
  const [tab, setTab] = useState<Tab>('adjustments');
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Stock control</h1>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">Record damaged or missing stock, count the shelves, and transfer stock between stores. Every change is logged.</p>
      </div>
      <Card padding="none">
        <div role="tablist" aria-label="Stock control" className="flex gap-1 overflow-x-auto border-b border-neutral-200 px-4 pt-2 dark:border-neutral-700">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" role="tab" id={`sc-tab-${id}`} aria-selected={tab === id} aria-controls={`sc-panel-${id}`} onClick={() => setTab(id)}
              className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium ${tab === id ? 'border-primary-500 text-primary-700 dark:text-primary-300' : 'border-transparent text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'}`}>
              <Icon className="h-4 w-4" aria-hidden />{label}
            </button>
          ))}
        </div>
        <CardContent className="p-0">
          <div role="tabpanel" id={`sc-panel-${tab}`} aria-labelledby={`sc-tab-${tab}`}>
            {tab === 'adjustments' && <AdjustmentsPanel storeId={storeId} />}
            {tab === 'counts' && <CountsPanel storeId={storeId} />}
            {tab === 'transfers' && <TransfersPanel storeId={storeId} />}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
