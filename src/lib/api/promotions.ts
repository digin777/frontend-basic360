import { apiClient } from './index';
import { buildQuery } from './pagination';
import type { ApiResponse } from '@/types';

export type PromotionKind = 'percentage' | 'fixed_amount' | 'buy_x_get_y' | 'bundle';
export type PromotionStatus = 'inactive' | 'scheduled' | 'active' | 'expired' | 'used_up';

/** What the API takes to create or change a promotion (money in minor units, e.g. cents). */
export interface PromotionInput {
  name: string;
  displayName?: string | null;
  description?: string | null;
  code?: string | null;
  kind: PromotionKind;
  percent?: number | null;
  amountInCents?: number | null;
  buyQuantity?: number | null;
  getQuantity?: number | null;
  getPercent?: number | null;
  bundleQuantity?: number | null;
  bundlePriceInCents?: number | null;
  minimumPurchaseInCents?: number | null;
  maximumDiscountInCents?: number | null;
  minimumQuantity?: number | null;
  usageLimit?: number | null;
  usageLimitPerCustomer?: number | null;
  applicableProducts?: string[];
  applicableCategories?: string[];
  excludedProducts?: string[];
  excludedCategories?: string[];
  applicableStores?: string[];
  applicableCustomers?: string[];
  exclusiveWith?: string[];
  requiresCustomer?: boolean;
  firstTimeCustomerOnly?: boolean;
  canCombine?: boolean;
  priority?: number;
  startDate: string;
  endDate: string;
  validDaysOfWeek?: number[] | null;
  validTimeStart?: string | null;
  validTimeEnd?: string | null;
  currency?: string;
  isActive?: boolean;
  termsAndConditions?: string | null;
  internalNotes?: string | null;
}

export interface Promotion extends Required<Pick<PromotionInput, 'name' | 'kind' | 'startDate' | 'endDate'>> {
  id: string;
  displayName: string | null;
  description: string | null;
  code: string | null;
  percent: number | null;
  amountInCents: number | null;
  buyQuantity: number | null;
  getQuantity: number | null;
  getPercent: number | null;
  bundleQuantity: number | null;
  bundlePriceInCents: number | null;
  minimumPurchaseInCents: number | null;
  maximumDiscountInCents: number | null;
  minimumQuantity: number | null;
  usageLimit: number | null;
  usageLimitPerCustomer: number | null;
  usageCount: number;
  totalDiscountInCents?: number;
  applicableProducts: string[];
  applicableCategories: string[];
  excludedProducts: string[];
  excludedCategories: string[];
  applicableStores: string[];
  applicableCustomers: string[];
  exclusiveWith: string[];
  requiresCustomer: boolean;
  firstTimeCustomerOnly: boolean;
  canCombine: boolean;
  priority: number;
  validDaysOfWeek: number[] | null;
  validTimeStart: string | null;
  validTimeEnd: string | null;
  currency: string;
  isActive: boolean;
  status: PromotionStatus;
  termsAndConditions: string | null;
  internalNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PromotionUsage {
  id: string;
  usedAt: string;
  discountInCents: number;
  cartValueInCents: number;
  couponCode: string | null;
  transactionId: string;
  transactionNumber: string | null;
  customerId: string | null;
  customerName: string | null;
}

export type CouponCheck = { valid: true; promotion: Promotion } | { valid: false; reason: string };

export const promotionApi = {
  list: (q: { status?: PromotionStatus; kind?: PromotionKind; q?: string; limit?: number; offset?: number } = {}): Promise<ApiResponse<{ promotions: Promotion[]; total: number }>> =>
    apiClient.get(`/api/v1/promotions${buildQuery({ ...q })}`),
  get: (id: string): Promise<ApiResponse<Promotion>> => apiClient.get(`/api/v1/promotions/${id}`),
  usages: (id: string, q: { from?: string; to?: string; limit?: number; offset?: number } = {}): Promise<ApiResponse<{ usages: PromotionUsage[]; total: number; totalDiscountInCents: number; totalCartValueInCents: number }>> =>
    apiClient.get(`/api/v1/promotions/${id}/usages${buildQuery({ ...q })}`),
  create: (b: PromotionInput): Promise<ApiResponse<Promotion>> => apiClient.post('/api/v1/promotions', b),
  update: (id: string, b: PromotionInput): Promise<ApiResponse<Promotion>> => apiClient.put(`/api/v1/promotions/${id}`, b),
  setActive: (id: string, active: boolean): Promise<ApiResponse<Promotion>> => apiClient.patch(`/api/v1/promotions/${id}/active`, { active }),
  remove: (id: string): Promise<ApiResponse<{ removed: true }>> => apiClient.delete(`/api/v1/promotions/${id}`),
  validate: (b: { code: string; storeId: string; customerId?: string; cartTotalInCents?: number }): Promise<ApiResponse<CouponCheck>> =>
    apiClient.post('/api/v1/promotions/validate', b),
};
