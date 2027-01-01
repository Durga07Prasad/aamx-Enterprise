import { useSyncExternalStore } from 'react';
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { Stamped } from './types';

/*
 * Records live in Supabase (Postgres). Each collection keeps an in-memory
 * copy that is loaded after sign-in (src/data/workspace.ts) and kept current
 * by Realtime, so pages read synchronously (list / get / peekNextId) and
 * await their writes. Record numbers, createdAt and createdBy are set by the
 * database. Who may read or change what is enforced there by row level
 * security (supabase/migrations); role checks in the UI only decide what is
 * shown.
 */

// ── Errors ────────────────────────────────────────────────────

/** A record with that id already exists (ids typed by hand, e.g. receipt numbers). */
export class DuplicateIdError extends Error {
  constructor(id: string) {
    super(`${id} is already used. Enter a different number.`);
    this.name = 'DuplicateIdError';
  }
}

/** The database refused the change for this account. */
export class PermissionError extends Error {
  constructor(message = 'Your account can’t do that, or the record was removed. Refresh the page and try again.') {
    super(message);
    this.name = 'PermissionError';
  }
}

/** Other records still point at this one (e.g. a customer with invoices). */
export class InUseError extends Error {
  constructor(message = 'Other records still use this one, so it can’t be deleted.') {
    super(message);
    this.name = 'InUseError';
  }
}

/** The server couldn't be reached. */
export class OfflineError extends Error {
  constructor() {
    super('Can’t reach the server. Check your internet connection and try again.');
    this.name = 'OfflineError';
  }
}

/** A rule in the database said no, in words meant for the person. */
export class RefusedError extends Error {}

const EXPLAINED = [DuplicateIdError, PermissionError, InUseError, OfflineError, RefusedError];

/** One sentence for a failed save, for toasts. */
export function describeSaveError(err: unknown): string {
  return EXPLAINED.some((E) => err instanceof E) ? (err as Error).message : 'Please try again.';
}

interface DbError {
  code?: string;
  message?: string;
}

export const isNetworkError = (message = '') => /failed to fetch|networkerror|load failed|fetch failed|network request/i.test(message);

/** Maps a Supabase (PostgREST or Storage) error to one of the errors above. */
export function toAppError(error: DbError, opts: { id?: string; inUse?: string } = {}): Error {
  const code = error.code ?? '';
  const message = error.message ?? '';
  if (code === 'P0001') return new RefusedError(message);
  if (code === '23505') return new DuplicateIdError(opts.id ?? 'That number');
  if (code === '23503') return new InUseError(opts.inUse);
  // 42501: refused by a policy. PGRST116: the policy hid the row, so nothing was changed.
  if (code === '42501' || code === 'PGRST116' || /row-level security|unauthorized/i.test(message)) return new PermissionError();
  if (isNetworkError(message)) return new OfflineError();
  return new Error(message || 'Unknown error');
}

// ── Rows ↔ records ───────────────────────────────────────────

type Row = Record<string, unknown>;
export type Change = RealtimePostgresChangesPayload<Row>;

const toSnake = (k: string) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const toCamel = (k: string) => k.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());

/** Database row (snake_case, nulls) → record (camelCase, empty optional fields left out). */
export function fromRow<T>(row: Row): T {
  const out: Row = {};
  for (const [k, v] of Object.entries(row)) if (v !== null && v !== undefined) out[toCamel(k)] = v;
  return out as T;
}

/** Like fromRow, but a null becomes `undefined` instead of disappearing (for merging a change). */
function fromChange(row: Row): Row {
  const out: Row = {};
  for (const [k, v] of Object.entries(row)) out[toCamel(k)] = v === null ? undefined : v;
  return out;
}

/** Fields the database fills in itself. */
const DB_OWNED = new Set(['id', 'createdAt', 'createdBy', 'updatedAt']);

/** Record fields → columns. `undefined` clears a column. */
function toRow(data: object): Row {
  const out: Row = {};
  for (const [k, v] of Object.entries(data)) if (!DB_OWNED.has(k)) out[toSnake(k)] = v === undefined ? null : v;
  return out;
}

// ── Record numbers ────────────────────────────────────────────

