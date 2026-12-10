import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { SessionProvider } from 'next-auth/react';
import { ToastProvider } from '@/components/ui/Toast';
import { AuthProvider } from '@/context/AuthContext';
import { TenantProvider } from '@/context/TenantContext';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-geist-sans',
});

export const metadata: Metadata = {
  title: {
    default: 'Basic360 - Multi-Tenant SaaS Platform',
    template: '%s | Basic360',
  },
  description: 'Secure multi-tenant platform with role-based access control',
  keywords: ['SaaS', 'Multi-tenant', 'RBAC', 'Authentication', 'Authorization'],
  authors: [{ name: 'Basic360 Team' }],
  creator: 'Basic360',
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3001'),
  openGraph: {
    type: 'website',
    locale: 'en_US',
    siteName: 'Basic360',
    title: 'Basic360 - Multi-Tenant SaaS Platform',
    description: 'Secure multi-tenant platform with role-based access control',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Basic360 - Multi-Tenant SaaS Platform',
    description: 'Secure multi-tenant platform with role-based access control',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0f172a' },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        {/* Apply the saved theme before the first paint so there is no light flash (keep the key in step with hooks/useTheme.ts). */}
        <script
          dangerouslySetInnerHTML={{
            __html: "try{var t=localStorage.getItem('basic360-theme');var d=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d)}catch(e){}",
          }}
        />
      </head>
      <body className="min-h-screen bg-neutral-50 dark:bg-neutral-950 antialiased">
        <SessionProvider>
          <AuthProvider>
            <TenantProvider>
              <ToastProvider position="top-right">
                {children}
              </ToastProvider>
            </TenantProvider>
          </AuthProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
