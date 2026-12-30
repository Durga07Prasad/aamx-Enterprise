import { supabase } from '../lib/supabase';
import { toAppError } from './db';

/*
 * Supplier bill photos live in the private "bills" Storage bucket (signed-in
 * staff only). A purchase stores the photo's path, not the image itself.
 */

const BUCKET = 'bills';

/** Uploads a compressed photo (a data URL from compressImage) and returns its path. */
export async function uploadBillPhoto(dataUrl: string): Promise<string> {
  const blob = await (await fetch(dataUrl)).blob();
  const type = blob.type || 'image/jpeg';
  const ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
  // one folder per month keeps the bucket easy to browse
  const path = `${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: type, upsert: false });
  if (error) throw toAppError(error);
  return path;
}

/** A short-lived link to view a saved photo (the bucket is private). */
export async function billPhotoUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 300);
  if (error) throw toAppError(error);
  return data.signedUrl;
}

/** Deletes a photo nothing points at any more. Best effort: only the Super Admin may. */
export async function removeBillPhoto(path: string): Promise<void> {
  await supabase.storage.from(BUCKET).remove([path]).catch(() => undefined);
}