const issued = new Map<string, number>();

/** The last number the database issued per prefix (Amx-C, Amx-INV, Amx-E, …). */
export const counters = {
  async load() {
    const { data, error } = await supabase.from('counters').select('prefix, last_value');
    if (error) throw toAppError(error);
    issued.clear();
    for (const r of data) issued.set(r.prefix as string, r.last_value as number);
  },
  apply(change: Change) {
    const row = change.new as { prefix?: string; last_value?: number };
    if (row?.prefix) issued.set(row.prefix, row.last_value ?? 0);
  },
  reset() {
    issued.clear();
  },
};

const numberIn = (prefix: string, id: string) => (id.startsWith(`${prefix}-`) ? Number(id.slice(prefix.length + 1)) || 0 : 0);

/**
 * The id the next record with this prefix should receive, e.g. "Amx-C-004".
 * A preview: the database issues the real one when the record is saved.
 */
export function peekNext(prefix: string, ids: Iterable<string>) {
  let highest = issued.get(prefix) ?? 0;
  for (const id of ids) highest = Math.max(highest, numberIn(prefix, id));
  return `${prefix}-${String(highest + 1).padStart(3, '0')}`;
}

/** The number a running series ("AMX/ID/", "V-") should give next, e.g. "V-044". A preview. */
export function peekNumber(series: string, ids: Iterable<string>) {
  let highest = 0;
  for (const id of ids) {
    const upper = id.toUpperCase();
    const n = upper.startsWith(series) ? upper.slice(series.length) : '';
    if (/^\d{1,9}$/.test(n)) highest = Math.max(highest, Number(n));
  }
  return `${series}${String(Math.max(highest, issued.get(series) ?? 0) + 1).padStart(3, '0')}`;
}

/** "2026-27" for any date from 1 April 2026 to 31 March 2027 (yyyy-mm-dd). */
export function financialYear(date: string) {
  const year = Number(date.slice(0, 4)) - (Number(date.slice(5, 7)) < 4 ? 1 : 0);
  return `${year}-${String((year + 1) % 100).padStart(2, '0')}`;
}

/** The stock ID the next purchase of that date should receive, e.g. "AMX/ST/001/26-27". */
export function peekStockId(date: string, ids: Iterable<string>) {
  const year = financialYear(date).slice(2);
  let highest = issued.get(`AMX/ST/${year}`) ?? 0;
  for (const id of ids) {
    const n = /^AMX\/ST\/(\d+)\/(\d\d-\d\d)$/.exec(id);
    if (n && n[2] === year) highest = Math.max(highest, Number(n[1]));
  }
  return `AMX/ST/${String(highest + 1).padStart(3, '0')}/${year}`;
}

/**
 * The number the next sale document of that date should receive, e.g.
 * "AMX/QO/001/2026-27". Sale invoices have no series code and a short year,
 * "AMX/001/26-27". Each series restarts every financial year.
 */
export function peekSeries(series: string, date: string, ids: Iterable<string>, shortYear = false) {
  const year = shortYear ? financialYear(date).slice(2) : financialYear(date);
  const prefix = series ? `AMX/${series}/` : 'AMX/';
  let highest = issued.get(`${prefix}${year}`) ?? 0;
  for (const id of ids) {
    if (id.startsWith(prefix) && id.endsWith(`/${year}`)) highest = Math.max(highest, Number(id.slice(prefix.length, -year.length - 1)) || 0);
  }
  return `${prefix}${String(highest + 1).padStart(3, '0')}/${year}`;
}

// ── Collections ───────────────────────────────────────────────

type Listener = () => void;
type NewRecord<T extends Stamped> = Omit<T, 'id' | 'createdAt' | 'updatedAt'>;

export interface Collection<T extends Stamped> {
  list(): T[];
  get(id: string): T | undefined;
  /**
   * Saves a new record. The database issues the id from the prefix, unless
   * `opts.id` is given (a number typed by hand); a taken id throws
   * DuplicateIdError. Ids are compared without regard to case or spaces.
   */
  create(data: NewRecord<T>, opts?: { id?: string }): Promise<T>;
  /** True if a record already uses this id (case and spaces ignored). */
  hasId(id: string): boolean;
  update(id: string, patch: Partial<Omit<T, 'id' | 'createdAt'>>): Promise<T>;
  remove(id: string): Promise<void>;
  /** The id the next created record should receive, e.g. "Amx-C-004". */
  peekNextId(): string;
  subscribe(listener: Listener): () => void;
}

