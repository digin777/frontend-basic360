import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-50 dark:bg-neutral-950">
      <div className="text-center">
        {/* Large 404 */}
        <div className="relative">
          <h1 className="text-[150px] sm:text-[200px] font-bold text-neutral-200 dark:text-neutral-800 leading-none select-none">
            404
          </h1>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="h-20 w-20 rounded-2xl bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center shadow-2xl shadow-primary-500/25">
              <span className="text-white font-bold text-3xl">?</span>
            </div>
          </div>
        </div>

        {/* Message */}
        <div className="mt-8 space-y-3">
          <h2 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-white">
            Page not found
          </h2>
          <p className="text-neutral-600 dark:text-neutral-400 max-w-md mx-auto">
            The page you&apos;re looking for doesn&apos;t exist or has been moved.
          </p>
        </div>

        {/* Actions */}
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            href="/"
            className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-gradient-to-r from-primary-500 to-primary-600 text-white font-medium shadow-lg shadow-primary-500/25 hover:shadow-primary-500/40 transition-all hover:-translate-y-0.5"
          >
            Go back home
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center px-6 py-3 rounded-xl border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}




