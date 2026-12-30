import type { InvoiceItem, SupplyType } from '../data/types';
import { BUSINESS } from './business';

/*
 * Invoice arithmetic, kept in one place so the entry form, the printed
 * invoice and the customer ledger always agree. Amounts are rounded to
 * paise at every step, and the payable total to the nearest rupee.
 */

const paise = (n: number) => Math.round(n * 100) / 100;

/**
 * Intra-state (CGST + SGST) when the customer's GSTIN starts with the
 * business's state code, or when the customer has no GSTIN (an
 * unregistered buyer is billed at the place of supply, here). Otherwise
 * inter-state (IGST).
 */
export function supplyTypeFor(customerGst: string): SupplyType {
  const code = customerGst.trim().slice(0, 2);
  return !code || code === BUSINESS.stateCode ? 'intra' : 'inter';
}

/** Half of one line's GST: its CGST, or its SGST. */
const halfTax = (item: InvoiceItem, fallback: number) => paise((item.total * (item.gstRate ?? fallback)) / 200);

/** The GST on one line. `fallback` covers lines saved before GST was typed per line. */
export const lineTax = (item: InvoiceItem, fallback = 0) => paise(2 * halfTax(item, fallback));

/** One line's price with its GST included. */
export const lineAmount = (item: InvoiceItem, fallback = 0) => paise(item.total + lineTax(item, fallback));

export const itemsAmount = (items: InvoiceItem[]) => paise(items.reduce((s, i) => s + lineAmount(i), 0));

/** "GST 5% included", for records that keep GST as text. */
export function gstSummary(items: InvoiceItem[]) {
  const rates = [...new Set(items.map((i) => i.gstRate ?? 0))].sort((a, b) => a - b);
  return rates.length ? `GST ${rates.map((r) => `${r}%`).join(', ')} included` : '';
}

/** The single rate shared by every line, if there is one. */
export function commonRate(items: InvoiceItem[]) {
  const rates = new Set(items.map((i) => i.gstRate ?? 0));
  return rates.size === 1 ? [...rates][0] : undefined;
}

/** Tax on all the lines that share one rate. */
export interface TaxRow {
  rate: number;
  /** Each of CGST and SGST (intra-state); 0 for inter-state. */
  cgst: number;
  sgst: number;
  /** IGST (inter-state); 0 for intra-state. */
  igst: number;
}

export interface InvoiceTotals {
  subtotal: number;
  taxAmount: number;
  rows: TaxRow[];
  roundOff: number;
  total: number;
}

export function invoiceTotals(items: InvoiceItem[], supplyType: SupplyType, fallbackRate = 0): InvoiceTotals {
  const subtotal = paise(items.reduce((s, i) => s + i.total, 0));
  const halves = new Map<number, number>();
  for (const i of items) {
    const rate = i.gstRate ?? fallbackRate;
    halves.set(rate, paise((halves.get(rate) ?? 0) + halfTax(i, fallbackRate)));
  }
  const rows = [...halves]
    .sort(([a], [b]) => a - b)
    .map(([rate, half]): TaxRow =>
      supplyType === 'inter' ? { rate, cgst: 0, sgst: 0, igst: paise(2 * half) } : { rate, cgst: half, sgst: half, igst: 0 },
    );
  const taxAmount = paise(rows.reduce((s, r) => s + r.cgst + r.sgst + r.igst, 0));
  const exact = paise(subtotal + taxAmount);
  const total = Math.round(exact);
  return { subtotal, taxAmount, rows, roundOff: paise(total - exact), total };
}

/** Label and amount for each tax line shown under the items. */
export function taxLines(rows: TaxRow[], supplyType: SupplyType): [string, number][] {
  return rows.flatMap((r): [string, number][] => {
    if (!r.rate) return [['GST @ 0%', 0]];
    return supplyType === 'intra'
      ? [
          [`CGST @ ${r.rate / 2}%`, r.cgst],
          [`SGST @ ${r.rate / 2}%`, r.sgst],
        ]
      : [[`IGST @ ${r.rate}%`, r.igst]];
  });
}
