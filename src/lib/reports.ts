import { type Agent, type Customer, type Invoice, type Product, type Purchase, type Receipt, type SampleIssue, type Voucher } from '../data/types';
import { formatDate, formatINR, formatNumber, todayISODate } from './format';
import { agentAccount, customerLedger } from './ledger';
import { stockRows } from './stock';

/*
 * The tables behind Reports and the database exports. One table is what is
 * shown, printed and written to Excel, so the three always agree.
 */

export type Cell = string | number | null | undefined;

export interface Column {
  header: string;
  /** Dates are given as yyyy-mm-dd. */
  type?: 'money' | 'number' | 'date';
  /** Excel column width, in characters. */
  width?: number;
  /** Add it up in the totals row. */
  total?: boolean;
}

export interface Table {
  columns: Column[];
  rows: Cell[][];
}

/** A table with the headline figures shown above it. */
export interface Report extends Table {
  summary: { label: string; value: string }[];
  /** How the figures are worked out, where the headings don't say. */
  note?: string;
}

/** A value as it reads on screen and on paper. */
export function display(value: Cell, column: Column) {
  if (value === null || value === undefined || value === '') return '—';
  // the totals row puts its "Total" label in the first column, dated or not
  if (column.type === 'date' && value !== 'Total') return formatDate(String(value));
  if (column.type === 'money') return formatINR(Number(value));
  if (column.type === 'number') return formatNumber(Number(value));
  return String(value);
}

/** The totals row, or null when the table adds nothing up. */
export function totalsOf({ columns, rows }: Table): Cell[] | null {
  if (!rows.length || !columns.some((c) => c.total)) return null;
  return columns.map((column, i) => {
    if (column.total) return Math.round(rows.reduce((s, r) => s + (Number(r[i]) || 0), 0) * 100) / 100;
    return i === 0 ? 'Total' : '';
  });
}

/** The day, in this device's time zone, of a date or a timestamp. */
export const dayOf = (iso: string) => (iso.length > 10 ? todayISODate(new Date(iso)) : iso);

const money = (header: string, width = 16): Column => ({ header, type: 'money', width, total: true });
const date = (header = 'Date'): Column => ({ header, type: 'date', width: 14 });
const oldestFirst = <T extends { date: string; id: string }>(records: readonly T[]) =>
  [...records].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

export function guarantorText(c: Customer, customers: readonly Customer[]) {
  if (c.guarantorType === 'Company') return 'Company';
  if (c.guarantorType === 'Company staff') return `Company staff — ${c.guarantorRef}`;
  const g = customers.find((x) => x.id === c.guarantorRef);
  return `Other customer — ${g ? `${g.companyName} (${g.id})` : c.guarantorRef}`;
}

export const customerTable = (customers: readonly Customer[]): Table => ({
  columns: [
    { header: 'Customer ID', width: 13 },
    { header: 'Company name', width: 28 },
    { header: 'Customer name', width: 22 },
    { header: 'Mobile', width: 16 },
    { header: 'Email', width: 26 },
    { header: 'GST number', width: 18 },
    { header: 'Billing address', width: 40 },
    { header: 'Credit limit', type: 'money', width: 16 },
    { header: 'Guarantor', width: 30 },
    { header: 'Status', width: 10 },
    date('Added on'),
  ],
  // active customers first, as in the database
  rows: [...customers]
    .sort((a, b) => Number(b.active) - Number(a.active) || a.id.localeCompare(b.id))
    .map((c) => [
      c.id,
      c.companyName,
      c.name,
      c.mobile,
      c.email,
      c.gstNumber,
      c.billingAddress,
      c.creditLimit,
      guarantorText(c, customers),
      c.active ? 'Active' : 'Inactive',
      dayOf(c.createdAt),
    ]),
});

export const agentTable = (agents: readonly Agent[]): Table => ({
  columns: [
    { header: 'Agent ID', width: 12 },
    { header: 'Factory name', width: 28 },
    { header: 'Contact name', width: 22 },
    { header: 'Mobile', width: 16 },
    { header: 'Email', width: 26 },
    { header: 'GST number', width: 18 },
    { header: 'Factory address', width: 40 },
    { header: 'Bank details', width: 40 },
    date('Added on'),
  ],
  rows: [...agents]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((a) => [a.id, a.factoryName, a.name, a.mobile, a.email, a.gstNumber, a.factoryAddress, a.bankDetails, dayOf(a.createdAt)]),
});

const sumOf = <T>(records: readonly T[], value: (r: T) => number) => Math.round(records.reduce((s, r) => s + value(r), 0) * 100) / 100;

