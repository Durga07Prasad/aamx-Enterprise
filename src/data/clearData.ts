import { supabase } from '../lib/supabase';
import { toAppError } from './db';
import { purchasesRepo } from './repos';
import { reloadWorkspace } from './workspace';

/** The database refuses to clear unless it is sent exactly this. */
export const CLEAR_PHRASE = 'DELETE ALL DATA';

/**
 * Removes every business record and starts the numbering again. Accounts and
 * settings stay. `keepPhotos` are bill photos that should not be removed.
 */
export async function clearAllData(keepPhotos: readonly string[] = []) {
  // read the photo paths while the purchases still exist
  const photos = purchasesRepo
    .list()
    .map((p) => p.invoiceImage)
    .filter((p): p is string => !!p && !keepPhotos.includes(p));
  const { error } = await supabase.rpc('clear_all_data', { p_confirm: CLEAR_PHRASE });
  if (error) throw toAppError(error);
  // the records are gone; a photo left behind or a slow re-read must not say otherwise
  if (photos.length) await supabase.storage.from('bills').remove(photos).catch(() => {});
  await reloadWorkspace().catch(() => {});
}
