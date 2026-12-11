'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardHeader, CardContent, CardFooter } from '@/components/ui/Card';
import { LoadingPage } from '@/components/ui/Loading';
import { Badge } from '@/components/ui/Badge';
import { invitationApi } from '@/lib/api/invitations';
import { getErrorMessage } from '@/lib/api/index';
import {
  acceptInvitationSchema,
  type AcceptInvitationFormData,
  validate,
  getFieldError,
} from '@/lib/validation';
import type { Invitation } from '@/types';
import {
  User,
  Mail,
  Lock,
  Building2,
  Shield,
  Check,
  X,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';

export default function InvitationPage() {
  const params = useParams();
  const router = useRouter();
  const { success, error: showError } = useToast();
  
  const token = params.token as string;
  
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [formData, setFormData] = useState<AcceptInvitationFormData>({
    email: '',
    firstName: '',
    lastName: '',
    username: '',
    password: '',
  });
  const [formErrors, setFormErrors] = useState<Record<string, string[]>>({});

  // Fetch invitation details
  useEffect(() => {
    const fetchInvitation = async () => {
      try {
        const response = await invitationApi.getInvitation(token);
        
        const inv = response.data?.invitation;
        if (inv) {
          setInvitation(inv as unknown as Invitation);
          setFormData((prev) => ({
            ...prev,
            email: inv.email,
          }));
        }
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setIsLoading(false);
      }
    };

    if (token) {
      fetchInvitation();
    }
  }, [token]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) {
      setFormErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  const handleAccept = async (e: React.FormEvent) => {
    e.preventDefault();

    const result = validate(acceptInvitationSchema, formData);
    if (!result.success) {
      setFormErrors(result.errors || {});
      return;
    }

    setIsSubmitting(true);
    try {
      await invitationApi.acceptInvitation(token, {
        email: formData.email,
        username: formData.username,
        password: formData.password,
        confirmPassword: formData.password,
        firstName: formData.firstName,
        lastName: formData.lastName,
      });
      
      success(
        'Welcome aboard!',
        'Your account has been created. Redirecting to login...'
      );
      
      setTimeout(() => {
        router.push('/login');
      }, 2000);
    } catch (err) {
      showError('Failed to accept invitation', getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReject = async () => {
    setIsSubmitting(true);
    try {
      await invitationApi.rejectInvitation(token);
      
      success('Invitation declined', 'The invitation has been rejected.');
      
      setTimeout(() => {
        router.push('/');
      }, 2000);
    } catch (err) {
      showError('Failed to reject invitation', getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return <LoadingPage message="Loading invitation..." />;
  }

  if (error || !invitation) {
    return (
      <div className="auth-layout">
        <Card variant="elevated" className="w-full max-w-md mx-4">
          <CardContent className="text-center py-12">
            <div className="mx-auto h-16 w-16 rounded-full bg-error-50 dark:bg-error-500/10 flex items-center justify-center mb-6">
              <AlertCircle className="h-8 w-8 text-error-500" />
            </div>
            <h2 className="text-xl font-semibold text-neutral-900 dark:text-white">
              Invalid Invitation
            </h2>
            <p className="mt-2 text-neutral-600 dark:text-neutral-400">
              {error || 'This invitation link is invalid or has expired.'}
            </p>
            <Link href="/" className="mt-6 inline-block">
              <Button variant="outline">Back to home</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="auth-layout relative min-h-screen py-12">
      {/* Background */}
      <div className="absolute inset-0 mesh-gradient opacity-50" />
      <div className="absolute inset-0 noise-overlay" />

      {/* Logo */}
      <div className="fixed top-6 left-6 z-10">
        <Link href="/" className="flex items-center gap-2 group">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center shadow-lg shadow-primary-500/25 group-hover:shadow-primary-500/40 transition-shadow">
            <span className="text-white font-bold text-sm">B</span>
          </div>
        </Link>
      </div>

      <div className="relative z-10 w-full max-w-lg mx-4 animate-fade-up">
        <Card variant="elevated">
          {/* Invitation Header */}
          <div className="p-6 bg-gradient-to-br from-primary-500/10 to-accent-500/10 border-b border-neutral-200 dark:border-neutral-700 rounded-t-2xl">
            <div className="flex items-center gap-4 mb-4">
              <div className="h-14 w-14 rounded-xl bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center shadow-lg shadow-primary-500/25">
                <Building2 className="h-7 w-7 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-neutral-900 dark:text-white">
                  You&apos;ve been invited!
                </h1>
                <p className="text-neutral-600 dark:text-neutral-400">
                  Join <span className="font-medium text-primary-600 dark:text-primary-400">
                    {invitation.tenant?.name || 'the organization'}
                  </span>
                </p>
              </div>
            </div>

            {/* Roles */}
            {invitation.roleArns && invitation.roleArns.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {invitation.roleArns.map((arn) => (
                  <Badge key={arn} variant="primary" size="sm">
                    <Shield className="h-3 w-3 mr-1" />
                    {arn.split('/').pop()}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <CardContent>
            <form method="post" onSubmit={handleAccept} className="space-y-5">
              <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-6">
                Create your account to join the organization. You&apos;ll be able to access 
                all the features and collaborate with your team.
              </p>

              <Input
                label="Email address"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleChange}
                error={getFieldError(formErrors, 'email')}
                leftIcon={<Mail className="h-5 w-5" />}
                disabled={true}
              />

              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="First name"
                  name="firstName"
                  value={formData.firstName}
                  onChange={handleChange}
                  error={getFieldError(formErrors, 'firstName')}
                  leftIcon={<User className="h-5 w-5" />}
                  disabled={isSubmitting}
                  required
                />

                <Input
                  label="Last name"
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleChange}
                  error={getFieldError(formErrors, 'lastName')}
                  leftIcon={<User className="h-5 w-5" />}
                  disabled={isSubmitting}
                  required
                />
              </div>

              <Input
                label="Username"
                name="username"
                value={formData.username}
                onChange={handleChange}
                error={getFieldError(formErrors, 'username')}
                placeholder="johndoe"
                helperText="Choose a unique username for your account"
                disabled={isSubmitting}
                required
              />

              <Input
                label="Password"
                name="password"
                type="password"
                value={formData.password}
                onChange={handleChange}
                error={getFieldError(formErrors, 'password')}
                leftIcon={<Lock className="h-5 w-5" />}
                placeholder="••••••••"
                helperText="At least 8 characters with uppercase, lowercase, number, and symbol"
                autoComplete="new-password"
                disabled={isSubmitting}
                required
              />

              <div className="flex flex-col sm:flex-row gap-3 pt-4">
                <Button
                  type="submit"
                  fullWidth
                  isLoading={isSubmitting}
                  leftIcon={<Check className="h-4 w-4" />}
                >
                  Accept & Join
                </Button>
                
                <Button
                  type="button"
                  variant="outline"
                  fullWidth
                  onClick={handleReject}
                  disabled={isSubmitting}
                  leftIcon={<X className="h-4 w-4" />}
                >
                  Decline
                </Button>
              </div>
            </form>
          </CardContent>

          <CardFooter className="justify-center">
            <p className="text-xs text-neutral-500 text-center">
              By accepting, you agree to our{' '}
              <Link href="/terms" className="text-primary-600 hover:underline">
                Terms of Service
              </Link>{' '}
              and{' '}
              <Link href="/privacy" className="text-primary-600 hover:underline">
                Privacy Policy
              </Link>
            </p>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}

