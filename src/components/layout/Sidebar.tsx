'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import {
  LayoutDashboard,
  Users,
  Shield,
  Settings,
  Building2,
  Mail,
  BarChart3,
  CreditCard,
  HelpCircle,
  FileText,
  ChevronRight,
  Store,
  Receipt,
  PanelLeftClose,
  PanelLeftOpen,
  Package,
} from 'lucide-react';
import type { NavItem } from '@/types';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  tenantName?: string;
  userRoles?: string[];
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

const mainNavItems: NavItem[] = [
  {
    label: 'Dashboard',
    href: '/dashboard',
    icon: LayoutDashboard,
  },
  {
    label: 'Stores',
    href: '/stores',
    icon: Store,
  },
  {
    label: 'Products',
    href: '/products',
    icon: Package,
  },
  {
    label: 'Tax Rates',
    href: '/tax-rates',
    icon: Receipt,
  },
  {
    label: 'Users',
    href: '/users',
    icon: Users,
  },
  {
    label: 'Roles & Permissions',
    href: '/roles',
    icon: Shield,
  },
  {
    label: 'Invitations',
    href: '/invitations',
    icon: Mail,
    badge: '3',
  },
];

const organizationNavItems: NavItem[] = [
  {
    label: 'Organization',
    href: '/organization',
    icon: Building2,
  },
  {
    label: 'Analytics',
    href: '/analytics',
    icon: BarChart3,
  },
  {
    label: 'Billing',
    href: '/billing',
    icon: CreditCard,
  },
];

const supportNavItems: NavItem[] = [
  {
    label: 'Documentation',
    href: '/docs',
    icon: FileText,
  },
  {
    label: 'Help & Support',
    href: '/support',
    icon: HelpCircle,
  },
  {
    label: 'Settings',
    href: '/settings',
    icon: Settings,
  },
];

