import type { Invoice } from '../../data/types';
import { agentAccount, customerLedger } from '../ledger';
import { dayOf } from '../reports';
import { stockRows } from '../stock';
import { costOf, documentsIn, inRange, netValue, round, stateOf, sum, unitKey, type Filters, type Records } from './model';
import { daysBetween } from './period';

/* The breakdowns behind each tab. */

export interface Ranked {
  key: string;
  label: string;
  value: number;
  note?: string;
}

const byValue = (a: Ranked, b: Ranked) => b.value - a.value;

const quantities = (lines: readonly { unit: string; qty: number }[]) => {
  const byUnit = new Map<string, number>();
  for (const i of lines) byUnit.set(i.unit, (byUnit.get(i.unit) ?? 0) + i.qty);
  return [...byUnit].map(([unit, qty]) => `${round(qty).toLocaleString('en-IN')} ${unit}`).join(' · ');
};

function group<T>(items: readonly T[], key: (item: T) => string) {
  const out = new Map<string, T[]>();
  for (const item of items) out.set(key(item), [...(out.get(key(item)) ?? []), item]);
  return out;
}

// ── Sales ─────────────────────────────────────────────────────

export function salesView(records: Records, filters: Filters, costs: Map<string, number>) {
  const invoices = documentsIn(records.invoices, filters);
  const lines = invoices.flatMap((i) => i.items);
  const name = (id: string, fallback: string) => records.products.find((p) => p.id === id)?.name ?? fallback;

  const products = [...group(lines, (i) => i.productId)]
    .map(([id, list]) => {
      const value = sum(list, (i) => i.total);
      const { cost, covered } = costOf(list, costs);
      return { key: id, label: name(id, list[0]!.productName), value, note: quantities(list), margin: covered ? (covered - cost) / covered : null };
    })
    .sort(byValue);
  const customers: Ranked[] = [...group(invoices, (i) => i.customerId)]
    .map(([id, list]) => ({ key: id, label: list[0]!.billTo.companyName, value: sum(list, netValue), note: `${list.length} ${list.length === 1 ? 'invoice' : 'invoices'}` }))
    .sort(byValue);
  const states: Ranked[] = [...group(invoices, (i) => stateOf(i.billTo.gstNumber))]
    .map(([state, list]) => ({ key: state, label: state, value: sum(list, netValue) }))
    .sort(byValue);

  // Quotation → proforma → sale invoice. A converted quotation lives on as
  // the proforma that names it.
  const quotes = documentsIn(records.estimates, filters);
  const proformas = documentsIn(records.proformas, filters);
  const converted = proformas.filter((p) => p.sourceQuotation);
  const invoiced = converted.filter((p) => p.invoiceId);
  const pipeline = [
    { label: 'Quotations raised', count: quotes.length + converted.length, value: sum([...quotes, ...converted], netValue) },
    { label: 'Moved to proforma', count: converted.length, value: sum(converted, netValue) },
    { label: 'Became a sale', count: invoiced.length, value: sum(invoiced, netValue) },
  ];
  const pipelineNotes = {
    openQuotes: quotes.length,
    openQuoteValue: sum(quotes, netValue),
    directProformas: proformas.length - converted.length,
    awaitingApproval: proformas.filter((p) => p.creditStatus === 'pending').length,
  };

  return { invoices, products, customers, states, pipeline, pipelineNotes, quantity: quantities(lines) };
}

// ── Customers ─────────────────────────────────────────────────

export const AGE_BUCKETS = ['0–30 days', '31–60 days', '61–90 days', 'Over 90 days'] as const;

export function customersView(records: Records, filters: Filters) {
  const upTo = (d: { date: string }) => dayOf(d.date) <= filters.to;
  const scoped = records.customers.filter((c) => (!filters.customerId || c.id === filters.customerId) && (!filters.state || stateOf(c.gstNumber) === filters.state));
  const invoices = records.invoices.filter(upTo);
  const receipts = records.receipts.filter(upTo);
  const inPeriod = documentsIn(records.invoices, filters);

  const ageing = AGE_BUCKETS.map(() => 0);
  const rows = scoped.map((c) => {
    const ledger = customerLedger(c, invoices, receipts);
    const theirs = invoices.filter((i) => i.customerId === c.id).sort((a, b) => a.date.localeCompare(b.date));
    // receipts settle the oldest invoices first
    let paid = ledger.totalCredit;
    let oldest: number | null = null;
    for (const inv of theirs) {
      const settled = Math.min(paid, inv.total);
      paid = round(paid - settled);
      const due = round(inv.total - settled);
      if (due <= 0) continue;
      const age = daysBetween(inv.date, filters.to);
      ageing[age <= 30 ? 0 : age <= 60 ? 1 : age <= 90 ? 2 : 3]! += due;
      oldest = Math.max(oldest ?? 0, age);
    }
    const period = inPeriod.filter((i) => i.customerId === c.id);
    return {
      id: c.id,
      name: c.companyName,
      revenue: sum(period, netValue),
      orders: period.length,
      outstanding: ledger.outstanding,
      creditLimit: c.creditLimit,
      oldest,
      lastSale: theirs.at(-1)?.date ?? null,
    };
  });

  const buyers = group(invoices, (i) => i.customerId);
  return {
    rows: rows.sort((a, b) => b.revenue - a.revenue || b.outstanding - a.outstanding),
    ageing: AGE_BUCKETS.map((label, i) => ({ label, value: round(ageing[i]!) })),
    receivable: sum(rows, (r) => Math.max(0, r.outstanding)),
    averagePerCustomer: buyers.size ? round(sum(invoices, netValue) / buyers.size) : null,
  };
}

