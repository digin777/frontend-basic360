'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardHeader, CardContent, CardFooter } from '@/components/ui/Card';
import { loginSchema, type LoginFormData, validate, getFieldError } from '@/lib/validation';
import { getErrorMessage } from '@/lib/api/index';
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
  const { login, isLoading } = useAuth();
  const { error: showError } = useToast();
  
  const [formData, setFormData] = useState<LoginFormData>({
    email: '',
    password: '',
    twoFactorCode: '',
  });
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [show2FA, setShow2FA] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    // Clear error when user starts typing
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

    // Validate form
    const result = validate(loginSchema, formData);
    if (!result.success) {
      setErrors(result.errors || {});
      return;
    }

    try {
      await login(formData.email, formData.password, formData.twoFactorCode || undefined);
    } catch (err: unknown) {
      const message = getErrorMessage(err);
      
      // Check if 2FA is required
      if (message.toLowerCase().includes('2fa') || message.toLowerCase().includes('two-factor')) {
        setShow2FA(true);
      } else {
        showError('Login failed', message);
      }
    }
  };

  return (
    <Card variant="elevated" className="w-full max-w-md">
      <CardHeader
        title={title}
        description={description}
      />
      
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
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
            disabled={isLoading}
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
            disabled={isLoading}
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
              disabled={isLoading}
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
            isLoading={isLoading}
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

