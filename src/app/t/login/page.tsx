'use client';

import { useTenant } from '@/context/TenantContext';
import { LoginForm } from '@/components/auth/LoginForm';
import { Building2 } from 'lucide-react';

export default function TenantLoginPage() {
  const { tenantSlug, getMarketingUrl } = useTenant();

  const displayName = tenantSlug
    ? tenantSlug.charAt(0).toUpperCase() + tenantSlug.slice(1)
    : 'your workspace';

  return (
    <div className="auth-layout relative">
      <div className="absolute inset-0 mesh-gradient opacity-50" />
      <div className="absolute inset-0 noise-overlay" />

      {/* Tenant badge */}
      <div className="absolute top-6 right-6 z-10">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/80 dark:bg-neutral-800/80 backdrop-blur-sm border border-neutral-200 dark:border-neutral-700">
          <Building2 className="h-4 w-4 text-primary-600 dark:text-primary-400" />
          <span className="text-sm font-medium text-neutral-900 dark:text-white">
            {tenantSlug}
          </span>
        </div>
      </div>

      {/* Form container */}
      <div className="relative z-10 w-full max-w-md mx-4 animate-fade-up">
        <LoginForm
          title={`Sign in to ${displayName}`}
          description="Enter your credentials to access your workspace"
          footer={
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              Wrong workspace?{' '}
              <a
                href={getMarketingUrl('/')}
                className="font-medium text-primary-600 hover:text-primary-500 dark:text-primary-400"
              >
                Find your organization
              </a>
            </p>
          }
        />
      </div>
    </div>
  );
}
