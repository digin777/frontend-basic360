'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Navbar } from '@/components/layout/Navbar';
import { Sidebar } from '@/components/layout/Sidebar';
import { LoadingPage } from '@/components/ui/Loading';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading, isAuthenticated, logout } = useAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const pathname = usePathname();

  // Collapse the main sidebar to icon-only when inside a store detail page
  // e.g. /stores/abc123 or /stores/abc123/inventory — but NOT /stores (the list)
  const isStoreDetail = /^\/stores\/[^/]+/.test(pathname);

  const handleLogout = async () => {
    await logout();
  };

  const handleMenuToggle = () => {
    setIsSidebarOpen((prev) => !prev);
  };

  if (isLoading) {
    return <LoadingPage message="Loading your workspace..." />;
  }

  if (!isAuthenticated) {
    return <LoadingPage message="Redirecting to login..." />;
  }

  return (
    <div className="dashboard-layout">
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        tenantName={user?.firstName ? `${user.firstName}'s Org` : 'My Organization'}
        collapsed={isStoreDetail}
      />

      <div className="dashboard-content">
        <Navbar
          user={user}
          onLogout={handleLogout}
          onMenuToggle={handleMenuToggle}
          isSidebarOpen={isSidebarOpen}
        />

        <main className="dashboard-main">
          {children}
        </main>
      </div>
    </div>
  );
}
