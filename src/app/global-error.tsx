'use client';

import { useEffect } from 'react';
import './globals.css';

/**
 * Last resort: the root layout itself failed (so no providers, no theme). It must render its own <html> and <body>,
 * and cannot use the app's components or router.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[global error]', error);
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-screen bg-neutral-50 antialiased">
        <main role="alert" className="min-h-screen flex items-center justify-center px-4">
          <div className="text-center max-w-md space-y-4">
            <p aria-hidden="true" className="text-[120px] font-bold leading-none text-neutral-200 select-none">500</p>
            <h1 className="text-2xl font-bold text-neutral-900">Something went wrong</h1>
            <p className="text-neutral-600">The application hit an unexpected problem. Please try again.</p>
            {error.digest && <p className="text-xs text-neutral-500">Reference: <code className="font-mono">{error.digest}</code></p>}
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={reset}
                className="px-5 py-2.5 rounded-xl bg-primary-600 text-white text-sm font-medium hover:bg-primary-500"
              >
                Try again
              </button>
              {/* A plain anchor on purpose: the router may be what broke. */}
              <a href="/" className="px-5 py-2.5 rounded-xl border border-neutral-200 text-neutral-700 text-sm font-medium hover:bg-neutral-100">
                Go home
              </a>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
