'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AuthShell } from '@/components/auth/AuthShell';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardHeader, CardContent, CardFooter } from '@/components/ui/Card';
import { getTenantUrl } from '@/lib/tenant';
import { Globe, ArrowLeft } from 'lucide-react';

/** Passwords belong to a workspace, so on the main site we first ask which one. */
export default function MarketingForgotPasswordPage() {
  const [slug, setSlug] = useState('');
  const [error, setError] = useState('');

  const go = (e: React.FormEvent) => {
    e.preventDefault();
    const s = slug.trim().toLowerCase().replace(/\.basic360\.app.*$/, '');
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)) {
      setError('Enter your workspace name, e.g. "acme"');
      return;
    }
    window.location.href = getTenantUrl(s, '/forgot-password');
  };

  return (
    <AuthShell>
      <Card variant="elevated" className="w-full max-w-md">
        <CardHeader title="Reset your password" description="First, tell us which workspace your account belongs to." />
        <CardContent>
          <form method="post" onSubmit={go} noValidate className="space-y-5">
            <Input label="Workspace" name="slug" value={slug} onChange={(e) => { setSlug(e.target.value); setError(''); }}
              error={error} placeholder="acme" leftIcon={<Globe className="h-5 w-5" />} helperText="The first part of your address: acme.basic360.app" required />
            <Button type="submit" fullWidth>Continue</Button>
          </form>
        </CardContent>
        <CardFooter className="justify-center">
          <Link href="/login" className="inline-flex items-center gap-1 text-sm font-medium text-primary-600 hover:text-primary-500 dark:text-primary-400">
            <ArrowLeft className="h-4 w-4" /> Back to sign in
          </Link>
        </CardFooter>
      </Card>
    </AuthShell>
  );
}
