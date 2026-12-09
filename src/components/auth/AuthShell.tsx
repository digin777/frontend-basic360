'use client';

import type { ReactNode } from 'react';
import { Building2 } from 'lucide-react';
import { useTenant } from '@/context/TenantContext';

/** Shared background + workspace badge for the public auth pages. */
export function AuthShell({ children }: { children: ReactNode }) {
  const { tenantSlug } = useTenant();
  return (
    <div className="auth-layout relative">
      <div className="absolute inset-0 mesh-gradient opacity-50" />
      <div className="absolute inset-0 noise-overlay" />
      {tenantSlug && (
        <div className="absolute top-6 right-6 z-10">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/80 dark:bg-neutral-800/80 backdrop-blur-sm border border-neutral-200 dark:border-neutral-700">
            <Building2 className="h-4 w-4 text-primary-600 dark:text-primary-400" />
            <span className="text-sm font-medium text-neutral-900 dark:text-white">{tenantSlug}</span>
          </div>
        </div>
      )}
      <div className="relative z-10 w-full max-w-md mx-4 animate-fade-up">{children}</div>
    </div>
  );
}
