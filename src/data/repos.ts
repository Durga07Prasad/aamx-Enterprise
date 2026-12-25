import { createCollection, createSetting } from './db';
import type { Agent, Customer, Invoice, Product, Purchase, Voucher, VoucherSettings } from './types';

/*
 * Repositories for every record type, one Supabase table each. The
 * database numbers new records (Amx-C-001, …) and never reuses a number.
 * The product catalogue starts with a few products (seeded by the
 * migration), because the New Products module is not built yet.
 */

export const agentsRepo = createCollection<Agent>({
  table: 'agents',
  prefix: 'Amx-A',
  inUse: 'This agent has purchases, so they can’t be deleted.',
});

export const productsRepo = createCollection<Product>({
  table: 'products',
  prefix: 'Amx-PR',
});

export const customersRepo = createCollection<Customer>({
  table: 'customers',
  prefix: 'Amx-C',
  inUse: 'This customer has invoices, so they can’t be deleted. Mark them inactive instead.',
});

export const purchasesRepo = createCollection<Purchase>({
  table: 'purchases',
  prefix: 'Amx-P',
});

// Voucher numbers are typed by hand (unique, case-insensitive).
export const vouchersRepo = createCollection<Voucher>({
  table: 'vouchers',
});

// Numbered without gaps (Amx-INV-001, 002, …): GST invoices need an
// unbroken serial. Each one is posted to the customer ledger.
export const invoicesRepo = createCollection<Invoice>({
  table: 'invoices',
  prefix: 'Amx-INV',
});

// Only the Super Admin can edit or delete vouchers until they grant
// others access in Voucher Management → Voucher settings.
export const voucherSettings = createSetting<VoucherSettings>('voucher-settings', {
  editAccess: [],
  deleteAccess: [],
});
