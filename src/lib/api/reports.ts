import { apiClient } from './index';
import { buildQuery } from './pagination';
import type { ApiResponse } from '@/types';

/** Money is always whole minor units ("cents") in the store's own currency. */
export interface Totals {
  sales: number;
  grossInCents: number;
  taxInCents: number;
  discountInCents: number;
  refunds: number;
  refundsInCents: number;
  /** Sales minus refunds, tax taken out. */
  netInCents: number;
  averageSaleInCents: number;
  unitsSold: number;
  unitsPerSale: number;
}

/** Only sent to people who hold reports.profit. */
export interface ProfitFigures {
  profitInCents: number;
  marginPercent: number | null;
  coveredRevenueInCents: number;
  uncoveredRevenueInCents: number;
  coveragePercent: number | null;
}

/** Percentage change on the earlier period, one decimal. null = there was nothing to compare with. */
export interface Change { salesInCents: number | null; netInCents: number | null; transactions: number | null; averageSale: number | null }
export interface HourRow { hour: number; count: number; grossInCents: number }
export interface PaymentRow { method: string; sales: number; grossInCents: number; refunds: number; refundsInCents: number; netInCents: number }
export interface Excluded { otherCurrencySales: number }
interface Base { store: { id: string; name: string }; currency: string; timezone: string; generatedAt: string }

export interface ProductRow {
  productId: string | null;
  name: string;
  sku: string | null;
  category: string;
  quantity: number;
  revenueInCents: number;
  sales: number;
  /** Profit fields only exist for people with reports.profit. */
  profitInCents?: number;
  marginPercent?: number | null;
  /** false = no cost price was entered, so no profit is claimed for it. */
  costKnown?: boolean;
}

export interface DashboardReport extends Base {
  date: string;
  /** "HH:mm" store time the comparisons are cut at. */
  asOf: string;
  totals: Totals;
  profit?: ProfitFigures;
  comparisons: Array<{ label: 'yesterday' | 'lastWeek' | 'lastMonth'; date: string; totals: Totals; change: Change }>;
  hours: { today: HourRow[]; yesterday: HourRow[] };
  payments: PaymentRow[];
  topProducts: ProductRow[];
  excluded: Excluded;
}

export type GroupBy = 'day' | 'week' | 'month';
export interface SeriesPoint {
  key: string; from: string; to: string;
  /** The period is not over yet (it ends after the range or today). */
  partial: boolean;
  sales: number; grossInCents: number; taxInCents: number; refunds: number; refundsInCents: number; netInCents: number;
}
export interface SalesReport extends Base {
  from: string; to: string; days: number; groupBy: GroupBy;
  /** Days in the window the store was closed (a holiday), so a day without sales is not read as a slow one. */
  closedDays?: Array<{ date: string; name: string | null }>;
  totals: Totals;
  previous: { from: string; to: string; totals: Totals };
  change: Change;
  profit?: ProfitFigures;
  previousProfit?: ProfitFigures;
  series: SeriesPoint[];
  hours: HourRow[];
  payments: PaymentRow[];
  excluded: Excluded;
}

export interface ProductReport extends Base {
  from: string; to: string; days: number;
  by: 'revenue' | 'quantity' | 'profit'; order: 'top' | 'bottom'; limit: number;
  products: ProductRow[];
  categories: Array<{ category: string; quantity: number; revenueInCents: number; sharePercent: number | null }>;
  profit?: ProfitFigures;
  excluded: Excluded;
}

export interface CashierRow {
  userId: string; name: string;
  sales: number; grossInCents: number; taxInCents: number; discountInCents: number; averageSaleInCents: number; itemsPerSale: number;
  refunds: number; refundsInCents: number; voids: number; voidRatePercent: number | null; discountRatePercent: number | null;
  hoursWorked: number; salesPerHourInCents: number | null;
  drawersClosed: number; drawersOff: number; cashVarianceInCents: number; cashVarianceAbsInCents: number;
}
export interface CashierReport extends Base { from: string; to: string; days: number; cashiers: CashierRow[]; excluded: Excluded }

const base = (storeId: string) => `/api/v1/stores/${storeId}/reports`;

// ---- inventory, customers, financial ----------------------------------------------------------------------------------------

