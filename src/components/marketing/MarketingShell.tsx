import Link from 'next/link';
import type { ReactNode } from 'react';

const FOOTER_LINKS = [
  { href: '/docs', label: 'Documentation' },
  { href: '/support', label: 'Support' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/terms', label: 'Terms' },
];

/** Header, readable content column and footer shared by the public information pages. */
export function MarketingShell({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-neutral-950">
      <header className="border-b border-neutral-200 dark:border-neutral-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2" aria-label="Basic360 home">
            <span className="h-8 w-8 rounded-lg bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center">
              <span className="text-white font-bold text-sm">B</span>
            </span>
            <span className="font-semibold text-neutral-900 dark:text-white">Basic360</span>
          </Link>
          <Link href="/login" className="text-sm font-medium text-primary-600 hover:underline">Sign in</Link>
        </div>
      </header>

      <main className="flex-1">
        <article className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
          <h1 className="text-3xl sm:text-4xl font-bold text-neutral-900 dark:text-white">{title}</h1>
          {intro && <p className="mt-3 text-lg text-neutral-600 dark:text-neutral-400">{intro}</p>}
          <div className="mt-10 space-y-8 text-neutral-700 dark:text-neutral-300 leading-relaxed [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-neutral-900 dark:[&_h2]:text-white [&_h2]:mb-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1.5 [&_a]:text-primary-600 [&_a:hover]:underline">
            {children}
          </div>
        </article>
      </main>

      <footer className="border-t border-neutral-200 dark:border-neutral-800 py-8">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-neutral-500">
          <nav aria-label="Footer" className="flex items-center gap-6">
            {FOOTER_LINKS.map((l) => <Link key={l.href} href={l.href} className="hover:text-neutral-900 dark:hover:text-white transition-colors">{l.label}</Link>)}
          </nav>
          <p>© {new Date().getFullYear()} Basic360. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}

/** The address people should write to, when the deployment has configured one (NEXT_PUBLIC_SUPPORT_EMAIL). */
export const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || '';