/** The products on a record, by name. */
const productsText = (lines: readonly { productName: string }[]) => [...new Set(lines.map((i) => i.productName))].join(', ');

export function purchaseReport(purchases: readonly Purchase[]): Report {
  return {
    columns: [
      date(),
      { header: 'Stock ID', width: 20 },
      { header: 'Factory name', width: 26 },
      { header: 'Batch code', width: 14 },
      { header: 'Products', width: 36 },
      money('Total amount'),
      money('Amount paid'),
      money('Balance'),
      { header: 'Payment', width: 11 },
    ],
    rows: oldestFirst(purchases).map((p) => [
      dayOf(p.date),
      p.id,
      p.factoryName,
      p.batchCode,
      productsText(p.items),
      p.totalAmount,
      p.amountPaid,
      p.balancePayable,
      p.paymentStatus,
    ]),
    summary: [
      { label: 'Total purchases', value: String(purchases.length) },
      { label: 'Total amount', value: formatINR(sumOf(purchases, (p) => p.totalAmount)) },
      { label: 'Amount paid', value: formatINR(sumOf(purchases, (p) => p.amountPaid)) },
      { label: 'Amount balance', value: formatINR(sumOf(purchases, (p) => p.balancePayable)) },
    ],
    note: 'Paid and balance are as entered on each purchase. Payments made later by voucher show under Supplier Outstanding.',
  };
}

export function voucherReport(vouchers: readonly Voucher[]): Report {
  return {
    columns: [
      date(),
      { header: 'Voucher no.', width: 16 },
      { header: 'Type', width: 26 },
      { header: 'Paid to', width: 28 },
      { header: 'Particulars', width: 36 },
      { header: 'Mode', width: 9 },
      money('Debited', 18),
    ],
    rows: oldestFirst(vouchers).map((v) => [v.date, v.id, v.type, v.paidTo, v.particulars, v.mode, v.amount]),
    summary: [
      { label: 'Total vouchers', value: String(vouchers.length) },
      { label: 'Total debited', value: formatINR(sumOf(vouchers, (v) => v.amount)) },
    ],
  };
}

export function salesReport(invoices: readonly Invoice[]): Report {
  return {
    columns: [
      date(),
      { header: 'Invoice no.', width: 18 },
      { header: 'Customer', width: 28 },
      { header: 'GST number', width: 18 },
      { header: 'Products', width: 36 },
      money('Taxable value'),
      money('GST'),
      money('Round off', 11),
      money('Total'),
    ],
    rows: oldestFirst(invoices).map((i) => [
      i.date,
      i.id,
      i.billTo.companyName,
      i.billTo.gstNumber,
      productsText(i.items),
      i.subtotal,
      i.taxAmount,
      i.roundOff,
      i.total,
    ]),
    summary: [
      { label: 'Total invoices', value: String(invoices.length) },
      { label: 'Total sales', value: formatINR(sumOf(invoices, (i) => i.total)) },
    ],
  };
}

export function receiptReport(receipts: readonly Receipt[]): Report {
  return {
    columns: [
      date(),
      { header: 'Receipt no.', width: 20 },
      { header: 'Receipt type', width: 24 },
      { header: 'Received from', width: 28 },
      { header: 'Mode', width: 9 },
      { header: 'Reference / UTR / taken by', width: 28 },
      money('Credited', 18),
    ],
    rows: oldestFirst(receipts).map((r) => [r.date, r.id, r.type, r.receivedFrom, r.mode, r.reference, r.amount]),
    summary: [
      { label: 'Total receipts', value: String(receipts.length) },
      { label: 'Total credited', value: formatINR(sumOf(receipts, (r) => r.amount)) },
    ],
  };
}

/**
 * Stock over a period: what was there at the start, what came in and went out
 * between the two dates (both included), and what was left at the end.
 */
