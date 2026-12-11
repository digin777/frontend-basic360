'use client';

import Link from 'next/link';
import { Store } from 'lucide-react';

/** Shown instead of a store's pages when the API refused the store (the person is not assigned to it). */
export function StoreNotAssigned() {
  return (
    <div className="mx-auto max-w-md py-24 text-center space-y-4" role="alert">
      <Store className="mx-auto h-8 w-8 text-neutral-400" />
      <h1 className="text-lg font-semibold text-neutral-900 dark:text-white">You&apos;re not assigned to this store</h1>
      <p className="text-sm text-neutral-500">Ask an administrator to add you to it, or go back to the stores you can work in.</p>
      <Link href="/stores" className="inline-block text-sm font-medium text-primary-600 hover:underline">Go to my stores</Link>
    </div>
  );
}
