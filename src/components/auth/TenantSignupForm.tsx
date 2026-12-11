'use client';

import { Select } from '@/components/ui/Select';
import { CURRENCIES } from '@/lib/currency';
import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardHeader, CardContent, CardFooter } from '@/components/ui/Card';
import { tenantApi } from '@/lib/api/tenants';
import { getErrorMessage } from '@/lib/api/index';
import {
  createTenantSchema,
  type CreateTenantFormData,
  validate,
  getFieldError,
} from '@/lib/validation';
import { generateSlug } from '@/lib/utils';
import { getTenantUrl } from '@/lib/tenant';
import {
  Building2,
  User,
  Mail,
  Lock,
  Globe,
  ArrowRight,
  Check,
  X,
  Loader2,
} from 'lucide-react';

// Slug availability status
type SlugStatus = 'idle' | 'checking' | 'available' | 'unavailable' | 'invalid';

interface SignupStep {
  id: number;
  title: string;
  description: string;
}

const steps: SignupStep[] = [
  { id: 1, title: 'Organization', description: 'Company details' },
  { id: 2, title: 'Account', description: 'Your information' },
  { id: 3, title: 'Complete', description: 'Review & finish' },
];

export const TenantSignupForm = () => {
  const router = useRouter();
  const { success, error: showError } = useToast();
  
  const [currentStep, setCurrentStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState<CreateTenantFormData>({
    name: '',
    slug: '',
    ownerEmail: '',
    ownerName: '',
    ownerPassword: '',
    subdomain: '',
    baseCurrency: 'USD',
  });
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  
  // Slug availability state
  const [slugStatus, setSlugStatus] = useState<SlugStatus>('idle');
  const [slugMessage, setSlugMessage] = useState<string>('');
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Check slug availability with debounce
  const checkSlugAvailability = useCallback(async (slug: string) => {
    // Skip if slug is too short
    if (slug.length < 3) {
      setSlugStatus('idle');
      setSlugMessage('');
      return;
    }

    setSlugStatus('checking');
    setSlugMessage('Checking availability...');

    try {
      const response = await tenantApi.checkSlug(slug);
      
      if (response.data) {
        if (!response.data.validFormat) {
          setSlugStatus('invalid');
          setSlugMessage(response.data.message);
        } else if (response.data.available) {
          setSlugStatus('available');
          setSlugMessage('This URL is available!');
        } else {
          setSlugStatus('unavailable');
          setSlugMessage(response.data.message);
        }
      }
    } catch (err) {
      setSlugStatus('idle');
      setSlugMessage('');
    }
  }, []);

  // Debounced slug check effect
  useEffect(() => {
    // Clear previous timer
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    // Reset status when slug is empty or too short
    if (!formData.slug || formData.slug.length < 3) {
      setSlugStatus('idle');
      setSlugMessage('');
      return;
    }

    // Set new debounce timer (500ms delay)
    debounceTimerRef.current = setTimeout(() => {
      checkSlugAvailability(formData.slug);
    }, 500);

    // Cleanup on unmount
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [formData.slug, checkSlugAvailability]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    
    setFormData((prev) => {
      const updated = { ...prev, [name]: value };
      
      // Auto-generate slug from company name
      if (name === 'name') {
        updated.slug = generateSlug(value);
        updated.subdomain = generateSlug(value);
      }
      
      return updated;
    });

    // Clear error when user starts typing
    if (errors[name]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  const validateStep = (step: number): boolean => {
    const fieldsPerStep: Record<number, (keyof CreateTenantFormData)[]> = {
      1: ['name', 'slug'],
      2: ['ownerName', 'ownerEmail', 'ownerPassword'],
    };

    const fields = fieldsPerStep[step] || [];

    // Create a partial schema for step validation
    const result = validate(createTenantSchema, formData);
    
    // Filter errors to only show step-relevant ones
    if (!result.success && result.errors) {
      const stepErrors: Record<string, string[]> = {};
      fields.forEach((field) => {
        if (result.errors![field]) {
          stepErrors[field] = result.errors![field];
        }
      });
      
      if (Object.keys(stepErrors).length > 0) {
        setErrors(stepErrors);
        return false;
      }
    }

    // Additional validation for step 1: check slug availability
    if (step === 1) {
      if (slugStatus === 'checking') {
        showError('Please wait', 'Checking slug availability...');
        return false;
      }
      if (slugStatus === 'unavailable' || slugStatus === 'invalid') {
        setErrors((prev) => ({
          ...prev,
          slug: [slugMessage],
        }));
        return false;
      }
      if (slugStatus === 'idle' && formData.slug.length >= 3) {
        // Slug hasn't been checked yet, trigger check
        checkSlugAvailability(formData.slug);
        showError('Please wait', 'Checking slug availability...');
        return false;
      }
    }

    return true;
  };

  const handleNextStep = () => {
    if (validateStep(currentStep)) {
      setCurrentStep((prev) => Math.min(prev + 1, steps.length));
    }
  };

  const handlePrevStep = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 1));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Final validation
    const result = validate(createTenantSchema, formData);
    if (!result.success) {
      setErrors(result.errors || {});
      return;
    }

    setIsLoading(true);
    try {
      const response = await tenantApi.signup({
        name: formData.name,
        slug: formData.slug,
        ownerEmail: formData.ownerEmail,
        ownerName: formData.ownerName,
        ownerPassword: formData.ownerPassword,
        subdomain: formData.subdomain || formData.slug,
        baseCurrency: formData.baseCurrency,
      });

      const tenantSubdomain = formData.subdomain || formData.slug;
      success('Organization created!', `Redirecting to ${tenantSubdomain}.basic360.app...`);
      
      setTimeout(() => {
        window.location.href = getTenantUrl(tenantSubdomain, '/login');
      }, 2000);
    } catch (err) {
      showError('Signup failed', getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card variant="elevated" className="w-full max-w-lg">
      {/* Step indicator */}
      <div className="px-6 pt-6">
        <div className="flex items-center justify-between mb-8">
          {steps.map((step, index) => (
            <div key={step.id} className="flex items-center">
              <div className="flex flex-col items-center">
                <div
                  className={`
                    h-10 w-10 rounded-full flex items-center justify-center font-semibold text-sm
                    transition-all duration-300
                    ${
                      currentStep > step.id
                        ? 'bg-primary-500 text-white'
                        : currentStep === step.id
                        ? 'bg-primary-500 text-white ring-4 ring-primary-500/20'
                        : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-400'
                    }
                  `}
                >
                  {currentStep > step.id ? (
                    <Check className="h-5 w-5" />
                  ) : (
                    step.id
                  )}
                </div>
                <div className="mt-2 text-center">
                  <p
                    className={`text-xs font-medium ${
                      currentStep >= step.id
                        ? 'text-neutral-900 dark:text-white'
                        : 'text-neutral-400'
                    }`}
                  >
                    {step.title}
                  </p>
                </div>
              </div>
              {index < steps.length - 1 && (
                <div
                  className={`
                    w-12 sm:w-20 h-0.5 mx-2 sm:mx-4
                    ${
                      currentStep > step.id
                        ? 'bg-primary-500'
                        : 'bg-neutral-200 dark:bg-neutral-700'
                    }
                  `}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      <CardContent>
        <form method="post" onSubmit={handleSubmit}>
          {/* Step 1: Organization Details */}
          {currentStep === 1 && (
            <div className="space-y-5 animate-fade-in">
              <CardHeader
                title="Create your organization"
                description="Tell us about your company"
              />
              
              <Input
                label="Company name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                error={getFieldError(errors, 'name')}
                placeholder="Acme Inc."
                leftIcon={<Building2 className="h-5 w-5" />}
                disabled={isLoading}
                required
              />

              <div className="relative">
                <Input
                  label="Organization URL"
                  name="slug"
                  value={formData.slug}
                  onChange={handleChange}
                  error={getFieldError(errors, 'slug')}
                  placeholder="acme"
                  leftIcon={<Globe className="h-5 w-5" />}
                  helperText={
                    slugStatus !== 'idle' && slugMessage
                      ? slugMessage
                      : `Your organization will be at: ${formData.slug || 'your-org'}.basic360.app`
                  }
                  disabled={isLoading}
                  required
                  className={
                    slugStatus === 'available'
                      ? 'border-green-500 focus:border-green-500 focus:ring-green-500/20'
                      : slugStatus === 'unavailable' || slugStatus === 'invalid'
                      ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20'
                      : ''
                  }
                />
                {/* Slug status indicator */}
                {formData.slug.length >= 3 && (
                  <div className="absolute right-3 top-9">
                    {slugStatus === 'checking' && (
                      <Loader2 className="h-5 w-5 text-neutral-400 animate-spin" />
                    )}
                    {slugStatus === 'available' && (
                      <Check className="h-5 w-5 text-green-500" />
                    )}
                    {(slugStatus === 'unavailable' || slugStatus === 'invalid') && (
                      <X className="h-5 w-5 text-red-500" />
                    )}
                  </div>
                )}
              </div>

              <Select
                label="Company currency"
                name="baseCurrency"
                value={formData.baseCurrency ?? 'USD'}
                onChange={(e) => setFormData((prev) => ({ ...prev, baseCurrency: e.target.value }))}
                disabled={isLoading}
                helperText="Product list prices and costs use this. Each store can still sell in its own currency. It can't be changed once you have products."
              >
                {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </div>
          )}

          {/* Step 2: Account Details */}
          {currentStep === 2 && (
            <div className="space-y-5 animate-fade-in">
              <CardHeader
                title="Your account"
                description="Create your admin account"
              />
              
              <Input
                label="Your name"
                name="ownerName"
                value={formData.ownerName}
                onChange={handleChange}
                error={getFieldError(errors, 'ownerName')}
                placeholder="John Doe"
                leftIcon={<User className="h-5 w-5" />}
                autoComplete="name"
                disabled={isLoading}
                required
              />

              <Input
                label="Email address"
                name="ownerEmail"
                type="email"
                value={formData.ownerEmail}
                onChange={handleChange}
                error={getFieldError(errors, 'ownerEmail')}
                placeholder="john@acme.com"
                leftIcon={<Mail className="h-5 w-5" />}
                autoComplete="email"
                disabled={isLoading}
                required
              />

              <Input
                label="Password"
                name="ownerPassword"
                type="password"
                value={formData.ownerPassword}
                onChange={handleChange}
                error={getFieldError(errors, 'ownerPassword')}
                placeholder="••••••••"
                leftIcon={<Lock className="h-5 w-5" />}
                helperText="At least 8 characters with uppercase, lowercase, number, and symbol"
                autoComplete="new-password"
                disabled={isLoading}
                required
              />
            </div>
          )}

          {/* Step 3: Review */}
          {currentStep === 3 && (
            <div className="space-y-5 animate-fade-in">
              <CardHeader
                title="Review & create"
                description="Confirm your organization details"
              />
              
              <div className="rounded-xl bg-neutral-50 dark:bg-neutral-800/50 p-5 space-y-4">
                <div>
                  <p className="text-sm text-neutral-500 dark:text-neutral-400">
                    Organization
                  </p>
                  <p className="font-medium text-neutral-900 dark:text-white">
                    {formData.name}
                  </p>
                  <p className="text-sm text-primary-600 dark:text-primary-400">
                    {formData.slug}.basic360.app
                  </p>
                </div>
                
                <div className="border-t border-neutral-200 dark:border-neutral-700 pt-4">
                  <p className="text-sm text-neutral-500 dark:text-neutral-400">
                    Admin account
                  </p>
                  <p className="font-medium text-neutral-900 dark:text-white">
                    {formData.ownerName}
                  </p>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400">
                    {formData.ownerEmail}
                  </p>
                </div>
              </div>

              <p className="text-xs text-neutral-500 dark:text-neutral-400 text-center">
                By creating an organization, you agree to our{' '}
                <Link href="/terms" className="text-primary-600 hover:underline">
                  Terms of Service
                </Link>{' '}
                and{' '}
                <Link href="/privacy" className="text-primary-600 hover:underline">
                  Privacy Policy
                </Link>
              </p>
            </div>
          )}

          {/* Navigation buttons */}
          <div className="flex items-center justify-between mt-8 pt-6 border-t border-neutral-200 dark:border-neutral-700">
            {currentStep > 1 ? (
              <Button
                type="button"
                variant="ghost"
                onClick={handlePrevStep}
                disabled={isLoading}
              >
                Back
              </Button>
            ) : (
              <div />
            )}

            {currentStep < steps.length ? (
              <Button
                type="button"
                onClick={handleNextStep}
                rightIcon={<ArrowRight className="h-4 w-4" />}
              >
                Continue
              </Button>
            ) : (
              <Button
                type="submit"
                isLoading={isLoading}
                rightIcon={<Check className="h-4 w-4" />}
              >
                Create organization
              </Button>
            )}
          </div>
        </form>
      </CardContent>

      <CardFooter className="justify-center">
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          Already have an account?{' '}
          <Link
            href="/login"
            className="font-medium text-primary-600 hover:text-primary-500 dark:text-primary-400"
          >
            Sign in
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
};