/** How many of each bucket's buyers were buying for the first time. */
export function newAndReturning(invoices: readonly Invoice[], all: readonly Invoice[], range: { from: string; to: string }) {
  const first = new Map<string, string>();
  for (const i of all) if (!first.has(i.customerId) || i.date < first.get(i.customerId)!) first.set(i.customerId, i.date);
  const here = new Set(invoices.filter((i) => inRange(i.date, range)).map((i) => i.customerId));
  const fresh = [...here].filter((id) => first.get(id)! >= range.from).length;
  return { fresh, returning: here.size - fresh };
}

/**
 * Cohorts by month of first purchase: of the customers who first bought in a
 * month, the share who bought again 1, 2, 3… months later.
 */
export function cohorts(invoices: readonly Invoice[], to: string, width = 6) {
  const monthOf = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
  const months = new Map<string, Set<number>>();
  for (const i of invoices) {
    if (dayOf(i.date) > to) continue;
    months.set(i.customerId, (months.get(i.customerId) ?? new Set()).add(monthOf(i.date)));
  }
  const end = monthOf(to);
  const starts = group([...months.values()], (set) => String(Math.min(...set)));
  return [...starts]
    .map(([key, members]) => {
      const start = Number(key);
      return {
        month: new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(Math.floor(start / 12), start % 12, 1))),
        start,
        size: members.length,
        // null: that month hasn't happened yet
        kept: Array.from({ length: width }, (_, n) => (start + n > end ? null : members.filter((m) => m.has(start + n)).length / members.length)),
      };
    })
    .sort((a, b) => a.start - b.start)
    .slice(-12);
}

// ── Suppliers ─────────────────────────────────────────────────

export function suppliersView(records: Records, filters: Filters) {
  const purchases = records.purchases
    .filter((p) => inRange(p.date, filters))
    .map((p) => {
      if (!filters.productId) return p;
      const items = p.items.filter((i) => i.productId === filters.productId);
      const value = sum(items, (i) => i.total * (1 + (i.gstRate ?? 0) / 100));
      const share = p.totalAmount ? value / p.totalAmount : 0;
      return { ...p, items, totalAmount: value, amountPaid: round(p.amountPaid * share), balancePayable: round(p.balancePayable * share) };
    })
    .filter((p) => p.items.length);

  const factories: Ranked[] = [...group(purchases, (p) => p.factoryName)]
    .map(([factory, list]) => ({ key: factory, label: factory, value: sum(list, (p) => p.totalAmount), note: `${list.length} ${list.length === 1 ? 'purchase' : 'purchases'}` }))
    .sort(byValue);
  const products = [...group(purchases.flatMap((p) => p.items), unitKey)]
    .map(([key, list]) => {
      const qty = sum(list, (i) => i.qty);
      const value = sum(list, (i) => i.total);
      return { key, label: records.products.find((p) => p.id === list[0]!.productId)?.name ?? list[0]!.productName, value, note: quantities(list), rate: qty ? value / qty : 0, unit: list[0]!.unit };
    })
    .sort(byValue);
  // what is owed to each factory, over all time
  const payable = records.agents
    .map((a) => ({ id: a.id, name: a.factoryName, ...agentAccount(a.id, records.purchases, records.vouchers) }))
    .filter((a) => a.credit || a.debit)
    .sort((a, b) => b.balance - a.balance);

  return {
    purchases,
    factories,
    products,
    payable,
    total: sum(purchases, (p) => p.totalAmount),
    paid: sum(purchases, (p) => p.amountPaid),
    balance: sum(purchases, (p) => p.balancePayable),
    quantity: quantities(purchases.flatMap((p) => p.items)),
  };
}

// ── Stock ─────────────────────────────────────────────────────

export function stockView(records: Records, filters: Filters, costs: Map<string, number>) {
  const upTo = <T extends { date: string }>(list: readonly T[]) => list.filter((x) => dayOf(x.date) <= filters.to);
  const days = daysBetween(filters.from, filters.to) + 1;
  const sold = records.invoices.filter((i) => inRange(i.date, filters)).flatMap((i) => i.items);
  const rows = stockRows(records.products, upTo(records.purchases), upTo(records.invoices), upTo(records.samples))
    .filter((r) => r.unit && (!filters.productId || r.productId === filters.productId))
    .map((r) => {
      const cost = costs.get(r.key);
      const soldInPeriod = sum(
        sold.filter((i) => unitKey(i) === r.key),
        (i) => i.qty,
      );
      return {
        ...r,
        value: cost === undefined ? null : round(Math.max(0, r.remaining) * cost),
        daysOfCover: r.remaining > 0 && soldInPeriod > 0 ? Math.round(r.remaining / (soldInPeriod / days)) : null,
      };
    });
  const samples = records.samples.filter((s) => inRange(s.date, filters) && (!filters.customerId || s.customerId === filters.customerId));
  const sampled = samples.flatMap((s) => s.items).filter((i) => !filters.productId || i.productId === filters.productId);

  return {
    rows,
    value: sum(rows, (r) => r.value ?? 0),
    short: rows.filter((r) => r.remaining < 0),
    idle: records.products.filter((p) => !rows.some((r) => r.productId === p.id)),
    samples: samples.length,
    sampledQuantity: quantities(sampled),
    sampleCost: sum(sampled, (i) => (costs.get(unitKey(i)) ?? 0) * i.qty),
  };
}

// ── Finance ───────────────────────────────────────────────────

export function expensesByType(records: Records, filters: Filters): Ranked[] {
  return [...group(records.vouchers.filter((v) => inRange(v.date, filters)), (v) => v.type)]
    .map(([type, list]) => ({ key: type, label: type, value: sum(list, (v) => v.amount), note: `${list.length} ${list.length === 1 ? 'voucher' : 'vouchers'}` }))
    .sort(byValue);
}