export const Sidebar = ({
  isOpen,
  onClose,
  tenantName = 'My Organization',
  collapsed = false,
  onToggleCollapse,
}: SidebarProps) => {
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === '/dashboard') {
      return pathname === '/dashboard';
    }
    return pathname.startsWith(href);
  };

  const NavLink = ({ item }: { item: NavItem }) => {
    const Icon = item.icon;
    const active = isActive(item.href);

    if (collapsed) {
      return (
        <Link
          href={item.href}
          title={item.label}
          aria-label={item.label}
          onClick={() => {
            if (window.innerWidth < 1024) onClose();
          }}
          className={cn(
            'group flex items-center justify-center w-10 h-10 rounded-xl mx-auto',
            'transition-all duration-200',
            active
              ? 'bg-primary-500/10 text-primary-600 dark:text-primary-400'
              : 'text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-white'
          )}
        >
          {Icon && (
            <Icon
              className={cn(
                'h-5 w-5 flex-shrink-0 transition-colors',
                active
                  ? 'text-primary-500'
                  : 'text-neutral-400 group-hover:text-neutral-600 dark:group-hover:text-neutral-300'
              )}
            />
          )}
        </Link>
      );
    }

    return (
      <Link
        href={item.href}
        aria-label={item.label}
        onClick={() => {
          if (window.innerWidth < 1024) onClose();
        }}
        className={cn(
          'group flex items-center gap-3 px-3 py-2.5 rounded-xl',
          'text-sm font-medium transition-all duration-200',
          active
            ? 'bg-primary-500/10 text-primary-600 dark:text-primary-400'
            : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-white'
        )}
      >
        {Icon && (
          <Icon
            className={cn(
              'h-5 w-5 flex-shrink-0 transition-colors',
              active
                ? 'text-primary-500'
                : 'text-neutral-400 group-hover:text-neutral-600 dark:group-hover:text-neutral-300'
            )}
          />
        )}
        <span className="flex-1 truncate">{item.label}</span>
        {item.badge && (
          <Badge variant="primary" size="sm">
            {item.badge}
          </Badge>
        )}
        {active && <ChevronRight className="h-4 w-4 text-primary-500" />}
      </Link>
    );
  };

  const NavSection = ({
    title,
    items,
  }: {
    title?: string;
    items: NavItem[];
  }) => (
    <div className={cn('space-y-1', collapsed && 'flex flex-col items-center')}>
      {title && !collapsed && (
        <h3 className="px-3 mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
          {title}
        </h3>
      )}
      {collapsed && title && (
        <div className="w-6 h-px bg-neutral-200 dark:bg-neutral-700 my-1" />
      )}
      {items.map((item) => (
        <NavLink key={item.href} item={item} />
      ))}
    </div>
  );

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-neutral-900/50 backdrop-blur-sm lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50',
          'bg-white dark:bg-neutral-900',
          'border-r border-neutral-200 dark:border-neutral-800',
          'flex flex-col',
          'transition-all duration-300 ease-out',
          'lg:translate-x-0 lg:static lg:z-auto lg:h-screen lg:sticky lg:top-0',
          // width: full on mobile drawer, collapsed or full on desktop
          collapsed ? 'w-72 lg:w-16' : 'w-72',
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        {/* Organization header */}
        <div
          className={cn(
            'flex-shrink-0 border-b border-neutral-200 dark:border-neutral-800',
            collapsed ? 'p-4 lg:p-2 lg:py-3' : 'p-4'
          )}
        >
          {collapsed ? (
            <>
              {/* Mobile: full header */}
              <div className="flex items-center gap-3 lg:hidden">
                <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center shadow-lg shadow-primary-500/25 flex-shrink-0">
                  <Building2 className="h-5 w-5 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="font-semibold text-neutral-900 dark:text-white truncate">
                    {tenantName}
                  </h2>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Pro Plan
                  </p>
                </div>
              </div>
              {/* Desktop: icon + toggle button stacked */}
              <div className="hidden lg:flex flex-col items-center gap-2">
                <div
                  className="h-10 w-10 rounded-xl bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center shadow-lg shadow-primary-500/25"
                  title={tenantName}
                >
                  <Building2 className="h-5 w-5 text-white" />
                </div>
                {onToggleCollapse && (
                  <button
                    type="button"
                    onClick={onToggleCollapse}
                    title="Expand sidebar"
                    aria-label="Expand sidebar"
                    className={cn(
                      'flex items-center justify-center w-8 h-8 rounded-lg',
                      'text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200',
                      'hover:bg-neutral-100 dark:hover:bg-neutral-800',
                      'transition-colors'
                    )}
                  >
                    <PanelLeftOpen className="h-4 w-4" />
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center shadow-lg shadow-primary-500/25 flex-shrink-0">
                <Building2 className="h-5 w-5 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="font-semibold text-neutral-900 dark:text-white truncate">
                  {tenantName}
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Pro Plan
                </p>
              </div>
              {/* Collapse toggle — desktop only */}
              {onToggleCollapse && (
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  title="Collapse sidebar"
                  aria-label="Collapse sidebar"
                  className={cn(
                    'hidden lg:flex items-center justify-center w-8 h-8 rounded-lg flex-shrink-0',
                    'text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200',
                    'hover:bg-neutral-100 dark:hover:bg-neutral-800',
                    'transition-colors'
                  )}
                >
                  <PanelLeftClose className="h-4 w-4" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav
          className={cn(
            'flex-1 overflow-y-auto space-y-6',
            collapsed ? 'p-4 lg:p-2 lg:py-3' : 'p-4'
          )}
        >
          <NavSection items={mainNavItems} />
          <NavSection title="Organization" items={organizationNavItems} />
          <NavSection title="Support" items={supportNavItems} />
        </nav>

        {/* Footer — hidden in collapsed desktop mode */}
        {!collapsed && (
          <div className="flex-shrink-0 p-4 border-t border-neutral-200 dark:border-neutral-800">
            <div className="rounded-xl bg-gradient-to-br from-primary-500/10 to-accent-500/10 p-4">
              <h4 className="font-medium text-neutral-900 dark:text-white text-sm">
                Need help?
              </h4>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                Check our docs or contact support
              </p>
              <Link
                href="/support"
                className={cn(
                  'mt-3 inline-flex items-center gap-1 text-xs font-medium',
                  'text-primary-600 dark:text-primary-400 hover:underline'
                )}
              >
                Get help
                <ChevronRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
        )}

        {/* Collapsed footer: settings icon only */}
        {collapsed && (
          <div className="hidden lg:flex flex-shrink-0 p-2 border-t border-neutral-200 dark:border-neutral-800 justify-center">
            <Link
              href="/settings"
              title="Settings"
              aria-label="Settings"
              className={cn(
                'flex items-center justify-center w-10 h-10 rounded-xl',
                'text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-white',
                'transition-colors'
              )}
            >
              <Settings className="h-5 w-5" />
            </Link>
          </div>
        )}
      </aside>
    </>
  );
};
