'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Lock, PackageOpen, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { usePermissions } from '@/context/PermissionsContext';
import { firstAllowedPath, policyFor } from '@/lib/access/routePolicy';
import { MODULE_INFO } from '@/lib/access/modules';
import { LoadingPage } from '@/components/ui/Loading';
import { Button } from '@/components/ui/Button';
import { ErrorView } from '@/components/errors/ErrorView';

/**
 * Blocks a screen the person has no permission for. The page itself is never rendered, so its data calls never run.
 *  - loading: a loader (never flashes the page, never guesses);
 *  - failed to read permissions: a retry;
 *  - denied (or no policy for the screen): an in-place "no access" message, no redirect (so no loops).
 * The API still refuses the data independently: this is about what the person sees.
 */
export function RouteGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { status, canAccess, can, refresh, moduleBlocked } = usePermissions();

  if (status === 'loading') return <LoadingPage message="Checking your access..." />;

  if (status === 'error') {
    return (
      <div className="mx-auto max-w-md py-24 text-center space-y-4">
        <RefreshCw className="mx-auto h-8 w-8 text-neutral-400" />
        <h1 className="text-lg font-semibold text-neutral-900 dark:text-white">Could not verify your access</h1>
        <p className="text-sm text-neutral-500">Check your connection and try again.</p>
        <Button onClick={() => void refresh()}>Try again</Button>
      </div>
    );
  }

  if (canAccess(pathname)) return <>{children}</>;

  // A screen with no policy entry is not a screen we serve: show the normal 404 rather than a permission message.
  if (!policyFor(pathname)) {
    return <ErrorView kind="not-found" fullScreen={false} homeHref="/dashboard" homeLabel="Dashboard" />;
  }

  // The screen belongs to a module the company does not have: say that, instead of blaming the person's permissions.
  if (moduleBlocked(pathname)) {
    const info = MODULE_INFO[policyFor(pathname)?.module ?? ''];
    return (
      <div className="mx-auto max-w-md py-24 text-center space-y-4" role="alert">
        <PackageOpen className="mx-auto h-8 w-8 text-neutral-400" />
        <h1 className="text-lg font-semibold text-neutral-900 dark:text-white">{info?.label ?? 'This feature'} isn&apos;t part of your plan</h1>
        <p className="text-sm text-neutral-500">
          {info?.description ? `${info.description} ` : ''}Contact your account manager if you would like it added to your company.
        </p>
        <Link href={firstAllowedPath(can)} className="inline-block text-sm font-medium text-primary-600 hover:underline">
          Go to {firstAllowedPath(can) === '/dashboard' ? 'the dashboard' : 'a page you can open'}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md py-24 text-center space-y-4" role="alert">
      <Lock className="mx-auto h-8 w-8 text-neutral-400" />
      <h1 className="text-lg font-semibold text-neutral-900 dark:text-white">You don&apos;t have access to this page</h1>
      <p className="text-sm text-neutral-500">
        Ask an administrator to give your role the permission it needs.
      </p>
      <Link href={firstAllowedPath(can)} className="inline-block text-sm font-medium text-primary-600 hover:underline">
        Go to {firstAllowedPath(can) === '/dashboard' ? 'the dashboard' : 'a page you can open'}
      </Link>
    </div>
  );
}