/** What the workspace loader needs from a store. */
export interface Syncable {
  readonly table: string;
  load(): Promise<void>;
  apply(change: Change): void;
  reset(): void;
}

const PAGE = 1000; // the API returns at most 1000 rows per request

export function createCollection<T extends Stamped>(opts: {
  table: string;
  /** Id prefix the database numbers records with; omitted when ids are typed by hand. */
  prefix?: string;
  /** Shown when a delete is refused because other records use this one. */
  inUse?: string;
}): Collection<T> & Syncable {
  const { table, prefix } = opts;
  const listeners = new Set<Listener>();
  let cache: T[] = [];
  // Live changes that arrive during a load are applied after it.
  let queued: Change[] | null = null;

  const commit = (next: T[]) => {
    cache = next;
    listeners.forEach((l) => l());
  };
  const norm = (id: string) => id.trim().toLowerCase();
  const hasId = (id: string) => cache.some((r) => norm(r.id) === norm(id));

  function put(record: T, merge = false) {
    const i = cache.findIndex((r) => r.id === record.id);
    if (i === -1) commit([...cache, record]);
    else commit(cache.map((r, j) => (j === i ? (merge ? { ...r, ...record } : record) : r)));
  }

  function drop(id: string) {
    if (cache.some((r) => r.id === id)) commit(cache.filter((r) => r.id !== id));
  }

  function applyNow(change: Change) {
    if (change.eventType === 'DELETE') {
      const id = (change.old as Row).id;
      if (typeof id === 'string') drop(id);
    } else if (change.eventType === 'UPDATE') {
      // merge: a change may leave out large values that didn't change
      put(fromChange(change.new) as T, true);
    } else {
      put(fromRow<T>(change.new));
    }
  }

  return {
    table,
    list: () => cache,
    get: (id) => cache.find((r) => r.id === id),
    hasId,
    peekNextId: () => (prefix ? peekNext(prefix, cache.map((r) => r.id)) : ''),

    async create(data, createOpts) {
      const row = toRow(data);
      const manual = createOpts?.id?.trim();
      if (manual) {
        if (hasId(manual)) throw new DuplicateIdError(manual);
        row.id = manual;
      }
      const { data: saved, error } = await supabase.from(table).insert(row).select().single();
      if (error) throw toAppError(error, { id: manual });
      const record = fromRow<T>(saved);
      put(record);
      return record;
    },

    async update(id, patch) {
      const { data: saved, error } = await supabase.from(table).update(toRow(patch)).eq('id', id).select().single();
      if (error) throw toAppError(error);
      const record = fromRow<T>(saved);
      put(record);
      return record;
    },

    async remove(id) {
      const { data: gone, error } = await supabase.from(table).delete().eq('id', id).select('id');
      if (error) throw toAppError(error, { inUse: opts.inUse });
      if (!gone?.length) throw new PermissionError();
      drop(id);
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    async load() {
      queued = [];
      try {
        const rows: T[] = [];
        for (let from = 0; ; from += PAGE) {
          const { data, error } = await supabase
            .from(table)
            .select('*')
            .order('created_at')
            .order('id')
            .range(from, from + PAGE - 1);
          if (error) throw toAppError(error);
          for (const r of data) rows.push(fromRow<T>(r));
          if (data.length < PAGE) break;
        }
        const late = queued;
        queued = null;
        commit(rows);
        late.forEach(applyNow);
      } catch (err) {
        queued = null;
        throw err;
      }
    },

    apply(change) {
      if (queued) queued.push(change);
      else applyNow(change);
    },

    reset() {
      queued = null;
      if (cache.length) commit([]);
    },
  };
}

/** Live list of a collection's records. */
export function useCollection<T extends Stamped>(collection: Collection<T>): T[] {
  return useSyncExternalStore(collection.subscribe, collection.list, collection.list);
}
