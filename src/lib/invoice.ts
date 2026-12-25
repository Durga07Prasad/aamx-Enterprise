import type { GstRate, InvoiceItem, SupplyType } from '../data/types';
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

export interface InvoiceTotals {
  subtotal: number;
  taxAmount: number;
  /** Each of CGST and SGST (intra-state); 0 for inter-state. */
  cgst: number;
  sgst: number;
  /** IGST (inter-state); 0 for intra-state. */
  igst: number;
  roundOff: number;
  total: number;
}

export function invoiceTotals(items: InvoiceItem[], gstRate: GstRate, supplyType: SupplyType): InvoiceTotals {
  const subtotal = paise(items.reduce((s, i) => s + i.total, 0));
  let cgst = 0;
  let sgst = 0;
  let igst = 0;
  if (supplyType === 'intra') {
    cgst = paise((subtotal * gstRate) / 200);
    sgst = cgst;
  } else {
    igst = paise((subtotal * gstRate) / 100);
  }
  const taxAmount = paise(cgst + sgst + igst);
  const exact = paise(subtotal + taxAmount);
  const total = Math.round(exact);
  return { subtotal, taxAmount, cgst, sgst, igst, roundOff: paise(total - exact), total };
}

/** Splits a stored invoice's tax back into CGST/SGST or IGST for display. */
export function taxBreakup(inv: { taxAmount: number; supplyType: SupplyType }) {
  if (inv.supplyType === 'inter') return { cgst: 0, sgst: 0, igst: inv.taxAmount };
  const half = paise(inv.taxAmount / 2);
  return { cgst: half, sgst: paise(inv.taxAmount - half), igst: 0 };
}
