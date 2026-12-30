import type { Invoice } from '../../data/types';
import type { Column, Report } from '../reports';
import { METRICS, summarise, type MetricId, type Summary } from './metrics';
import { netValue, round, sum, type Filters, type Records } from './model';
import { autoGrain, buckets, previousRange, type Grain } from './period';
import { cohorts, customersView, expensesByType, newAndReturning, salesView, stockView, suppliersView } from './views';

/*
 * Each tab's figures as tables. A chart's "Table" view, the CSV and the PDF
 * are all these, so they can't disagree.
 */

const report = (columns: Column[], rows: Report['rows'], note?: string): Report => ({ columns, rows, summary: [], note });
const text = (header: string, width = 24): Column => ({ header, width });
const money = (header: string, total = false): Column => ({ header, type: 'money', width: 16, total });
const number = (header: string, total = false): Column => ({ header, type: 'number', width: 12, total });

export interface TrendPoint {
  label: string;
  title: string;
  now: Summary;
  before: Summary | null;
}

/** The headline figures bucket by bucket, beside the same buckets one period earlier. */
export function trend(records: Records, filters: Filters, costs: Map<string, number>, grain: Grain = autoGrain(filters)): TrendPoint[] {
  const earlier = buckets(previousRange(filters), grain);
  return buckets(filters, grain).map((b, i) => ({
    label: b.label,
    title: b.title,
    now: summarise(records, { ...filters, from: b.from, to: b.to }, costs),
    before: earlier[i] ? summarise(records, { ...filters, from: earlier[i].from, to: earlier[i].to }, costs) : null,
  }));
}

export interface Views {
  sales: ReturnType<typeof salesView>;
  customers: ReturnType<typeof customersView>;
  suppliers: ReturnType<typeof suppliersView>;
  stock: ReturnType<typeof stockView>;
}

export function buildViews(records: Records, filters: Filters, costs: Map<string, number>): Views {
  return {
    sales: salesView(records, filters, costs),
    customers: customersView(records, filters),
    suppliers: suppliersView(records, filters),
    stock: stockView(records, filters, costs),
  };
}

export const headlineTable = (now: Summary, before: Summary): Report => {
  const ids: (MetricId & keyof Summary)[] = ['revenue', 'grossProfit', 'netProfit', 'orders', 'activeCustomers', 'averageOrder', 'collected', 'paidOut', 'netCash'];
  const value = (id: MetricId, v: number | null) =>
    v === null ? 'Not available' : METRICS[id].kind === 'money' ? `₹${v.toLocaleString('en-IN')}` : v.toLocaleString('en-IN');
  return report(
    [text('Figure'), { header: 'This period', width: 18 }, { header: 'Period before', width: 18 }],
    ids.map((id) => [METRICS[id].label, value(id, now[id] as number | null), value(id, before[id] as number | null)]),
  );
};

export const trendTable = (points: TrendPoint[]) =>
  report(
    [text('Period'), money('Revenue', true), money('Period before'), number('Orders', true)],
    points.map((p) => [p.title, p.now.revenue, p.before?.revenue ?? '', p.now.orders]),
  );

export const productTable = (v: Views) =>
  report(
    [text('Product', 30), text('Quantity sold', 20), money('Revenue', true), { header: 'Margin', width: 10 }],
    v.sales.products.map((p) => [p.label, p.note, p.value, p.margin === null ? 'Cost unknown' : `${Math.round(p.margin * 100)}%`]),
  );
export const buyerTable = (v: Views) => report([text('Customer', 30), text('Invoices'), money('Revenue', true)], v.sales.customers.map((c) => [c.label, c.note, c.value]));
export const stateTable = (v: Views) => report([text('State'), money('Revenue', true)], v.sales.states.map((s) => [s.label, s.value]));
export const pipelineTable = (v: Views) =>
  report([text('Stage'), number('Documents'), money('Value before GST')], v.sales.pipeline.map((s) => [s.label, s.count, s.value]));
export const invoiceTable = (invoices: readonly Invoice[]) =>
  report(
    [text('Invoice no.', 18), { header: 'Date', type: 'date', width: 14 }, text('Customer'), money('Before GST', true)],
    [...invoices].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)).map((i) => [i.id, i.date, i.billTo.companyName, netValue(i)]),
  );

