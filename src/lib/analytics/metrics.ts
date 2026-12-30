import { lineTax } from '../invoice';
import { costOf, documentsIn, inRange, isNarrowed, netValue, round, sum, unitKey, type Filters, type Records } from './model';

/*
 * Every headline figure and how it is worked out, in one place. The text is
 * what the ⓘ beside a figure shows, and `summarise` is that text as code.
 * A figure that can't be worked out is null, never zero.
 */

export type Kind = 'money' | 'count' | 'percent';

export interface Metric {
  label: string;
  formula: string;
  kind: Kind;
  /** Whether a rise is good news. */
  upIsGood: boolean;
}

export const METRICS = {
  revenue: { label: 'Revenue', formula: 'Sale invoice lines before GST (quantity × rate), for invoices dated in the period.', kind: 'money', upIsGood: true },
  grossProfit: {
    label: 'Gross profit',
    formula: 'Revenue minus cost of goods sold. Cost is the weighted average purchase rate (before GST) of that product and unit across all purchases. Sales of an item never purchased are left out.',
    kind: 'money',
    upIsGood: true,
  },
  netProfit: {
    label: 'Net profit',
    formula: 'Gross profit minus vouchers other than “Payment to factories” (already counted as cost of goods), minus the cost of samples given. Before income tax. Shown only for the whole company.',
    kind: 'money',
    upIsGood: true,
  },
  orders: { label: 'Orders', formula: 'Number of sale invoices dated in the period.', kind: 'count', upIsGood: true },
  activeCustomers: { label: 'Active customers', formula: 'Different customers with at least one sale invoice in the period.', kind: 'count', upIsGood: true },
  averageOrder: { label: 'Average order value', formula: 'Revenue ÷ orders.', kind: 'money', upIsGood: true },
  grossMargin: { label: 'Gross margin', formula: 'Gross profit ÷ revenue whose cost is known.', kind: 'percent', upIsGood: true },
  netMargin: { label: 'Net margin', formula: 'Net profit ÷ revenue.', kind: 'percent', upIsGood: true },
  collected: { label: 'Money received', formula: 'Receipts dated in the period.', kind: 'money', upIsGood: true },
  paidOut: { label: 'Money paid out', formula: 'Vouchers dated in the period.', kind: 'money', upIsGood: false },
  netCash: { label: 'Net cash flow', formula: 'Money received minus money paid out (receipts − vouchers).', kind: 'money', upIsGood: true },
  receivable: { label: 'To collect', formula: 'For each customer, all invoices (with GST) minus all their receipts, up to the end date.', kind: 'money', upIsGood: false },
  gstOnSales: { label: 'GST on sales', formula: 'GST charged on sale invoices in the period.', kind: 'money', upIsGood: true },
  gstOnPurchases: { label: 'GST on purchases', formula: 'Purchase totals minus their value before GST, for purchases in the period.', kind: 'money', upIsGood: true },
  stockValue: { label: 'Stock value at cost', formula: 'Quantity remaining × average purchase rate. Items showing less than zero count as nothing.', kind: 'money', upIsGood: true },
  averagePerCustomer: { label: 'Average sales per customer', formula: 'All revenue to date ÷ customers ever invoiced.', kind: 'money', upIsGood: true },
} as const satisfies Record<string, Metric>;

export type MetricId = keyof typeof METRICS;

export interface Summary {
  revenue: number;
  orders: number;
  activeCustomers: number;
  averageOrder: number | null;
  grossProfit: number | null;
  grossMargin: number | null;
  netProfit: number | null;
  netMargin: number | null;
  /** Share of revenue whose cost is known, 0–1. */
  coverage: number;
  costOfGoods: number;
  expenses: number;
  sampleCost: number;
  collected: number;
  paidOut: number;
  netCash: number;
  gstOnSales: number;
  gstOnPurchases: number;
}

export function summarise(records: Records, filters: Filters, costs: Map<string, number>): Summary {
  const invoices = documentsIn(records.invoices, filters);
  const lines = invoices.flatMap((i) => i.items);
  const revenue = sum(invoices, netValue);
  const { cost, covered } = costOf(lines, costs);
  const grossProfit = revenue > 0 && covered === 0 ? null : round(covered - cost);

  const vouchers = records.vouchers.filter((v) => inRange(v.date, filters));
  const expenses = sum(vouchers.filter((v) => v.type !== 'Payment to factories'), (v) => v.amount);
  const sampled = records.samples.filter((s) => inRange(s.date, filters)).flatMap((s) => s.items);
  const sampleCost = sum(sampled, (i) => (costs.get(unitKey(i)) ?? 0) * i.qty);
  const netProfit = grossProfit === null || isNarrowed(filters) ? null : round(grossProfit - expenses - sampleCost);

  const collected = sum(
    records.receipts.filter((r) => inRange(r.date, filters)),
    (r) => r.amount,
  );
  const paidOut = sum(vouchers, (v) => v.amount);
  const purchases = records.purchases.filter((p) => inRange(p.date, filters));

  return {
    revenue,
    orders: invoices.length,
    activeCustomers: new Set(invoices.map((i) => i.customerId)).size,
    averageOrder: invoices.length ? round(revenue / invoices.length) : null,
    grossProfit,
    grossMargin: grossProfit === null || !covered ? null : grossProfit / covered,
    netProfit,
    netMargin: netProfit === null || !revenue ? null : netProfit / revenue,
    coverage: revenue ? covered / revenue : 1,
    costOfGoods: cost,
    expenses,
    sampleCost,
    collected,
    paidOut,
    netCash: round(collected - paidOut),
    gstOnSales: sum(invoices, (i) => sum(i.items, (x) => lineTax(x, i.gstRate))),
    gstOnPurchases: sum(purchases, (p) => p.totalAmount - sum(p.items, (i) => i.total)),
  };
}

/** Change on the earlier figure, as a fraction; null when there is nothing fair to compare with. */
export function change(now: number | null, before: number | null) {
  if (now === null || before === null || before === 0) return null;
  return (now - before) / Math.abs(before);
}
