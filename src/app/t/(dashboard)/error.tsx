'use client';

import { useEffect } from 'react';
import { ErrorView } from '@/components/errors/ErrorView';

/** Chunk/network failures after a deploy: a reload fixes them, a plain retry does not. */
const isStaleBundle = (e: Error) => /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module/i.test(`${e.name} ${e.message}`);

/** An unexpected error inside a dashboard page. Renders inside the layout, so the sidebar and navbar stay usable. */
export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[dashboard error]', error);
  }, [error]);

  const stale = isStaleBundle(error);
  return (
    <ErrorView
      kind="error"
      fullScreen={false}
      title={stale ? 'A new version is available' : undefined}
      message={stale ? 'The app was updated while this page was open. Reload to continue.' : 'This page hit an unexpected problem. Your other pages are not affected.'}
      reference={error.digest}
      detail={process.env.NODE_ENV !== 'production' ? error.message : undefined}
      onRetry={stale ? () => window.location.reload() : reset}
      homeHref="/dashboard"
      homeLabel="Dashboard"
    />
  );
}
