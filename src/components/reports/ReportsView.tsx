'use client';

import { useMemo, useState } from 'react';
import { BarChart3, Boxes, Landmark, LayoutDashboard, Package, UserRound, Users } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';
import { useCan } from '@/context/PermissionsContext';
import { useStore } from '@/context/StoreContext';
import { todayIn } from '@/lib/shiftTime';
import { CashiersPanel } from './CashiersPanel';
import { CustomersPanel } from './CustomersPanel';
import { DashboardPanel } from './DashboardPanel';
import { FinancialPanel } from './FinancialPanel';
import { InventoryPanel } from './InventoryPanel';
import { ProductsPanel } from './ProductsPanel';
import { SalesPanel } from './SalesPanel';

type Tab = 'dashboard' | 'sales' | 'products' | 'cashiers' | 'inventory' | 'customers' | 'financial';
const TABS: Array<{ id: Tab; label: string; icon: typeof BarChart3; needs?: string }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }, { id: 'sales', label: 'Sales', icon: BarChart3 },
  { id: 'products', label: 'Products', icon: Package }, { id: 'cashiers', label: 'Cashiers', icon: Users },
  { id: 'inventory', label: 'Inventory', icon: Boxes }, { id: 'financial', label: 'Financial', icon: Landmark },
  { id: 'customers', label: 'Customers', icon: UserRound, needs: 'customers.view' },
];

export function ReportsView({ storeId }: { storeId: string }) {
  const { store } = useStore();
  const [tab, setTab] = useState<Tab>('dashboard');
  const canCustomers = useCan('customers.view');
  const tabs = TABS.filter((t) => !t.needs || canCustomers);
  const today = useMemo(() => todayIn(store?.timezone), [store?.timezone]);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Reports</h1>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">How the store is selling: today so far, over time, by product and by cashier, plus stock, money and customers.</p>
      </div>
      <Card padding="none">
        <div role="tablist" aria-label="Reports" className="flex gap-1 overflow-x-auto border-b border-neutral-200 px-4 pt-2 dark:border-neutral-700">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" role="tab" id={`rp-tab-${id}`} aria-selected={tab === id} aria-controls={`rp-panel-${id}`} onClick={() => setTab(id)}
              className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium ${tab === id ? 'border-primary-500 text-primary-700 dark:text-primary-300' : 'border-transparent text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'}`}>
              <Icon className="h-4 w-4" aria-hidden />{label}
            </button>
          ))}
        </div>
        <CardContent className="p-0">
          <div role="tabpanel" id={`rp-panel-${tab}`} aria-labelledby={`rp-tab-${tab}`}>
            {tab === 'dashboard' && <DashboardPanel storeId={storeId} />}
            {tab === 'sales' && <SalesPanel storeId={storeId} today={today} />}
            {tab === 'products' && <ProductsPanel storeId={storeId} today={today} />}
            {tab === 'cashiers' && <CashiersPanel storeId={storeId} today={today} />}
            {tab === 'inventory' && <InventoryPanel storeId={storeId} />}
            {tab === 'financial' && <FinancialPanel storeId={storeId} today={today} />}
            {tab === 'customers' && canCustomers && <CustomersPanel storeId={storeId} today={today} />}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
