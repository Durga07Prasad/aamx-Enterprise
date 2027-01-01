import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { authService } from '../auth/authService';
import { bankDetails } from './bank';
import { counters, type Change, type Syncable } from './db';
import {
  agentsRepo,
  categoriesRepo,
  customersRepo,
  estimatesRepo,
  invoicesRepo,
  productsRepo,
  proformasRepo,
  purchasesRepo,
  receiptsRepo,
  samplesRepo,
  vouchersRepo,
} from './repos';

/*
 * After sign-in, reads everything the workspace shows and keeps it current
 * with one Realtime channel, so a record saved on one device appears on
 * every other device at once. The business data is small, so it is read
 * once and pages work from memory.
 */

const SOURCES: Syncable[] = [
  customersRepo,
  agentsRepo,
  productsRepo,
  categoriesRepo,
  purchasesRepo,
  vouchersRepo,
  receiptsRepo,
  invoicesRepo,
  estimatesRepo,
  proformasRepo,
  samplesRepo,
  bankDetails,
];

let current: { userId: string; promise: Promise<void> } | null = null;
let ready = false;
let channel: RealtimeChannel | null = null;

const loadAll = () => Promise.all([...SOURCES.map((s) => s.load()), counters.load(), authService.loadDirectory()]);

function openChannel() {
  let joined = false;
  const ch = supabase.channel('workspace');
  const listen = (table: string, apply: (change: Change) => void) =>
    ch.on('postgres_changes', { event: '*', schema: 'public', table }, apply);

  for (const source of SOURCES) listen(source.table, (c) => source.apply(c));
  listen('counters', (c) => counters.apply(c));
  listen('profiles', (c) => authService.applyProfileChange(c));

  ch.subscribe((status) => {
    if (status !== 'SUBSCRIBED') return;
    // Back after a dropped connection: re-read whatever changed meanwhile.
    if (joined && ready) loadAll().catch(() => undefined);
    joined = true;
  });
  return ch;
}

/** Loads the signed-in user's workspace once; later calls share the same load. */
export function loadWorkspace(userId: string): Promise<void> {
  if (current?.userId === userId) return current.promise;
  resetWorkspace();
  channel = openChannel();
  const promise = loadAll().then(() => {
    ready = true;
  });
  current = { userId, promise };
  // a failed load can be retried
  promise.catch(() => {
    if (current?.promise === promise) current = null;
  });
  return promise;
}

/** Reads every record again, after a change that touched all of them. */
export const reloadWorkspace = () => loadAll();

export function isWorkspaceReady(userId: string) {
  return ready && current?.userId === userId;
}

/** Forgets every record (on sign-out, so the next person starts clean). */
export function resetWorkspace() {
  if (channel) {
    void supabase.removeChannel(channel);
    channel = null;
  }
  current = null;
  ready = false;
  SOURCES.forEach((s) => s.reset());
  counters.reset();
}

supabase.auth.onAuthStateChange((event) => {
  // deferred: Supabase asks that auth callbacks don't make other calls inline
  if (event === 'SIGNED_OUT') setTimeout(resetWorkspace, 0);
});
