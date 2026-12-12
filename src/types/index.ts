// ============================================
// User & Authentication Types
// ============================================

export interface User {
  id: string;
  email: string;
  username: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  isEmailVerified: boolean;
  isTwoFactorEnabled: boolean;
  tenantId?: string;
  isTenantOwner?: boolean;
  /** Profile picture (an uploaded image address). */
  avatarUrl?: string | null;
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
}

export interface UpdateProfileData {
  firstName?: string;
  lastName?: string;
  username?: string;
  email?: string;
  /** An uploaded picture's address; null removes it. */
  avatarUrl?: string | null;
  /** IANA time zone name, e.g. "Asia/Kolkata". */
  timezone?: string;
}

/** What GET /auth/profile returns: the signed-in person's own account details. */
export interface UserProfileDetails {
  id: string;
  email: string;
  username: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  isTenantOwner: boolean;
  isEmailVerified: boolean;
  isTwoFactorEnabled: boolean;
  timezone: string | null;
  avatarUrl: string | null;
  roles: Array<{ id: string; name: string; arn: string; isSystem: boolean; isGlobal: boolean }>;
  createdAt: string;
  lastLoginAt: string | null;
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
  /** Free-form store settings (e.g. `receipt`: the bill format). */
  settings?: Record<string, unknown> | null;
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
  logoUrl: string | null;
  imageUrl: string | null;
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
  settings?: Record<string, unknown>;
  operatingHours?: Record<string, { open: string; close: string; closed?: boolean }>;
}

/** Optional text fields can be sent as null on update to clear them. */
export type UpdateStoreData = {
  [K in keyof CreateStoreData]?: NonNullable<CreateStoreData[K]> extends string
    ? K extends 'name' | 'storeCode' | 'storeType' | 'openingDate'
      ? CreateStoreData[K]
      : CreateStoreData[K] | null
    : CreateStoreData[K];
};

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
// Inventory Types
// ============================================

export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';

