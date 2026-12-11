'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardHeader, CardContent, CardFooter } from '@/components/ui/Card';
import { authApi } from '@/lib/api/auth';
import { getErrorMessage } from '@/lib/api/index';
import { forgotPasswordSchema, resetPasswordSchema, validate, getFieldError } from '@/lib/validation';
import { Mail, Lock, ArrowLeft, ShieldCheck, CheckCircle2, KeyRound } from 'lucide-react';

type Step = 'email' | 'otp' | 'password' | 'done';
const RESEND_SECONDS = 60;
const STEPS: Step[] = ['email', 'otp', 'password'];

function Progress({ step }: { step: Step }) {
  const index = STEPS.indexOf(step);
  return (
    <ol className="flex items-center gap-2 mb-4" aria-label="Progress">
      {STEPS.map((s, i) => (
        <li key={s} className="flex-1" aria-current={i === index ? 'step' : undefined}>
          <div className={`h-1.5 rounded-full ${i <= index ? 'bg-primary-500' : 'bg-neutral-200 dark:bg-neutral-700'}`} />
        </li>
      ))}
    </ol>
  );
}

const BackToSignIn = () => (
  <Link href="/login" className="inline-flex items-center gap-1 text-sm font-medium text-primary-600 hover:text-primary-500 dark:text-primary-400">
    <ArrowLeft className="h-4 w-4" /> Back to sign in
  </Link>
);

