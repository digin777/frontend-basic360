/**
 * Names for the product modules, for the "not part of your plan" screen. The API registry
 * (api/src/modules/registry.ts) is the source of truth; ui-policy.smoke checks this list against it.
 */
export const MODULE_INFO: Record<string, { label: string; description: string }> = {
  customers: { label: 'Customers', description: 'Customer list, loyalty points and blocking.' },
  suppliers: { label: 'Suppliers', description: 'Supplier directory.' },
  storePrices: { label: 'Store prices', description: 'Per-store selling prices.' },
  shifts: { label: 'Shifts & cash drawer', description: 'Clock in/out, cash drawer counts and reconciliation.' },
  audit: { label: 'Audit log', description: 'Company activity log.' },
  stockControl: { label: 'Stock control', description: 'Stock adjustments, stock counts and transfers between stores.' },
  pricing: { label: 'Price books & overrides', description: 'Customer-type price books and manager-approved price overrides.' },
  promotions: { label: 'Promotions', description: 'Percentage and amount-off discounts, buy X get Y, multi-buy deals and coupon codes.' },
  purchasing: { label: 'Purchasing', description: 'Purchase orders, approval and receiving deliveries into stock.' },
  reports: { label: 'Reports', description: 'Sales dashboard and sales, product and cashier reports.' },
};

export const moduleLabel = (key: string): string => MODULE_INFO[key]?.label ?? key;
