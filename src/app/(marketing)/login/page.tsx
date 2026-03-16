import { Metadata } from 'next';
import { LoginForm } from '@/components/auth/LoginForm';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Sign In',
  description: 'Sign in to your Basic360 account',
};

export default function LoginPage() {
  return (
    <div className="auth-layout relative">
      {/* Background pattern */}
      <div className="absolute inset-0 mesh-gradient opacity-50" />
      <div className="absolute inset-0 noise-overlay" />
      
      {/* Back to home */}
      <div className="absolute top-6 left-6 z-10">
        <Link
          href="/"
          className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white transition-colors"
        >
          <svg
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M10 19l-7-7m0 0l7-7m-7 7h18"
            />
          </svg>
          Back to home
        </Link>
      </div>

      {/* Logo */}
      <div className="absolute top-6 right-6 z-10">
        <Link href="/" className="flex items-center gap-2 group">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center shadow-lg shadow-primary-500/25 group-hover:shadow-primary-500/40 transition-shadow">
            <span className="text-white font-bold text-sm">B</span>
          </div>
        </Link>
      </div>

      {/* Form container */}
      <div className="relative z-10 w-full max-w-md mx-4 animate-fade-up">
        <LoginForm />

        <p className="mt-4 text-center text-xs text-neutral-500 dark:text-neutral-500">
          Looking for your workspace? Go to{' '}
          <span className="font-medium text-neutral-700 dark:text-neutral-300">
            your-org.basic360.app
          </span>
        </p>
      </div>
    </div>
  );
}

