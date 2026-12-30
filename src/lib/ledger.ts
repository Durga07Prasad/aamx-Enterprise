import type { Customer, Invoice, Purchase, Receipt, Voucher } from '../data/types';
import { todayISODate } from './format';

/*
 * Customer ledger: one place that turns a customer's transactions into a
 * running balance. Invoices are debits (the customer owes us) and receipts
 * are credits (the customer paid us).
 */

export interface LedgerEntry {
  key: string;
  date: string; // ISO
  /** Invoice / receipt number, if any. */
  ref?: string;
  particulars: string;
  /** Amount the customer owes us (invoices). */
  debit: number;
  /** Amount the customer paid us (receipts). */
  credit: number;
  /** Running balance after this entry; positive = customer owes us. */
  balance: number;
}

export interface LedgerSummary {
  entries: LedgerEntry[];
  totalDebit: number;
  totalCredit: number;
  /** What the customer owes right now. */
  outstanding: number;
  /** Credit limit minus outstanding (never below zero). */
  available: number;
  /** Outstanding as a share of the credit limit, 0–1+. */
  utilisation: number;
}

type Movement = Omit<LedgerEntry, 'balance'> & { sortKey?: string };

/**
 * `invoices` and `receipts` may be everyone's; only this customer's are used.
 * Opening entries sort first, then by date, then by when they were made.
 */
export function customerLedger(customer: Customer, invoices: readonly Invoice[] = [], receipts: readonly Receipt[] = []): LedgerSummary {
  const movements: Movement[] = [
    {
      key: 'opening',
      date: customer.createdAt,
      ref: customer.id,
      particulars: 'Account opened · opening balance',
      debit: 0,
      credit: 0,
    },
    ...invoices
      .filter((inv) => inv.customerId === customer.id)
      .map(
        (inv): Movement => ({
          key: inv.id,
          date: inv.date,
          ref: inv.id,
          particulars: `Invoice · ${inv.items.length} ${inv.items.length === 1 ? 'item' : 'items'}`,
          debit: inv.total,
          credit: 0,
          sortKey: inv.createdAt,
        }),
      ),
    ...receipts
      .filter((r) => r.customerId === customer.id)
      .map(
        (r): Movement => ({
          key: `receipt-${r.id}`,
          date: r.date,
          ref: r.id,
          particulars: `Receipt · ${r.mode}`,
          debit: 0,
          credit: r.amount,
          sortKey: r.createdAt,
        }),
      ),
  ];

  let balance = 0;
  const day = (iso: string) => iso.slice(0, 10);
  const entries = movements
    .sort(
      (a, b) =>
        Number(b.key === 'opening') - Number(a.key === 'opening') ||
        day(a.date).localeCompare(day(b.date)) ||
        (a.sortKey ?? '').localeCompare(b.sortKey ?? ''),
    )
    .map(({ sortKey: _sortKey, ...m }) => {
      balance = Math.round((balance + m.debit - m.credit) * 100) / 100;
      return { ...m, balance };
    });

  const round = (n: number) => Math.round(n * 100) / 100;
  const totalDebit = round(entries.reduce((s, e) => s + e.debit, 0));
  const totalCredit = round(entries.reduce((s, e) => s + e.credit, 0));
  const outstanding = round(totalDebit - totalCredit);
  return {
    entries,
    totalDebit,
    totalCredit,
    outstanding,
    available: round(Math.max(0, customer.creditLimit - outstanding)),
    utilisation: customer.creditLimit > 0 ? outstanding / customer.creditLimit : 0,
  };
}

/**
 * What passed between us and one agent. Purchases are credits (we owe the
 * agent); money paid on a purchase and "Payment to factories" vouchers are
 * debits. A positive balance is what we still have to pay.
 */
export function agentAccount(agentId: string, purchases: readonly Purchase[], vouchers: readonly Voucher[]) {
  const theirs = purchases.filter((p) => p.agentId === agentId);
  const round = (n: number) => Math.round(n * 100) / 100;
  const credit = round(theirs.reduce((s, p) => s + p.totalAmount, 0));
  const paidOnPurchase = theirs.reduce((s, p) => s + p.amountPaid, 0);
  const paidByVoucher = vouchers.filter((v) => v.type === 'Payment to factories' && v.refId === agentId).reduce((s, v) => s + v.amount, 0);
  const debit = round(paidOnPurchase + paidByVoucher);
  return { debit, credit, balance: round(credit - debit) };
}

/*
 * Statements: what the ledger pages show and print when an account is opened,
 * read from the company's side. A sale invoice is money credited to the
 * company; a purchase is money debited from it. Receipts and vouchers are not
 * listed, though the list of accounts still counts them in what is outstanding.
 */

export interface StatementLine {
  key: string;
  /** yyyy-mm-dd */
  date: string;
  particulars: 'Sale invoice' | 'Purchase';
  description: string;
  debit: number;
  credit: number;
}

type Dated = StatementLine & { made: string };

const onDay = (iso: string) => (iso.length > 10 ? todayISODate(new Date(iso)) : iso);
const products = (items: readonly { productName: string }[]) => [...new Set(items.map((i) => i.productName))].join(', ');
const inOrder = (lines: Dated[]): StatementLine[] => lines.sort((a, b) => a.date.localeCompare(b.date) || a.made.localeCompare(b.made)).map(({ made: _made, ...line }) => line);

/** Sales to the customer, credited. */
export function customerStatement(customerId: string, invoices: readonly Invoice[]): StatementLine[] {
  return inOrder(
    invoices
      .filter((i) => i.customerId === customerId)
      .map((i): Dated => ({ key: i.id, date: i.date, particulars: 'Sale invoice', description: `${i.id} · ${products(i.items)}`, debit: 0, credit: i.total, made: i.createdAt })),
  );
}

/** Purchases from the factory, debited. */
export function agentStatement(agentId: string, purchases: readonly Purchase[]): StatementLine[] {
  return inOrder(
    purchases
      .filter((p) => p.agentId === agentId)
      .map((p): Dated => ({ key: p.id, date: onDay(p.date), particulars: 'Purchase', description: `${p.id} · ${products(p.items)}`, debit: p.totalAmount, credit: 0, made: p.createdAt })),
  );
}