export interface InventoryItem {
  id: string;
  storeId: string;
  productId: string;
  productName: string;
  productSku: string | null;
  productBarcode: string | null;
  productBrand: string | null;
  productImageUrl: string | null;
  /** Price charged at this store, in the store's currency. */
  productSellingPrice: string;
  productCurrency: string | null;
  priceSource?: 'store' | 'base' | 'none';
  sellable?: boolean;
  basePrice?: string;
  baseCurrency?: string | null;
  productIsActive: boolean;
  productCategoryId?: string | null;
  productCategoryName?: string | null;
  quantity: number;
  batchCount?: number;
  nearestExpiration?: string | null;
  reOrderLevel: number | null;
  expirationDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryLevel {
  id: string;
  storeId: string;
  productId: string;
  productName: string;
  productSku: string | null;
  batchNumber: string | null;
  lotNumber: string | null;
  expirationDate: string | null;
  manufacturingDate: string | null;
  quantityOnHand: number;
  quantityAvailable: number;
  quantityReserved: number;
  unitCost: string | null;
  status: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateInventoryLevelData {
  productId: string;
  quantity: number;
  batchNumber?: string;
  lotNumber?: string;
  expirationDate?: string;
  manufacturingDate?: string;
  unitCost?: number;
  notes?: string;
}

export interface UpdateInventoryLevelData {
  quantity?: number;
  batchNumber?: string;
  lotNumber?: string;
  expirationDate?: string | null;
  manufacturingDate?: string | null;
  unitCost?: number | null;
  notes?: string | null;
  status?: 'available' | 'reserved' | 'quarantine' | 'hold' | 'damaged';
}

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
  /** Machine-readable reason, e.g. MODULE_NOT_ENABLED. */
  errorCode?: string;
  details?: Record<string, unknown>;
  /** The body of a refused request, when the server sent one (for example the clashing shifts). */
  data?: unknown;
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
  /** Hide the item unless the user holds this permission (UI only; the API enforces it). */
  permission?: string;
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

// ============================================
// Product Types
// ============================================

export interface Product {
  id: string;
  tenantId: string;
  name: string;
  description: string | null;
  shortDescription: string | null;
  sku: string | null;
  barcode: string | null;
  upc: string | null;
  ean: string | null;
  brand: string | null;
  categoryId: string | null;
  supplierId: string | null;
  productType: string | null;
  currency: string | null;
  sellingPrice: string;
  costPrice: string;
  compareAtPrice: string | null;
  wholesalePrice: string | null;
  marginPercent: string | null;
  markupPercent: string | null;
  taxable: boolean;
  /** The product's own tax rate id; null = inherits (its category's rate, else the store's). */
  taxRateId: string | null;
  unitOfMeasure: string;
  weight: string | null;
  weightUnit: string | null;
  stock: number;
  reservedStock: number | null;
  availableStock: number | null;
  lowStockThreshold: number | null;
  highStockThreshold: number | null;
  reorderPoint: number | null;
  reorderQuantity: number | null;
  trackInventory: boolean;
  allowBackorder: boolean;
  imageUrl: string | null;
  imageUrls: unknown;
  thumbnailUrl: string | null;
  isActive: boolean;
  isFeatured: boolean;
  isOnSale: boolean;
  visibleOnStorefront: boolean;
  visibleOnPos: boolean;
  tags: unknown;
  createdAt: string;
  updatedAt: string;
}

export interface ProductListItem {
  id: string;
  name: string;
  sku: string | null;
  barcode: string | null;
  brand: string | null;
  productType: string | null;
  currency: string | null;
  sellingPrice: string;
  costPrice: string;
  stock: number;
  isActive: boolean;
  isFeatured: boolean;
  imageUrl: string | null;
  categoryId: string | null;
  createdAt: string;
}

export interface CreateProductData {
  name: string;
  description?: string;
  shortDescription?: string;
  sku?: string;
  barcode?: string;
  upc?: string;
  ean?: string;
  brand?: string;
  categoryId?: string | null;
  supplierId?: string | null;
  productType?: 'physical' | 'digital' | 'service';
  sellingPrice: number;
  costPrice: number;
  compareAtPrice?: number;
  wholesalePrice?: number;
  taxable?: boolean;
  /** null clears the product's own rate so it inherits again. */
  taxRateId?: string | null;
  unitOfMeasure?: string;
  weight?: number;
  weightUnit?: 'kg' | 'lb' | 'oz' | 'g';
  stock?: number;
  lowStockThreshold?: number;
  reorderPoint?: number;
  reorderQuantity?: number;
  trackInventory?: boolean;
  allowBackorder?: boolean;
  imageUrl?: string;
  isActive?: boolean;
  isFeatured?: boolean;
  tags?: string[];
}

/** `imageUrl: null` removes the product image. */
export type UpdateProductData = Partial<Omit<CreateProductData, 'imageUrl'>> & { imageUrl?: string | null };


// ---------------------------------------------------------------------------
// Suppliers
// ---------------------------------------------------------------------------

export interface SupplierListItem {
  id: string;
  supplierCode: string | null;
  name: string;
  contactPerson: string | null;
  email: string | null;
  phone: string | null;
  country: string | null;
  paymentTerms: string | null;
  leadTimeDays: number | null;
  isActive: boolean;
  isPreferred: boolean;
  createdAt: string;
}

export interface Supplier extends Omit<SupplierListItem, 'createdAt'> {
  tenantId: string;
  legalName: string | null;
  description: string | null;
  contactTitle: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  website: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  taxNumber: string | null;
  currency: string | null;
  paymentTermsDays: number | null;
  creditLimit: string | null;
  minOrderAmount: string | null;
  notes: string | null;
  tags: unknown;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSupplierData {
  name: string;
  supplierCode?: string;
  legalName?: string;
  description?: string;
  contactPerson?: string;
  contactTitle?: string;
  contactEmail?: string;
  contactPhone?: string;
  email?: string;
  phone?: string;
  website?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  taxNumber?: string;
  currency?: string;
  paymentTerms?: string;
  paymentTermsDays?: number;
  creditLimit?: number;
  leadTimeDays?: number;
  minOrderAmount?: number;
  notes?: string;
  isActive?: boolean;
  isPreferred?: boolean;
}

export type UpdateSupplierData = Partial<CreateSupplierData>;

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export interface CategoryListItem {
  id: string;
  code: string | null;
  name: string;
  parentCategoryId: string | null;
  level: number;
  path: string | null;
  sortOrder: number;
  color: string | null;
  iconName: string | null;
  visibleOnPos: boolean;
  productCount: number;
  isActive: boolean;
}

export interface CategoryTreeNode extends CategoryListItem {
  children: CategoryTreeNode[];
}

export interface Category extends CategoryListItem {
  tenantId: string;
  displayName: string | null;
  description: string | null;
  imageUrl: string | null;
  slug: string | null;
  defaultTaxRateId: string | null;
  visibleOnStorefront: boolean;
  isFeatured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCategoryData {
  name: string;
  code?: string;
  displayName?: string;
  description?: string;
  parentCategoryId?: string | null;
  sortOrder?: number;
  color?: string;
  defaultTaxRateId?: string | null;
  visibleOnPos?: boolean;
  isActive?: boolean;
  isFeatured?: boolean;
}

export type UpdateCategoryData = Partial<CreateCategoryData>;

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------

export type CustomerType = 'retail' | 'wholesale' | 'b2b' | 'vip';

export interface CustomerListItem {
  id: string;
  customerNumber: string | null;
  fullName: string | null;
  company: string | null;
  email: string | null;
  phone: string | null;
  customerType: string | null;
  loyaltyPoints: number;
  loyaltyTier: string | null;
  taxExempt: boolean;
  currency?: string | null;
  totalSpend: string | null;
  lastPurchaseDate: string | null;
  isActive: boolean;
  isBlocked: boolean;
}

export interface Customer extends CustomerListItem {
  tenantId: string;
  storeId: string | null;
  firstName: string | null;
  lastName: string | null;
  alternatePhone: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  country: string | null;
  taxNumber: string | null;
  taxExemptReason: string | null;
  customerGroup: string | null;
  creditLimit: string | null;
  creditBalance: string | null;
  storeCredit: string | null;
  totalOrders: number | null;
  averageOrderValue: string | null;
  loyaltyCardNumber: string | null;
  firstPurchaseDate: string | null;
  birthDate: string | null;
  acceptsMarketing: boolean;
  acceptsSms: boolean;
  notes: string | null;
  blockedReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCustomerData {
  storeId?: string;
  firstName?: string;
  lastName?: string;
  company?: string;
  email?: string;
  phone?: string;
  addressLine1?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  taxNumber?: string;
  taxExempt?: boolean;
  taxExemptReason?: string;
  customerType?: CustomerType;
  loyaltyCardNumber?: string;
  creditLimit?: number;
  acceptsMarketing?: boolean;
  notes?: string;
  isActive?: boolean;
}

export type UpdateCustomerData = Partial<CreateCustomerData>;

// ---------------------------------------------------------------------------
// Audit (dashboard activity feed)
// ---------------------------------------------------------------------------

export interface AuditLogItem {
  id: string;
  action: string;
  category: string;
  resourceType: string;
  resourceId: string | null;
  actorEmail: string | null;
  description: string;
  outcome: string;
  severity: string;
  createdAt: string;
}
