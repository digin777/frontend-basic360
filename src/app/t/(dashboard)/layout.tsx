'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Navbar } from '@/components/layout/Navbar';
import { Sidebar } from '@/components/layout/Sidebar';
import { PermissionsProvider } from '@/context/PermissionsContext';
import { RouteGuard } from '@/components/access/RouteGuard';
import { LoadingPage } from '@/components/ui/Loading';
import { tenantApi } from '@/lib/api/tenants';
import type { Tenant } from '@/lib/api/tenants';

const planLabelFor = (t: Tenant | null): string | undefined => {
  if (!t) return undefined;
  if (t.subscriptionStatus === 'trial' && t.trialEndsAt) {
    const days = Math.ceil((new Date(t.trialEndsAt).getTime() - Date.now()) / 86_400_000);
    return days > 0 ? `Trial · ${days} day${days === 1 ? '' : 's'} left` : 'Trial ended';
  }
  return t.subscriptionStatus.charAt(0).toUpperCase() + t.subscriptionStatus.slice(1);
};

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading, isAuthenticated, logout } = useAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const pathname = usePathname();
  const [tenant, setTenant] = useState<Tenant | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    tenantApi
      .getProfile()
      .then((res) => setTenant(res.data?.tenant ?? null))
      .catch(() => setTenant(null)); // sidebar falls back to a generic label
  }, [isAuthenticated]);

  // Auto-collapse when entering a store detail page, restore when leaving
  const isStoreDetail = /^\/stores\/[^/]+/.test(pathname);
  useEffect(() => {
    setIsSidebarCollapsed(isStoreDetail);
  }, [isStoreDetail]);

  const handleLogout = async () => {
    await logout();
  };

  const handleMenuToggle = () => {
    setIsSidebarOpen((prev) => !prev);
  };

  const handleCollapseToggle = () => {
    setIsSidebarCollapsed((prev) => !prev);
  };

  if (isLoading) {
    return <LoadingPage message="Loading your workspace..." />;
  }

  if (!isAuthenticated) {
    return <LoadingPage message="Redirecting to login..." />;
  }

  return (
    <PermissionsProvider>
    <div className="dashboard-layout">
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        tenantName={tenant?.name ?? 'My Organization'}
        planLabel={planLabelFor(tenant)}
        collapsed={isSidebarCollapsed}
        onToggleCollapse={handleCollapseToggle}
      />

      <div className="dashboard-content">
        <Navbar
          user={user}
          onLogout={handleLogout}
          onMenuToggle={handleMenuToggle}
          isSidebarOpen={isSidebarOpen}
        />

        <main className="dashboard-main">
          <RouteGuard>{children}</RouteGuard>
        </main>
      </div>
    </div>
    </PermissionsProvider>
  );
}
