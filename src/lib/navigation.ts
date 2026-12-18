/**
 * The ONE definition of the app's menus. The sidebars render these lists and the global search indexes them, so a new
 * menu entry shows up in both. Pure data (no React): safe to unit-test.
 */
import {
  LayoutDashboard, Users, UserRound, Shield, Settings, Store, Receipt, Package, FolderTree, Truck,
  ShoppingCart, TrendingUp, BarChart3, Tags, Wallet, Clock, UserCog, ClipboardList, Percent, BookOpen, TicketPercent,
} from 'lucide-react';
import type { NavItem } from '@/types';

export const mainNavItems: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Stores', href: '/stores', icon: Store },
  { label: 'Customers', href: '/customers', icon: UserRound },
];

export const catalogNavItems: NavItem[] = [
  { label: 'Products', href: '/products', icon: Package },
  { label: 'Categories', href: '/categories', icon: FolderTree },
  { label: 'Suppliers', href: '/suppliers', icon: Truck },
  { label: 'Tax Rates', href: '/tax-rates', icon: Receipt },
  { label: 'Promotions', href: '/promotions', icon: Percent },
  { label: 'Price books', href: '/price-books', icon: BookOpen },
];

export const administrationNavItems: NavItem[] = [
  { label: 'Users', href: '/users', icon: Users, permission: 'users.view' },
  { label: 'Roles & Permissions', href: '/roles', icon: Shield, permission: 'roles.view' },
  { label: 'Settings', href: '/settings', icon: Settings },
];

export const getStoreNavItems = (storeId: string): NavItem[] => [
  { label: 'Overview', href: `/stores/${storeId}`, icon: LayoutDashboard },
  { label: 'Inventory', href: `/stores/${storeId}/inventory`, icon: Package },
  { label: 'Prices', href: `/stores/${storeId}/prices`, icon: Tags },
  { label: 'Sales', href: `/stores/${storeId}/sales`, icon: TrendingUp },
  { label: 'Cash Drawer', href: `/stores/${storeId}/cash-drawer`, icon: Wallet },
  { label: 'Shifts', href: `/stores/${storeId}/shifts`, icon: Clock },
  { label: 'Stock control', href: `/stores/${storeId}/stock`, icon: ClipboardList },
  { label: 'Purchases', href: `/stores/${storeId}/purchases`, icon: ShoppingCart },
  { label: 'Price changes', href: `/stores/${storeId}/price-overrides`, icon: TicketPercent },
  { label: 'Staff', href: `/stores/${storeId}/staff`, icon: UserCog },
  { label: 'Customers', href: `/stores/${storeId}/customers`, icon: Users },
  { label: 'Reports', href: `/stores/${storeId}/reports`, icon: BarChart3 },
  { label: 'Settings', href: `/stores/${storeId}/settings`, icon: Settings },
];
