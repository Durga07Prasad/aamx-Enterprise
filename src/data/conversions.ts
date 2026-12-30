import { supabase } from '../lib/supabase';
import { toAppError, type Syncable } from './db';
import { estimatesRepo, invoicesRepo, proformasRepo, receiptsRepo } from './repos';

/*
 * Quotation → proforma invoice → sale invoice. Each step is one database
 * function (supabase/migrations), so it happens completely or not at all.
 */

async function call<T>(fn: string, args: Record<string, string>, changed: Syncable[]): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw toAppError(error);
  // live updates bring these too; reading them now shows the result at once
  await Promise.all(changed.map((c) => c.load())).catch(() => {});
  return data as T;
}

/** The quotation is removed. Returns the new proforma number. */
export async function convertToProforma(quotationId: string) {
  const made = await call<{ id: string }>('convert_estimate', { p_id: quotationId }, [estimatesRepo, proformasRepo]);
  return made.id;
}

/** Makes the sale invoice and records the payment. Returns the invoice number. */
export async function sellPaid(proformaId: string, utr: string) {
  const made = await call<{ id: string }>('sell_proforma_paid', { p_id: proformaId, p_utr: utr }, [invoicesRepo, proformasRepo, receiptsRepo]);
  return made.id;
}

/** The invoice number, or null when it now waits for the Super Admin. */
export function sellOnCredit(proformaId: string) {
  return call<string | null>('sell_proforma_credit', { p_id: proformaId }, [invoicesRepo, proformasRepo]);
}

export async function rejectCredit(proformaId: string) {
  await call<null>('reject_proforma_credit', { p_id: proformaId }, [proformasRepo]);
}
