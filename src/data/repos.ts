import { createCollection } from './db';
import type { Agent, Customer, Invoice, Product, ProductCategory, Purchase, Receipt, SampleIssue, Voucher } from './types';

/*
 * Repositories for every record type, one Supabase table each. The
 * database numbers new records (Amx-C-001, …) and never reuses a number;
 * product IDs and purchase, voucher and receipt numbers are typed by hand.
 */

export const agentsRepo = createCollection<Agent>({
  table: 'agents',
  prefix: 'Amx-A',
  inUse: 'This agent has purchases, so they can’t be deleted.',
});

// Product IDs are typed by hand (unique, case-insensitive).
export const productsRepo = createCollection<Product>({
  table: 'products',
});

export const categoriesRepo = createCollection<ProductCategory>({
  table: 'product_categories',
});

export const customersRepo = createCollection<Customer>({
  table: 'customers',
  prefix: 'Amx-C',
  inUse: 'This customer has invoices, estimates, receipts or samples, so they can’t be deleted. Mark them inactive instead.',
});

// The database numbers purchases by financial year (AMX/ST/001/26-27); the
// number is the stock ID.
export const purchasesRepo = createCollection<Purchase>({
  table: 'purchases',
});

// Samples issued from stock IDs.
export const samplesRepo = createCollection<SampleIssue>({
  table: 'sample_issues',
  prefix: 'Amx-SI',
});

// Voucher numbers are typed by hand (unique, case-insensitive).
export const vouchersRepo = createCollection<Voucher>({
  table: 'vouchers',
});

// Receipt numbers are typed by hand. A customer's receipts are ledger credits.
export const receiptsRepo = createCollection<Receipt>({
  table: 'receipts',
});

// Numbered by financial year (AMX/001/26-27) and never reused, so deleting
// one leaves a gap. Each one is posted to the customer ledger.
export const invoicesRepo = createCollection<Invoice>({
  table: 'invoices',
});

// Same shape as an invoice, but never posted to the ledger. The database
// numbers them by financial year (AMX/QO/001/2026-27, AMX/PI/001/2026-27).
export const estimatesRepo = createCollection<Invoice>({
  table: 'estimates',
});

export const proformasRepo = createCollection<Invoice>({
  table: 'proformas',
});
