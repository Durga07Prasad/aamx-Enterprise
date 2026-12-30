import { supabase } from '../lib/supabase';
import { toAppError } from './db';

/*
 * Backup: every record the workspace stores, read fresh from the database and
 * written to one JSON file. Passwords are held by the sign-in service and are
 * never part of it.
 */

export type Row = Record<string, unknown>;

/** Every table, with the column it is read in order of. */
const TABLES = {
  customers: 'id',
  agents: 'id',
  products: 'id',
  product_categories: 'id',
  purchases: 'id',
  sample_issues: 'id',
  estimates: 'id',
  proformas: 'id',
  invoices: 'id',
  receipts: 'id',
  vouchers: 'id',
  profiles: 'id',
  counters: 'prefix',
  settings: 'key',
} as const;
export type TableName = keyof typeof TABLES;

/** The kinds of data the business keeps, as the page shows them. */
export const DATA_GROUPS = [
  { id: 'customers', label: 'Customers', tables: ['customers'], sensitive: 'Phone, email, address, GSTIN' },
  { id: 'factories', label: 'Factories (agents)', tables: ['agents'], sensitive: 'Bank details, phone' },
  { id: 'products', label: 'Products', tables: ['products', 'product_categories'] },
  { id: 'purchases', label: 'Purchases', tables: ['purchases'], sensitive: 'Purchase prices' },
  { id: 'samples', label: 'Sample issues', tables: ['sample_issues'] },
  { id: 'quotations', label: 'Quotations', tables: ['estimates'], sensitive: 'Customer prices' },
  { id: 'proformas', label: 'Proforma invoices', tables: ['proformas'], sensitive: 'Customer prices' },
  { id: 'sales', label: 'Sale invoices', tables: ['invoices'], sensitive: 'Customer prices' },
  { id: 'receipts', label: 'Receipts', tables: ['receipts'], sensitive: 'Money received' },
  { id: 'vouchers', label: 'Vouchers', tables: ['vouchers'], sensitive: 'Money paid' },
  { id: 'staff', label: 'Staff accounts', tables: ['profiles'], sensitive: 'Names, email, phone' },
  { id: 'system', label: 'Numbering and settings', tables: ['counters', 'settings'] },
] as const satisfies readonly { id: string; label: string; tables: readonly TableName[]; sensitive?: string }[];

export type Records = Partial<Record<TableName, Row[]>>;

/** Supabase returns at most this many rows at a time, so ask until none are left. */
const PAGE = 1000;

async function readTable(table: TableName): Promise<Row[]> {
  const rows: Row[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .order(TABLES[table])
      .range(rows.length, rows.length + PAGE - 1);
    if (error) throw toAppError(error);
    rows.push(...(data as Row[]));
    if (data.length < PAGE) return rows;
  }
}

/** All the tables asked for, or none: a failed read never gives a part-filled file. */
export async function readRecords(tables: readonly TableName[] = Object.keys(TABLES) as TableName[]): Promise<Records> {
  const read = await Promise.all(tables.map(async (t) => [t, await readTable(t)] as const));
  return Object.fromEntries(read);
}

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** The supplier bill photos the purchases point at. */
async function readPhotos(purchases: readonly Row[]) {
  const photos: { path: string; dataUrl: string }[] = [];
  const missing: string[] = [];
  for (const path of purchases.map((p) => p.invoice_image).filter((p): p is string => typeof p === 'string' && !!p)) {
    const { data, error } = await supabase.storage.from('bills').download(path);
    if (error) missing.push(path);
    else photos.push({ path, dataUrl: await toDataUrl(data) });
  }
  return { photos, missing };
}

async function sha256(text: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export interface Backup {
  fileName: string;
  blob: Blob;
  records: number;
  photos: number;
  /** Photos a purchase points at that could not be read. */
  missing: string[];
  checksum: string;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Reads the tables now and builds the JSON file. `name` says what is in it. */
export async function makeBackup(createdBy: string, name = 'backup', tables?: readonly TableName[]): Promise<Backup> {
  const records = await readRecords(tables);
  const { photos, missing } = await readPhotos(records.purchases ?? []);
  const data = { ...records, ...(records.purchases ? { bill_photos: photos } : {}) };
  const checksum = await sha256(JSON.stringify(data));
  const now = new Date();
  const file = {
    company: 'AamX Enterprises',
    format: 'aamx-backup',
    version: 1,
    created_at: now.toISOString(),
    created_by: createdBy,
    counts: Object.fromEntries(Object.entries(records).map(([table, rows]) => [table, rows.length])),
    missing_photos: missing,
    /** SHA-256 of the "data" below written without spaces, to show the file is unchanged. */
    checksum,
    data,
  };
  return {
    fileName: `AamX-${name}-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.json`,
    blob: new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }),
    records: Object.values(records).reduce((s, rows) => s + rows.length, 0),
    photos: photos.length,
    missing,
    checksum,
  };
}

export function saveFile({ blob, fileName }: Backup) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
