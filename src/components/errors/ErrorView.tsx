'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ArrowLeft, Compass, Home, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';

type Kind = 'not-found' | 'error';

interface ErrorViewProps {
  kind: Kind;
  title?: string;
  message?: string;
  /** Support reference (Next's error digest). Shown so a problem can be traced in the server logs. */
  reference?: string;
  /** Developer-only detail; callers pass it only outside production. */
  detail?: string;
  /** Retry handler for error pages. */
  onRetry?: () => void;
  /** Where "home" points: the dashboard inside the app, the site root elsewhere. */
  homeHref?: string;
  homeLabel?: string;
  /** Fill the whole viewport (root pages) or just the content area (inside the dashboard layout). */
  fullScreen?: boolean;
  children?: ReactNode;
}

const COPY: Record<Kind, { code: string; title: string; message: string }> = {
  'not-found': { code: '404', title: 'Page not found', message: "The page you're looking for doesn't exist or has been moved." },
  error: { code: '500', title: 'Something went wrong', message: 'An unexpected error occurred. You can try again, or come back in a moment.' },
};

const primaryBtn = 'inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-primary-500 to-primary-600 text-white text-sm font-medium shadow-lg shadow-primary-500/25 hover:shadow-primary-500/40 transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2';
const secondaryBtn = 'inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 text-sm font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500';

/** One look for every error and not-found page, so a failure never looks like a different product. */
export function ErrorView({
  kind, title, message, reference, detail, onRetry, homeHref = '/', homeLabel = 'Go home', fullScreen = true, children,
}: ErrorViewProps) {
  const router = useRouter();
  const copy = COPY[kind];
  const Icon = kind === 'not-found' ? Compass : AlertTriangle;

  return (
    <div
      role={kind === 'error' ? 'alert' : undefined}
      className={cn('flex items-center justify-center px-4', fullScreen ? 'min-h-screen bg-neutral-50 dark:bg-neutral-950' : 'min-h-[60vh] py-12')}
    >
      <div className="text-center max-w-lg">
        <div className="relative">
          <p aria-hidden="true" className="text-[120px] sm:text-[160px] font-bold leading-none select-none text-neutral-200 dark:text-neutral-800">
            {copy.code}
          </p>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className={cn(
              'h-16 w-16 rounded-2xl flex items-center justify-center shadow-2xl',
              kind === 'error' ? 'bg-gradient-to-br from-error-500 to-error-600 shadow-error-500/25' : 'bg-gradient-to-br from-primary-500 to-primary-600 shadow-primary-500/25',
            )}>
              <Icon className="h-8 w-8 text-white" aria-hidden="true" />
            </div>
          </div>
        </div>

        <div className="mt-6 space-y-3">
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white">{title ?? copy.title}</h1>
          <p className="text-neutral-600 dark:text-neutral-400">{message ?? copy.message}</p>
          {detail && (
            <pre className="mx-auto max-w-full overflow-x-auto rounded-lg bg-neutral-100 dark:bg-neutral-900 p-3 text-left text-xs text-neutral-600 dark:text-neutral-400">{detail}</pre>
          )}
          {reference && (
            <p className="text-xs text-neutral-500">Reference: <code className="font-mono">{reference}</code></p>
          )}
        </div>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          {onRetry && (
            <button type="button" onClick={onRetry} className={primaryBtn}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" /> Try again
            </button>
          )}
          <Link href={homeHref} className={onRetry ? secondaryBtn : primaryBtn}>
            <Home className="h-4 w-4" aria-hidden="true" /> {homeLabel}
          </Link>
          <button type="button" onClick={() => router.back()} className={secondaryBtn}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Go back
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
