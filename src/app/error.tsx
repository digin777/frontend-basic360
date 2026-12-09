'use client';

import { useEffect } from 'react';
import { ErrorView } from '@/components/errors/ErrorView';

/** An unexpected error in any page outside the dashboard (marketing, login, ...). */
export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[app error]', error);
  }, [error]);

  return (
    <ErrorView
      kind="error"
      reference={error.digest}
      detail={process.env.NODE_ENV !== 'production' ? error.message : undefined}
      onRetry={reset}
    />
  );
}