/** Forgot password: 1) email  2) verification code  3) new password. */
export function ForgotPasswordFlow() {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [devMode, setDevMode] = useState(false);
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [form, setForm] = useState({ password: '', confirmPassword: '' });
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [failure, setFailure] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const otpRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  useEffect(() => { if (step === 'otp') otpRef.current?.focus(); }, [step]);

  const restart = () => {
    setStep('email'); setOtp(''); setResetToken(''); setForm({ password: '', confirmPassword: '' });
    setErrors({}); setFailure(''); setNotice('');
  };

  const requestCode = async (isResend: boolean) => {
    setFailure(''); setNotice('');
    const result = validate(forgotPasswordSchema, { email: email.trim() });
    if (!result.success) { setErrors(result.errors || {}); return; }
    setBusy(true);
    try {
      const res = await authApi.forgotPassword(email.trim());
      setDevMode(!!res.data?.devOtpEnabled);
      setCooldown(RESEND_SECONDS);
      setOtp('');
      setStep('otp');
      if (isResend) setNotice('If the account exists, a new code is on its way.');
    } catch (err) {
      setFailure(getErrorMessage(err)); // transport / rate-limit only: the API answers identically for unknown emails
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setFailure(''); setNotice('');
    if (!/^\d{4,8}$/.test(otp)) { setFailure('Enter the numeric code from your email.'); return; }
    setBusy(true);
    try {
      const res = await authApi.verifyResetOtp(email.trim(), otp);
      if (!res.data?.resetToken) throw new Error('Verification failed. Please try again.');
      setResetToken(res.data.resetToken);
      setStep('password');
    } catch (err) {
      setFailure(getErrorMessage(err));
      setOtp('');
      otpRef.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFailure('');
    const result = validate(resetPasswordSchema, form);
    if (!result.success) { setErrors(result.errors || {}); return; }
    setBusy(true);
    try {
      await authApi.resetPassword(resetToken, form.password, form.confirmPassword);
      setResetToken('');
      setStep('done');
    } catch (err) {
      setFailure(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const onPasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm((p) => ({ ...p, [name]: value }));
    setErrors((p) => { const n = { ...p }; delete n[name]; return n; });
    setFailure('');
  };

  if (step === 'done') {
    return (
      <Card variant="elevated" className="w-full max-w-md">
        <CardHeader title="Password updated" description="You can now sign in with your new password." />
        <CardContent>
          <div className="flex flex-col items-center gap-3 py-2">
            <CheckCircle2 className="h-10 w-10 text-success-500" />
            <Link href="/login" className="w-full"><Button fullWidth>Continue to sign in</Button></Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (step === 'password') {
    return (
      <Card variant="elevated" className="w-full max-w-md">
        <CardHeader title="Choose a new password" description="Use at least 8 characters with upper and lower case letters, a number and a symbol." />
        <CardContent>
          <Progress step={step} />
          <form method="post" onSubmit={savePassword} noValidate className="space-y-5">
            <Input label="New password" name="password" type="password" value={form.password} onChange={onPasswordChange}
              error={getFieldError(errors, 'password')} leftIcon={<Lock className="h-5 w-5" />} autoComplete="new-password" autoFocus disabled={busy} required />
            <Input label="Confirm new password" name="confirmPassword" type="password" value={form.confirmPassword} onChange={onPasswordChange}
              error={getFieldError(errors, 'confirmPassword')} leftIcon={<Lock className="h-5 w-5" />} autoComplete="new-password" disabled={busy} required />
            {failure && (
              <p role="alert" className="text-sm text-error-500">
                {failure}{' '}
                <button type="button" onClick={restart} className="font-medium underline">Start over</button>
              </p>
            )}
            <Button type="submit" fullWidth isLoading={busy}>Update password</Button>
          </form>
        </CardContent>
        <CardFooter className="justify-center"><BackToSignIn /></CardFooter>
      </Card>
    );
  }

  if (step === 'otp') {
    return (
      <Card variant="elevated" className="w-full max-w-md">
        <CardHeader
          title="Enter verification code"
          description={devMode ? 'Development mode: no email was sent.' : `We sent a code to ${email.trim()}. It expires in 10 minutes.`}
        />
        <CardContent>
          <Progress step={step} />
          <form method="post" onSubmit={verifyCode} noValidate className="space-y-5">
            {devMode && (
              <p className="rounded-xl bg-warning-500/10 px-4 py-3 text-sm text-neutral-700 dark:text-neutral-300">
                Use the development code (default <strong>1234</strong>). This shortcut is switched off automatically in production.
              </p>
            )}
            <Input
              ref={otpRef}
              label="Verification code"
              name="otp"
              value={otp}
              onChange={(e) => { setOtp(e.target.value.replace(/\D/g, '').slice(0, 8)); setFailure(''); setNotice(''); }}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder={devMode ? '1234' : '123456'}
              leftIcon={<ShieldCheck className="h-5 w-5" />}
              disabled={busy}
              required
            />
            {failure && <p role="alert" className="text-sm text-error-500">{failure}</p>}
            {notice && <p role="status" className="text-sm text-success-600">{notice}</p>}
            <Button type="submit" fullWidth isLoading={busy} disabled={otp.length < 4}>Verify code</Button>
            <div className="flex items-center justify-between text-sm">
              <button type="button" className="font-medium text-primary-600 hover:text-primary-500 dark:text-primary-400" onClick={restart} disabled={busy}>
                Use a different email
              </button>
              {!devMode && (
                <button type="button" className="font-medium text-primary-600 hover:text-primary-500 disabled:text-neutral-400 disabled:no-underline dark:text-primary-400"
                  onClick={() => requestCode(true)} disabled={busy || cooldown > 0}>
                  {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
                </button>
              )}
            </div>
          </form>
        </CardContent>
        <CardFooter className="justify-center"><BackToSignIn /></CardFooter>
      </Card>
    );
  }

  return (
    <Card variant="elevated" className="w-full max-w-md">
      <CardHeader title="Forgot your password?" description="Enter your email and we'll send you a verification code." />
      <CardContent>
        <Progress step={step} />
        <form method="post" onSubmit={(e) => { e.preventDefault(); requestCode(false); }} noValidate className="space-y-5">
          <Input label="Email address" name="email" type="email" value={email}
            onChange={(e) => { setEmail(e.target.value); setErrors({}); setFailure(''); }}
            error={getFieldError(errors, 'email')} placeholder="you@example.com" leftIcon={<Mail className="h-5 w-5" />}
            autoComplete="email" autoFocus disabled={busy} required />
          {failure && <p role="alert" className="text-sm text-error-500">{failure}</p>}
          <Button type="submit" fullWidth isLoading={busy} rightIcon={<KeyRound className="h-4 w-4" />}>Send code</Button>
        </form>
      </CardContent>
      <CardFooter className="justify-center"><BackToSignIn /></CardFooter>
    </Card>
  );
}
