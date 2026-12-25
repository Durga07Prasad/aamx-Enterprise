import type { Customer, Invoice } from '../data/types';

/*
 * Customer ledger: one place that turns a customer's transactions into a
 * running balance. Invoices are debits (the customer owes us). Receipts
 * will be credits once the Receipt Entry module is built: add them in
 * `customerLedger` and every screen that uses it updates.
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
 * `invoices` may be every invoice; only this customer's are used. Opening
 * entries sort first, then entries by date, then by when they were made.
 */
export function customerLedger(customer: Customer, invoices: readonly Invoice[] = []): LedgerSummary {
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
    // Receipts (credit) for this customer go here.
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
