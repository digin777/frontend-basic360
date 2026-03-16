// ============================================
// User & Authentication Types
// ============================================

export interface User {
  id: string;
  email: string;
  username: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  isActive: boolean;
  isEmailVerified: boolean;
  isTwoFactorEnabled: boolean;
  tenantId?: string;
  isTenantOwner?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken?: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
  twoFactorCode?: string;
}

export interface RegisterData {
  email: string;
  username: string;
  password: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
}

export interface UpdateProfileData {
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  username?: string;
  email?: string;
}

export interface ChangePasswordData {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

// ============================================
// Tenant Types
// ============================================

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  domain?: string;
  subdomain?: string;
  planId: string;
  subscriptionStatus: 'trial' | 'active' | 'past_due' | 'cancelled' | 'suspended';
  subscriptionStartDate: string;
  subscriptionEndDate?: string;
  trialEndsAt?: string;
  ownerEmail: string;
  ownerName: string;
  billingEmail?: string;
  settings: Record<string, unknown>;
  features: string[];
  isActive: boolean;
  isSuspended: boolean;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTenantData {
  name: string;
  slug: string;
  ownerEmail: string;
  ownerName: string;
  ownerPassword: string;
  planId?: string;
  subdomain?: string;
  domain?: string;
  settings?: Record<string, unknown>;
}

export interface UpdateTenantData {
  name?: string;
  settings?: Record<string, unknown>;
  billingEmail?: string;
  metadata?: Record<string, unknown>;
}

export interface TenantUsage {
  usedStorage: number;
  totalStorage: number;
  usedApiCalls: number;
  totalApiCalls: number;
  usedUsers: number;
  totalUsers: number;
}

// ============================================
// Invitation Types
// ============================================

export interface Invitation {
  id: string;
  tenantId: string;
  email: string;
  roleArns: string[];
  token: string;
  expiresAt: string;
  acceptedAt?: string;
  rejectedAt?: string;
  invitedBy: string;
  tenant?: {
    name: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface InviteUserData {
  email: string;
  roleArns?: string[];
  message?: string;
}

export interface AcceptInvitationData {
  email: string;
  firstName: string;
  lastName: string;
  username: string;
  password: string;
}

// ============================================
// Role & Permission Types
// ============================================

export interface Role {
  id: string;
  tenantId?: string;
  name: string;
  arn: string;
  description?: string;
  isActive: boolean;
  isSystem: boolean;
  isGlobal: boolean;
  isPlatformRole: boolean;
  parentRoleId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Permission {
  id: string;
  tenantId?: string;
  name: string;
  resource: string;
  action: string;
  effect: 'allow' | 'deny';
  conditions?: Record<string, unknown>;
  attributes?: string[];
  description?: string;
  isActive: boolean;
  isSystem: boolean;
  isGlobal: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateRoleData {
  name: string;
  arn: string;
  description?: string;
  parentRoleId?: string;
  tenantId?: string;
  isGlobal?: boolean;
}

export interface UpdateRoleData {
  name?: string;
  description?: string;
  isActive?: boolean;
  parentRoleId?: string;
}

export interface AssignRoleData {
  userId: string;
  roleArn: string;
  expiresAt?: string;
}

// ============================================
// Store Types
// ============================================

export interface Store {
  id: string;
  tenantId: string;
  storeCode: string | null;
  externalId: string | null;
  name: string;
  displayName: string | null;
  description: string | null;
  storeType: string | null;
  email: string | null;
  phone: string | null;
  fax: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  country: string | null;
  latitude: string | null;
  longitude: string | null;
  currency: string | null;
  timezone: string | null;
  locale: string | null;
  operatingHours: Record<string, unknown> | null;
  managerId: string | null;
  managerName: string | null;
  managerEmail: string | null;
  managerPhone: string | null;
  acceptsCash: boolean;
  acceptsCards: boolean;
  acceptsOnlinePayments: boolean;
  hasPickup: boolean;
  hasDelivery: boolean;
  hasCurbside: boolean;
  trackInventory: boolean;
  allowNegativeInventory: boolean;
  isWarehouse: boolean;
  defaultTaxRateId: string | null;
  taxNumber: string | null;
  fiscalRegistrationNumber: string | null;
  receiptPrefix: string | null;
  receiptSequence: number | null;
  logoUrl: string | null;
  imageUrl: string | null;
  website: string | null;
  notes: string | null;
  isActive: boolean;
  isDefault: boolean;
  openingDate: string | null;
  closingDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StoreListItem {
  id: string;
  storeCode: string | null;
  name: string;
  displayName: string | null;
  storeType: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  phone: string | null;
  email: string | null;
  isActive: boolean;
  isDefault: boolean;
  managerName: string | null;
  createdAt: string;
}

export interface CreateStoreData {
  name: string;
  storeCode?: string;
  externalId?: string;
  displayName?: string;
  description?: string;
  storeType?: string;
  email?: string;
  phone?: string;
  fax?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  latitude?: string;
  longitude?: string;
  currency?: string;
  timezone?: string;
  locale?: string;
  managerName?: string;
  managerEmail?: string;
  managerPhone?: string;
  acceptsCash?: boolean;
  acceptsCards?: boolean;
  acceptsOnlinePayments?: boolean;
  hasPickup?: boolean;
  hasDelivery?: boolean;
  hasCurbside?: boolean;
  trackInventory?: boolean;
  allowNegativeInventory?: boolean;
  isWarehouse?: boolean;
  taxNumber?: string;
  fiscalRegistrationNumber?: string;
  receiptPrefix?: string;
  logoUrl?: string;
  website?: string;
  notes?: string;
  internalNotes?: string;
  isDefault?: boolean;
  openingDate?: string;
}

export interface UpdateStoreData extends Partial<CreateStoreData> {}

// ============================================
// Tax Rate Types
// ============================================

export interface TaxRate {
  id: string;
  tenantId: string;
  name: string;
  code: string | null;
  description: string | null;
  rate: string;
  ratePercent: string;
  country: string;
  state: string | null;
  county: string | null;
  city: string | null;
  postalCode: string | null;
  taxType: string;
  taxCategory: string | null;
  isCompound: boolean;
  compoundOrder: number | null;
  isIncludedInPrice: boolean;
  appliesToShipping: boolean;
  priority: number;
  isActive: boolean;
  isDefault: boolean;
  effectiveFrom: string | null;
  effectiveUntil: string | null;
  externalTaxId: string | null;
  externalProvider: string | null;
  reportingCode: string | null;
  taxAuthority: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaxRateListItem {
  id: string;
  name: string;
  code: string | null;
  rate: string;
  ratePercent: string;
  country: string;
  state: string | null;
  taxType: string;
  taxCategory: string | null;
  isCompound: boolean;
  isIncludedInPrice: boolean;
  isActive: boolean;
  isDefault: boolean;
  priority: number;
  createdAt: string;
}

export interface CreateTaxRateData {
  name: string;
  code?: string;
  description?: string;
  rate: string;
  ratePercent: string;
  country: string;
  state?: string;
  county?: string;
  city?: string;
  postalCode?: string;
  taxType?: string;
  taxCategory?: string;
  isCompound?: boolean;
  isIncludedInPrice?: boolean;
  appliesToShipping?: boolean;
  priority?: number;
  isDefault?: boolean;
}

export interface UpdateTaxRateData extends Partial<CreateTaxRateData> {}

// ============================================
// API Response Types
// ============================================

export interface ApiResponse<T = unknown> {
  status: 'success' | 'fail' | 'error';
  message?: string;
  data?: T;
  error?: string;
}

export interface PaginatedResponse<T> {
  status: 'success';
  data: {
    items: T[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ApiError {
  status: 'fail' | 'error';
  message: string;
  errors?: Record<string, string[]>;
  stack?: string;
}

// ============================================
// Form & Validation Types
// ============================================

export interface FormState {
  isSubmitting: boolean;
  isSuccess: boolean;
  error: string | null;
  fieldErrors: Record<string, string[]>;
}

export interface ValidationError {
  field: string;
  message: string;
}

// ============================================
// UI Component Types
// ============================================

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';
export type InputVariant = 'default' | 'filled' | 'outline';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
  duration?: number;
}

// ============================================
// Navigation & Route Types
// ============================================

export interface NavItem {
  label: string;
  href: string;
  icon?: React.ComponentType<{ className?: string }>;
  badge?: string | number;
  children?: NavItem[];
  requiredRoles?: string[];
}

export interface Breadcrumb {
  label: string;
  href?: string;
}

