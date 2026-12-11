'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardHeader, CardContent, CardFooter } from '@/components/ui/Card';
import { useTenant } from '@/context/TenantContext';
import { loginSchema, type LoginFormData, validate, getFieldError } from '@/lib/validation';
import { Mail, Lock, ArrowRight } from 'lucide-react';

interface LoginFormProps {
  title?: string;
  description?: string;
  footer?: React.ReactNode;
}

export const LoginForm = ({
  title = 'Welcome back',
  description = 'Sign in to your account to continue',
  footer,
}: LoginFormProps) => {
  const router = useRouter();
  const { error: showError } = useToast();

  const [formData, setFormData] = useState<LoginFormData>({
    email: '',
    password: '',
    twoFactorCode: '',
  });
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [show2FA, setShow2FA] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Sent here by the app when the server ended the session (signed out elsewhere, password changed, account deactivated, expired).
  const [sessionEnded, setSessionEnded] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('reason') === 'session-expired') setSessionEnded(true);
  }, []);
  const { tenantSlug } = useTenant();
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const result = validate(loginSchema, formData);
    if (!result.success) {
      setErrors(result.errors || {});
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await signIn('credentials', {
        email: formData.email,
        password: formData.password,
        twoFactorCode: formData.twoFactorCode || '',
        tenantSlug: tenantSlug || '',
        redirect: false,
      });

      if (!response?.ok) {
        if (response?.code === 'two_factor_required') {
          setShow2FA(true);
          setIsSubmitting(false);
          return;
        }

        const message =
          response?.code === 'invalid_credentials'
            ? 'Invalid email or password'
            : response?.error || 'Login failed. Please check your credentials.';
        showError('Login failed', message);
        setIsSubmitting(false);
        return;
      }

      router.refresh();
      router.push('/dashboard');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'An unexpected error occurred.';
      showError('Login failed', message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card variant="elevated" className="w-full max-w-md">
      <CardHeader
        title={title}
        description={description}
      />

      <CardContent>
        {sessionEnded && (
          <p role="status" className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-900/20 dark:text-amber-200">
            Your session ended. Please sign in again.
          </p>
        )}
        <form method="post" onSubmit={handleSubmit} className="space-y-5">
          <Input
            label="Email address"
            name="email"
            type="email"
            value={formData.email}
            onChange={handleChange}
            error={getFieldError(errors, 'email')}
            placeholder="you@example.com"
            leftIcon={<Mail className="h-5 w-5" />}
            autoComplete="email"
            disabled={isSubmitting}
            required
          />

          <Input
            label="Password"
            name="password"
            type="password"
            value={formData.password}
            onChange={handleChange}
            error={getFieldError(errors, 'password')}
            placeholder="••••••••"
            leftIcon={<Lock className="h-5 w-5" />}
            autoComplete="current-password"
            disabled={isSubmitting}
            required
          />

          {show2FA && (
            <Input
              label="Two-factor code"
              name="twoFactorCode"
              type="text"
              value={formData.twoFactorCode || ''}
              onChange={handleChange}
              error={getFieldError(errors, 'twoFactorCode')}
              placeholder="000000"
              helperText="Enter the 6-digit code from your authenticator app"
              maxLength={6}
              disabled={isSubmitting}
            />
          )}

          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
              />
              <span className="text-sm text-neutral-600 dark:text-neutral-400">
                Remember me
              </span>
            </label>

            <Link
              href="/forgot-password"
              className="text-sm font-medium text-primary-600 hover:text-primary-500 dark:text-primary-400"
            >
              Forgot password?
            </Link>
          </div>

          <Button
            type="submit"
            fullWidth
            isLoading={isSubmitting}
            rightIcon={<ArrowRight className="h-4 w-4" />}
          >
            Sign in
          </Button>
        </form>
      </CardContent>

      <CardFooter className="justify-center">
        {footer ?? (
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            Don&apos;t have an account?{' '}
            <Link
              href="/signup"
              className="font-medium text-primary-600 hover:text-primary-500 dark:text-primary-400"
            >
              Create organization
            </Link>
          </p>
        )}
      </CardFooter>
    </Card>
  );
};
