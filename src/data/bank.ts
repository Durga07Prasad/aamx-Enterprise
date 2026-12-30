import { useSyncExternalStore } from 'react';
import { supabase } from '../lib/supabase';
import { toAppError, type Change, type Syncable } from './db';

/*
 * The company's bank account, printed on tax invoices. It is one row of the
 * settings table, so it is never written into the code: staff read it and
 * only the Super Admin changes it (row level security).
 */

export interface BankDetails {
  bankName: string;
  accountNo: string;
  branch: string;
  ifsc: string;
}

const KEY = 'bank_details';

let current: BankDetails | null = null;
const listeners = new Set<() => void>();

function commit(next: BankDetails | null) {
  current = next;
  listeners.forEach((l) => l());
}

export const bankDetails = {
  table: 'settings',

  /** null until they have been added. */
  get: () => current,

  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  async load() {
    const { data, error } = await supabase.from('settings').select('value').eq('key', KEY).maybeSingle();
    if (error) throw toAppError(error);
    commit((data?.value as BankDetails | undefined) ?? null);
  },

  apply(change: Change) {
    const row = change.new as { key?: string; value?: BankDetails };
    if (row?.key === KEY && row.value) commit(row.value);
  },

  reset() {
    if (current) commit(null);
  },

  async save(details: BankDetails) {
    const { data, error } = await supabase.from('settings').upsert({ key: KEY, value: details }).select('value').single();
    if (error) throw toAppError(error);
    commit(data.value as BankDetails);
  },
} satisfies Syncable & Record<string, unknown>;

export const useBankDetails = () => useSyncExternalStore(bankDetails.subscribe, bankDetails.get, bankDetails.get);