/** Money fields (…InCents) in the inventory report only exist for people with reports.profit. */
export interface StockRow { productId: string; name: string; sku: string | null; quantity: number; threshold: number }
export interface InventoryReport extends Base {
  asOf: string;
  settings: { deadDays: number; expiringDays: number; movementsFrom: string; movementsTo: string };
  summary: { productsInStock: number; units: number; lots: number; outOfStock: number; lowStock: number; valueInCents?: number; unitsWithoutCost?: number };
  outOfStock: StockRow[];
  lowStock: StockRow[];
  aging: Array<{ label: string; units: number; lots: number; valueInCents?: number }>;
  deadStock: {
    products: number; units: number; valueInCents?: number;
    items: Array<{ productId: string; name: string; sku: string | null; quantity: number; lastSold: string | null; daysSinceSale: number | null; valueInCents?: number }>;
  };
  expiring: {
    expiredLots: number; expiredUnits: number; soonLots: number; soonUnits: number; expiredValueInCents?: number; soonValueInCents?: number;
    items: Array<{ levelId: string; name: string; sku: string | null; lot: string | null; quantity: number; expires: string; daysLeft: number; valueInCents?: number }>;
  };
  movements: Array<{ type: string; direction: 'increase' | 'decrease' | null; count: number; units: number; valueInCents?: number }>;
  costsNote?: string | null;
}

export interface CustomerReport extends Base {
  from: string; to: string; days: number;
  sales: { withCustomer: number; walkIn: number; withCustomerInCents: number; walkInInCents: number; identifiedSharePercent: number | null };
  buyers: { total: number; new: number; returning: number; repeat: number; repeatRatePercent: number | null; returningSharePercent: number | null };
  top: Array<{ customerId: string; name: string; tier: string | null; sales: number; grossInCents: number; refundedInCents: number; netInCents: number; averageSaleInCents: number; lastPurchase: string | null }>;
  loyaltyTiers: Array<{ tier: string; buyers: number; grossInCents: number }>;
  signups: { total: number; bySource: Array<{ source: string; customers: number }> };
  lifetime: { customers: number; totalInCents: number; meanInCents: number; medianInCents: number; top10PercentShare: number | null; bands: Array<{ label: string; upToInCents: number | null; customers: number }> };
  excluded: Excluded;
}

export interface FinancialReport extends Base {
  from: string; to: string; days: number; groupBy: GroupBy;
  revenue: {
    grossInCents: number; taxInCents: number; discountInCents: number; netInCents: number; refundsInCents: number; refundTaxInCents: number;
    netAfterRefundsInCents: number; sales: number; previousNetAfterRefundsInCents: number; changePercent: number | null;
  };
  /** Only for people with reports.profit. */
  costOfGoods?: { cogsInCents: number; coveredRevenueInCents: number; grossProfitInCents: number; marginPercent: number | null; uncoveredRevenueInCents: number; coveragePercent: number | null; note: string };
  tax: { collectedInCents: number; refundedInCents: number; netInCents: number; byRate: Array<{ rateId: string | null; name: string; ratePercent: number; jurisdiction: string | null; taxInCents: number; taxableInCents: number; sales: number }> };
  refunds: { count: number; totalInCents: number; taxInCents: number; restocked: number; ratePercent: number | null; byReason: Array<{ reason: string; count: number; totalInCents: number }> };
  payments: PaymentRow[];
  series: SeriesPoint[];
  invoices: { available: boolean; note: string };
  excluded: Excluded;
}


export const reportsApi = {
  dashboard: (storeId: string): Promise<ApiResponse<DashboardReport>> => apiClient.get(`${base(storeId)}/dashboard`),
  sales: (storeId: string, q: { from: string; to: string; groupBy?: GroupBy }): Promise<ApiResponse<SalesReport>> =>
    apiClient.get(`${base(storeId)}/sales${buildQuery({ from: q.from, to: q.to, groupBy: q.groupBy })}`),
  products: (storeId: string, q: { from: string; to: string; by?: string; order?: string; limit?: number }): Promise<ApiResponse<ProductReport>> =>
    apiClient.get(`${base(storeId)}/products${buildQuery({ from: q.from, to: q.to, by: q.by, order: q.order, limit: q.limit })}`),
  cashiers: (storeId: string, q: { from: string; to: string }): Promise<ApiResponse<CashierReport>> =>
    apiClient.get(`${base(storeId)}/cashiers${buildQuery({ from: q.from, to: q.to })}`),
  inventory: (storeId: string, q: { deadDays?: number; expiringDays?: number; from?: string; to?: string } = {}): Promise<ApiResponse<InventoryReport>> =>
    apiClient.get(`${base(storeId)}/inventory${buildQuery({ deadDays: q.deadDays, expiringDays: q.expiringDays, from: q.from, to: q.to })}`),
  customers: (storeId: string, q: { from: string; to: string; limit?: number }): Promise<ApiResponse<CustomerReport>> =>
    apiClient.get(`${base(storeId)}/customers${buildQuery({ from: q.from, to: q.to, limit: q.limit })}`),
  financial: (storeId: string, q: { from: string; to: string; groupBy?: GroupBy }): Promise<ApiResponse<FinancialReport>> =>
    apiClient.get(`${base(storeId)}/financial${buildQuery({ from: q.from, to: q.to, groupBy: q.groupBy })}`),
};
