'use client';

import { useState } from 'react';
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
