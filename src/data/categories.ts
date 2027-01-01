import { supabase } from '../lib/supabase';
import { toAppError } from './db';
import { categoriesRepo, productsRepo } from './repos';

/** Renames a category and moves every product over to the new name, in one step. */
export async function renameCategory(from: string, to: string) {
  const { error } = await supabase.rpc('rename_category', { p_old: from, p_new: to });
  if (error) throw toAppError(error);
  // live updates bring these too; reading them now shows the result at once
  await Promise.all([categoriesRepo.load(), productsRepo.load()]).catch(() => {});
}
