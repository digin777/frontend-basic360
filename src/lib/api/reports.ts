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

export const reportsApi = {
  dashboard: (storeId: string): Promise<ApiResponse<DashboardReport>> => apiClient.get(`${base(storeId)}/dashboard`),
  sales: (storeId: string, q: { from: string; to: string; groupBy?: GroupBy }): Promise<ApiResponse<SalesReport>> =>
    apiClient.get(`${base(storeId)}/sales${buildQuery({ from: q.from, to: q.to, groupBy: q.groupBy })}`),
  products: (storeId: string, q: { from: string; to: string; by?: string; order?: string; limit?: number }): Promise<ApiResponse<ProductReport>> =>
    apiClient.get(`${base(storeId)}/products${buildQuery({ from: q.from, to: q.to, by: q.by, order: q.order, limit: q.limit })}`),
  cashiers: (storeId: string, q: { from: string; to: string }): Promise<ApiResponse<CashierReport>> =>
    apiClient.get(`${base(storeId)}/cashiers${buildQuery({ from: q.from, to: q.to })}`),
};