export function stockReport(
  records: { products: readonly Product[]; purchases: readonly Purchase[]; invoices: readonly Invoice[]; samples: readonly SampleIssue[] },
  from: string,
  to: string,
): Report {
  const { products, purchases, invoices, samples } = records;
  const before = <T extends { date: string }>(list: readonly T[]) => list.filter((r) => dayOf(r.date) < from);
  const during = <T extends { date: string }>(list: readonly T[]) => list.filter((r) => dayOf(r.date) >= from && dayOf(r.date) <= to);

  const opening = new Map(stockRows([], before(purchases), before(invoices), before(samples)).map((r) => [r.key, r]));
  const sold = during(invoices);
  const value = new Map<string, number>();
  for (const i of sold.flatMap((x) => x.items)) value.set(`${i.productId}|${i.unit}`, (value.get(`${i.productId}|${i.unit}`) ?? 0) + i.total);

  // every line that ever moved, so an item that sat still still shows
  const all = stockRows(products, purchases, invoices, samples);
  const moved = new Map(stockRows([], during(purchases), sold, during(samples)).map((r) => [r.key, r]));
  const rows = all.map((r) => {
    const start = opening.get(r.key)?.remaining ?? 0;
    const m = moved.get(r.key);
    const bought = m?.purchased ?? 0;
    const out = m?.sold ?? 0;
    const sampled = m?.sampled ?? 0;
    const end = Math.round((start + bought - out - sampled) * 1000) / 1000;
    return [r.productId, r.name, r.hsn, r.unit, start, bought, out, sampled, end, Math.round((value.get(r.key) ?? 0) * 100) / 100];
  });

  const lines = sold.flatMap((x) => x.items);
  const qty = (header: string): Column => ({ header, type: 'number', width: 11 });
  return {
    columns: [
      { header: 'Product ID', width: 14 },
      { header: 'Item', width: 32 },
      { header: 'HSN', width: 12 },
      { header: 'Unit', width: 8 },
      qty('Opening'),
      qty('Bought'),
      qty('Sold'),
      qty('Samples'),
      qty('Closing'),
      money('Sales value', 18),
    ],
    rows,
    summary: [
      { label: 'Products sold', value: String(new Set(lines.map((i) => i.productId)).size) },
      { label: 'Total sales before GST', value: formatINR(sumOf(lines, (i) => i.total)) },
    ],
    note: 'Sales value is before GST; the Sales report gives invoice totals with GST.',
  };
}

export function customerBalanceReport(customers: readonly Customer[], invoices: readonly Invoice[], receipts: readonly Receipt[]): Report {
  const list = [...customers].sort((a, b) => a.id.localeCompare(b.id)).map((c) => ({ c, ledger: customerLedger(c, invoices, receipts) }));
  return {
    columns: [
      { header: 'Customer ID', width: 13 },
      { header: 'Company name', width: 28 },
      { header: 'Customer name', width: 22 },
      { header: 'Mobile', width: 16 },
      { header: 'GST number', width: 18 },
      money('Debit'),
      money('Credit'),
      money('Balance'),
    ],
    rows: list.map(({ c, ledger }) => [c.id, c.companyName, c.name, c.mobile, c.gstNumber, ledger.totalDebit, ledger.totalCredit, ledger.outstanding]),
    summary: [
      { label: 'Total customers', value: String(list.length) },
      { label: 'Total debit', value: formatINR(sumOf(list, (x) => x.ledger.totalDebit)) },
      { label: 'Total credit', value: formatINR(sumOf(list, (x) => x.ledger.totalCredit)) },
      { label: 'Balance to receive', value: formatINR(sumOf(list, (x) => x.ledger.outstanding)) },
    ],
    note: 'Debit: sale invoices. Credit: receipts. Balance: debit minus credit, what the customer still has to pay.',
  };
}

export function agentBalanceReport(agents: readonly Agent[], purchases: readonly Purchase[], vouchers: readonly Voucher[]): Report {
  const list = [...agents].sort((a, b) => a.id.localeCompare(b.id)).map((a) => ({ a, account: agentAccount(a.id, purchases, vouchers) }));
  return {
    columns: [
      { header: 'Agent ID', width: 12 },
      { header: 'Factory name', width: 28 },
      { header: 'Contact name', width: 22 },
      { header: 'Mobile', width: 16 },
      { header: 'GST number', width: 18 },
      money('Debit'),
      money('Credit'),
      money('Balance'),
    ],
    rows: list.map(({ a, account }) => [a.id, a.factoryName, a.name, a.mobile, a.gstNumber, account.debit, account.credit, account.balance]),
    summary: [
      { label: 'Total agents', value: String(list.length) },
      { label: 'Total debit', value: formatINR(sumOf(list, (x) => x.account.debit)) },
      { label: 'Total credit', value: formatINR(sumOf(list, (x) => x.account.credit)) },
      { label: 'Balance to pay', value: formatINR(sumOf(list, (x) => x.account.balance)) },
    ],
    note: 'Credit: purchases from the agent. Debit: paid on the purchase entry, plus “Payment to factories” vouchers. Balance: credit minus debit; below zero is an advance.',
  };
}
