'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  TrendingUp,
  Users,
  BarChart3,
  Settings,
  ArrowLeft,
  ChevronRight,
  Store,
  Tags,
  Wallet,
  Clock,
  UserCog,
} from 'lucide-react';
import type { NavItem } from '@/types';
import { usePermissions } from '@/context/PermissionsContext';
import { StoreThumb } from '@/components/ui/StoreThumb';

interface StoreSidebarProps {
  storeId: string;
  storeName: string;
  /** Currency the store sells in; shown as a tag so it is visible on every store page. */
  currency?: string;
  /** The store's uploaded logo or picture; the default tile shows without one. */
  imageUrl?: string | null;
}

const getStoreNavItems = (storeId: string): NavItem[] => [
  {
    label: 'Overview',
    href: `/stores/${storeId}`,
    icon: LayoutDashboard,
  },
  {
    label: 'Inventory',
    href: `/stores/${storeId}/inventory`,
    icon: Package,
  },
  {
    label: 'Prices',
    href: `/stores/${storeId}/prices`,
    icon: Tags,
  },
  {
    label: 'Sales',
    href: `/stores/${storeId}/sales`,
    icon: TrendingUp,
  },
  {
    label: 'Cash Drawer',
    href: `/stores/${storeId}/cash-drawer`,
    icon: Wallet,
  },  {
    label: 'Shifts',
    href: `/stores/${storeId}/shifts`,
    icon: Clock,
  },
  {
    label: 'Purchases',
    href: `/stores/${storeId}/purchases`,
    icon: ShoppingCart,
  },
  {
    label: 'Staff',
    href: `/stores/${storeId}/staff`,
    icon: UserCog,
  },
  {
    label: 'Customers',
    href: `/stores/${storeId}/customers`,
    icon: Users,
  },
  {
    label: 'Reports',
    href: `/stores/${storeId}/reports`,
    icon: BarChart3,
  },
  {
    label: 'Settings',
    href: `/stores/${storeId}/settings`,
    icon: Settings,
  },
];

export const StoreSidebar = ({ storeId, storeName, currency, imageUrl }: StoreSidebarProps) => {
  const pathname = usePathname();
  const { canAccess } = usePermissions();
  const navItems = getStoreNavItems(storeId).filter((i) => canAccess(i.href));

  const isActive = (href: string) => {
    if (href === `/stores/${storeId}`) {
      return pathname === `/stores/${storeId}`;
    }
    return pathname.startsWith(href);
  };

  return (
    <aside
      className={cn(
        // On mobile: horizontal scrolling strip at the top
        // On desktop: fixed-width vertical sidebar that fills the height
        'flex-shrink-0',
        'bg-white dark:bg-neutral-900',
        'border-r border-neutral-200 dark:border-neutral-800',
        'lg:sticky lg:top-16 lg:self-start lg:h-[calc(100vh-4rem)] lg:w-52 xl:w-56',
        // Mobile: full-width card above content
        'w-full border-r-0 border-b lg:border-b-0 lg:border-r'
      )}
    >
      {/* Store header */}
      <div className="p-4 border-b border-neutral-200 dark:border-neutral-800">
        <Link
          href="/stores"
          className={cn(
            'inline-flex items-center gap-1.5 text-xs font-medium',
            'text-neutral-500 dark:text-neutral-400',
            'hover:text-primary-600 dark:hover:text-primary-400',
            'transition-colors mb-3'
          )}
          aria-label="Back to all stores"
          tabIndex={0}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Stores
        </Link>
        <div className="flex items-center gap-3">
          <StoreThumb
            src={imageUrl}
            className="h-8 w-8 rounded-lg shadow-md shadow-primary-500/20"
            fallback={<Store className="h-4 w-4 text-white" aria-hidden="true" />}
          />
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-sm text-neutral-900 dark:text-white truncate">
              {storeName}
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Store Management
              {currency && (
                <span
                  className="ml-1.5 inline-block rounded bg-primary-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary-600 dark:text-primary-400"
                  title={`This store sells in ${currency}`}
                >
                  {currency}
                </span>
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="p-2">
        {/* Horizontal strip on mobile, vertical list on desktop */}
        <ul className="flex lg:flex-col gap-0.5 overflow-x-auto lg:overflow-x-visible no-scrollbar">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);

            return (
              <li key={item.href} className="flex-shrink-0 lg:flex-shrink">
                <Link
                  href={item.href}
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  tabIndex={0}
                  className={cn(
                    'flex items-center gap-2.5 px-3 py-2 rounded-lg',
                    'text-sm font-medium transition-all duration-200 whitespace-nowrap',
                    active
                      ? 'bg-primary-500/10 text-primary-600 dark:text-primary-400'
                      : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-white'
                  )}
                >
                  {Icon && (
                    <Icon
                      className={cn(
                        'h-4 w-4 flex-shrink-0 transition-colors',
                        active
                          ? 'text-primary-500'
                          : 'text-neutral-400'
                      )}
                    />
                  )}
                  <span className="lg:inline">{item.label}</span>
                  {active && (
                    <ChevronRight className="hidden lg:block ml-auto h-3.5 w-3.5 text-primary-500 flex-shrink-0" />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
};
