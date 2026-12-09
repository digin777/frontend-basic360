import { z } from 'zod';

// ============================================
// Base Schemas
// ============================================

export const emailSchema = z
  .string()
  .min(1, 'Email is required')
  .email('Must be a valid email address');

export const usernameSchema = z
  .string()
  .min(3, 'Username must be at least 3 characters')
  .max(50, 'Username must not exceed 50 characters')
  .regex(
    /^[a-zA-Z0-9_-]+$/,
    'Username can only contain letters, numbers, underscores, and hyphens'
  );

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character');

export const nameSchema = z
  .string()
  .min(1, 'Name is required')
  .max(100, 'Name must not exceed 100 characters')
  .regex(
    /^[a-zA-Z\s'-]+$/,
    'Name can only contain letters, spaces, hyphens, and apostrophes'
  );

export const phoneSchema = z
  .string()
  .regex(/^\+?[1-9]\d{1,14}$/, 'Must be a valid phone number')
  .optional()
  .or(z.literal(''));

// ============================================
// Auth Schemas
// ============================================

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
  twoFactorCode: z
    .string()
    .length(6, 'Code must be 6 digits')
    .regex(/^\d{6}$/, 'Code must contain only numbers')
    .optional()
    .or(z.literal('')),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const registerSchema = z.object({
  email: emailSchema,
  username: usernameSchema,
  password: passwordSchema,
  firstName: nameSchema,
  lastName: nameSchema,
  phoneNumber: phoneSchema,
});

export const updateProfileSchema = z
  .object({
    firstName: nameSchema.optional(),
    lastName: nameSchema.optional(),
    phoneNumber: phoneSchema,
    username: usernameSchema.optional(),
    email: emailSchema.optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined && value !== ''), {
    message: 'At least one field must be provided for update',
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, 'Password confirmation is required'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

// ============================================
// Tenant Schemas
// ============================================

export const tenantNameSchema = z
  .string()
  .min(2, 'Company name must be at least 2 characters')
  .max(255, 'Company name must not exceed 255 characters')
  .regex(
    /^[a-zA-Z0-9\s\-_&.]+$/,
    'Company name can only contain letters, numbers, spaces, hyphens, underscores, ampersands, and periods'
  );

export const tenantSlugSchema = z
  .string()
  .min(3, 'Slug must be at least 3 characters')
  .max(100, 'Slug must not exceed 100 characters')
  .regex(/^[a-z0-9-]+$/, 'Slug can only contain lowercase letters, numbers, and hyphens')
  .regex(/^[a-z]/, 'Slug must start with a letter');

export const createTenantSchema = z.object({
  name: tenantNameSchema,
  slug: tenantSlugSchema,
  ownerEmail: emailSchema,
  ownerName: z
    .string()
    .min(1, 'Your name is required')
    .max(255, 'Name must not exceed 255 characters'),
  ownerPassword: passwordSchema,
  baseCurrency: z.string().length(3).optional(),
  subdomain: z
    .string()
    .min(3, 'Subdomain must be at least 3 characters')
    .max(100, 'Subdomain must not exceed 100 characters')
    .regex(/^[a-z0-9-]+$/, 'Subdomain can only contain lowercase letters, numbers, and hyphens')
    .optional()
    .or(z.literal('')),
});

export const updateTenantSchema = z.object({
  name: tenantNameSchema.optional(),
  settings: z.record(z.unknown()).optional(),
  billingEmail: emailSchema.optional(),
  metadata: z.record(z.unknown()).optional(),
});

// ============================================
// Invitation Schemas
// ============================================

export const inviteUserSchema = z.object({
  email: emailSchema,
  roleArns: z.array(z.string()).optional(),
  message: z.string().max(500, 'Message must not exceed 500 characters').optional(),
});

export const acceptInvitationSchema = z.object({
  email: emailSchema,
  firstName: nameSchema,
  lastName: nameSchema,
  username: usernameSchema,
  password: passwordSchema,
});

// ============================================
// Role Schemas
// ============================================

export const arnSchema = z
  .string()
  .regex(
    /^arn:basic360:iam::[a-zA-Z0-9-]*:role\/[a-zA-Z0-9+=,.@\-_/]+$/,
    'Invalid ARN format'
  );

export const createRoleSchema = z.object({
  name: z
    .string()
    .min(2, 'Role name must be at least 2 characters')
    .max(100, 'Role name must not exceed 100 characters'),
  arn: arnSchema,
  description: z.string().max(500, 'Description must not exceed 500 characters').optional(),
  parentRoleId: z.string().uuid('Invalid parent role ID').optional(),
});

export const updateRoleSchema = z.object({
  name: z
    .string()
    .min(2, 'Role name must be at least 2 characters')
    .max(100, 'Role name must not exceed 100 characters')
    .optional(),
  description: z.string().max(500, 'Description must not exceed 500 characters').optional(),
  isActive: z.boolean().optional(),
});

// ============================================
// Type Exports
// ============================================

export type LoginFormData = z.infer<typeof loginSchema>;
export type RegisterFormData = z.infer<typeof registerSchema>;
export type UpdateProfileFormData = z.infer<typeof updateProfileSchema>;
export type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;
export type ChangePasswordFormData = z.infer<typeof changePasswordSchema>;
export type CreateTenantFormData = z.infer<typeof createTenantSchema>;
export type UpdateTenantFormData = z.infer<typeof updateTenantSchema>;
export type InviteUserFormData = z.infer<typeof inviteUserSchema>;
export type AcceptInvitationFormData = z.infer<typeof acceptInvitationSchema>;
export type CreateRoleFormData = z.infer<typeof createRoleSchema>;
export type UpdateRoleFormData = z.infer<typeof updateRoleSchema>;

// ============================================
// Validation Helpers
// ============================================

export interface ValidationResult<T> {
  success: boolean;
  data?: T;
  errors?: Record<string, string[]>;
}

/**
 * Validate data against a schema
 */
export const validate = <T>(
  schema: z.ZodSchema<T>,
  data: unknown
): ValidationResult<T> => {
  const result = schema.safeParse(data);

  if (result.success) {
    return { success: true, data: result.data };
  }

  const errors: Record<string, string[]> = {};
  result.error.errors.forEach((error) => {
    const path = error.path.join('.');
    if (!errors[path]) {
      errors[path] = [];
    }
    errors[path].push(error.message);
  });

  return { success: false, errors };
};

/**
 * Get first error message for a field
 */
export const getFieldError = (
  errors: Record<string, string[]> | undefined,
  field: string
): string | undefined => {
  return errors?.[field]?.[0];
};

