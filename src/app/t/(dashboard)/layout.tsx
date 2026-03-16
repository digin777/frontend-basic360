'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Navbar } from '@/components/layout/Navbar';
import { Sidebar } from '@/components/layout/Sidebar';
import { LoadingPage } from '@/components/ui/Loading';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { user, isLoading, isAuthenticated, logout } = useAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isLoading, isAuthenticated, router]);

  // Close sidebar on route change (mobile)
  useEffect(() => {
    setIsSidebarOpen(false);
  }, []);

  const handleLogout = async () => {
    await logout();
  };

  const handleMenuToggle = () => {
    setIsSidebarOpen((prev) => !prev);
  };

  // Show loading state while checking auth
  if (isLoading) {
    return <LoadingPage message="Loading your workspace..." />;
  }

  // Don't render dashboard if not authenticated
  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="dashboard-layout">
      {/* Sidebar */}
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        tenantName={user?.firstName ? `${user.firstName}'s Org` : 'My Organization'}
      />

      {/* Main content */}
      <div className="dashboard-content">
        {/* Navbar */}
        <Navbar
          user={user}
          onLogout={handleLogout}
          onMenuToggle={handleMenuToggle}
          isSidebarOpen={isSidebarOpen}
        />

        {/* Page content */}
        <main className="dashboard-main">
          {children}
        </main>
      </div>
    </div>
  );
}

