import type { Agent, Customer, Invoice, InvoiceItem, Product, Purchase, Receipt, SampleIssue, Voucher } from '../../data/types';
import { stateLabel } from '../gstStates';
import { dayOf } from '../reports';
import type { Range } from './period';

/*
 * The records Business Analytics works from, the filters on them, and what a
 * unit of each product cost to buy. Nothing here is typed in or estimated
 * beyond what the formulas in metrics.ts say.
 */

export interface Records {
  customers: readonly Customer[];
  agents: readonly Agent[];
  products: readonly Product[];
  invoices: readonly Invoice[];
  estimates: readonly Invoice[];
  proformas: readonly Invoice[];
  purchases: readonly Purchase[];
  vouchers: readonly Voucher[];
  receipts: readonly Receipt[];
  samples: readonly SampleIssue[];
}

export interface Filters extends Range {
  productId: string;
  customerId: string;
  state: string;
}

export const round = (n: number) => Math.round(n * 100) / 100;
export const sum = <T>(list: readonly T[], value: (item: T) => number) => round(list.reduce((s, x) => s + value(x), 0));

export const inRange = (date: string, range: Range) => {
  const day = dayOf(date);
  return day >= range.from && day <= range.to;
};

export const NO_GSTIN = 'No GSTIN';
/** The state a buyer is registered in; only the GSTIN says so reliably. */
export const stateOf = (gstin: string) => (gstin.trim() ? stateLabel(gstin) : NO_GSTIN);

/** Product, customer and state narrow sales; money and overheads belong to the whole company. */
export const isNarrowed = (f: Filters) => !!(f.productId || f.customerId || f.state);

/** Sale documents in the filters, each carrying only the lines that match. */
export function documentsIn(documents: readonly Invoice[], f: Filters): Invoice[] {
  return documents
    .filter((d) => inRange(d.date, f) && (!f.customerId || d.customerId === f.customerId) && (!f.state || stateOf(d.billTo.gstNumber) === f.state))
    .map((d) => (f.productId ? { ...d, items: d.items.filter((i) => i.productId === f.productId) } : d))
    .filter((d) => d.items.length);
}

/** A document's value before GST, counting only the lines it still carries. */
export const netValue = (d: Invoice) => sum(d.items, (i) => i.total);

export const unitKey = (i: { productId: string; unit: string }) => `${i.productId}|${i.unit}`;

/** Weighted average purchase rate before GST, per product and unit, over every purchase. */
export function unitCosts(purchases: readonly Purchase[]): Map<string, number> {
  const bought = new Map<string, { qty: number; value: number }>();
  for (const i of purchases.flatMap((p) => p.items)) {
    const row = bought.get(unitKey(i)) ?? { qty: 0, value: 0 };
    row.qty += i.qty;
    row.value += i.total;
    bought.set(unitKey(i), row);
  }
  return new Map([...bought].filter(([, v]) => v.qty > 0).map(([k, v]) => [k, v.value / v.qty]));
}

/** What these lines cost to buy, and how much of their value that covers. */
export function costOf(lines: readonly InvoiceItem[], costs: Map<string, number>) {
  let cost = 0;
  let covered = 0;
  for (const i of lines) {
    const rate = costs.get(unitKey(i));
    if (rate === undefined) continue;
    cost += rate * i.qty;
    covered += i.total;
  }
  return { cost: round(cost), covered: round(covered) };
}