export function loyalty(records: Records, filters: Filters) {
  const all = records.invoices;
  return buckets(filters, autoGrain(filters) === 'day' ? 'week' : autoGrain(filters)).map((b) => ({ ...b, ...newAndReturning(records.invoices, all, b) }));
}
export const loyaltyTable = (points: ReturnType<typeof loyalty>) =>
  report([text('Period'), number('New', true), number('Returning', true)], points.map((p) => [p.title, p.fresh, p.returning]));

export const receivableTable = (v: Views) =>
  report(
    [text('Customer', 28), money('Revenue (period)', true), number('Invoices', true), money('To collect', true), money('Credit limit'), { header: 'Last sale', type: 'date', width: 14 }],
    v.customers.rows.map((r) => [r.name, r.revenue, r.orders, r.outstanding, r.creditLimit, r.lastSale]),
  );
export const ageingTable = (v: Views) => report([text('Age of unpaid invoices'), money('Amount with GST', true)], v.customers.ageing.map((a) => [a.label, a.value]));
export const cohortTable = (rows: ReturnType<typeof cohorts>) =>
  report(
    [text('First bought in'), number('Customers'), ...Array.from({ length: 6 }, (_, i) => text(i === 0 ? 'That month' : `${i} later`, 10))],
    rows.map((c) => [c.month, c.size, ...c.kept.map((k) => (k === null ? '' : `${Math.round(k * 100)}%`))]),
  );

export const factoryTable = (v: Views) => report([text('Factory', 28), text('Purchases'), money('Amount with GST', true)], v.suppliers.factories.map((f) => [f.label, f.note, f.value]));
export const boughtTable = (v: Views) =>
  report(
    [text('Product', 30), text('Quantity bought', 20), money('Average rate'), money('Value before GST', true)],
    v.suppliers.products.map((p) => [p.label, p.note, round(p.rate), p.value]),
  );
export const payableTable = (v: Views) =>
  report(
    [text('Factory', 28), money('Debit', true), money('Credit', true), money('Balance', true)],
    v.suppliers.payable.map((a) => [a.name, a.debit, a.credit, a.balance]),
    'All time. Credit: purchases. Debit: paid on the purchase entry plus “Payment to factories” vouchers.',
  );

export const stockReportTable = (v: Views) =>
  report(
    [text('Product', 30), text('Unit', 8), number('Bought'), number('Sold'), number('Samples'), number('Remaining'), money('Value at cost', true), { header: 'Days of cover', width: 14 }],
    v.stock.rows.map((r) => [r.name, r.unit, r.purchased, r.sold, r.sampled, r.remaining, r.value ?? '', r.daysOfCover === null ? '' : String(r.daysOfCover)]),
  );

export const cashFlow = (records: Records, filters: Filters, costs: Map<string, number>) => trend(records, filters, costs, autoGrain(filters) === 'day' ? 'week' : autoGrain(filters));
export const cashTable = (points: TrendPoint[]) =>
  report(
    [text('Period'), money('Received', true), money('Paid out', true), money('Net', true)],
    points.map((p) => [p.title, p.now.collected, p.now.paidOut, p.now.netCash]),
  );
export const expenseTable = (records: Records, filters: Filters) => {
  const rows = expensesByType(records, filters);
  return report([text('Voucher type', 28), text('Vouchers'), money('Amount', true)], rows.map((r) => [r.label, r.note, r.value]));
};
export const profitTable = (s: Summary) =>
  report(
    [text('Step', 34), money('Amount')],
    [
      ['Revenue (before GST)', s.revenue],
      ['Less: cost of goods sold', s.costOfGoods],
      ['Gross profit', s.grossProfit ?? ''],
      ['Less: expense vouchers', s.expenses],
      ['Less: samples at cost', s.sampleCost],
      ['Net profit', s.netProfit ?? ''],
    ],
  );
export const gstTable = (s: Summary) =>
  report(
    [text('GST', 34), money('Amount')],
    [
      ['Collected on sales', s.gstOnSales],
      ['Paid on purchases', s.gstOnPurchases],
      ['Difference (estimate, not a filing)', round(s.gstOnSales - s.gstOnPurchases)],
    ],
  );

export const total = (rows: { value: number }[]) => sum(rows, (r) => r.value);
