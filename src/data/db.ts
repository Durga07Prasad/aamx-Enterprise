import { useSyncExternalStore } from 'react';
import type { Stamped } from './types';

/*
 * A tiny local data store (browser localStorage) behind a repository
 * interface. Replace `createCollection` with API calls when a backend
 * exists — pages only use list/get/create/update/remove/peekNextId.
 * As with auth, permissions must be enforced by that backend.
 */

export class StorageFullError extends Error {
  constructor() {
    super('Browser storage is full. Remove large bill images or old records and try again.');
    this.name = 'StorageFullError';
  }
}

/** A record with that id already exists (ids typed by hand, e.g. voucher numbers). */
export class DuplicateIdError extends Error {
  constructor(id: string) {
    super(`${id} is already used. Enter a different number.`);
    this.name = 'DuplicateIdError';
  }
}

type Listener = () => void;
type NewRecord<T extends Stamped> = Omit<T, 'id' | 'createdAt' | 'updatedAt'>;

export interface Collection<T extends Stamped> {
  list(): T[];
  get(id: string): T | undefined;
  /**
   * Adds a record. The id is generated from the prefix unless `opts.id` is
   * given (e.g. a voucher number typed by hand); a taken id throws
   * DuplicateIdError. Ids are compared without regard to case or spaces.
   */
  create(data: NewRecord<T>, opts?: { id?: string }): T;
  /** True if a record already uses this id (case and spaces ignored). */
  hasId(id: string): boolean;
  update(id: string, patch: Partial<Omit<T, 'id' | 'createdAt'>>): T;
  remove(id: string): void;
  /** The id the next created record will receive, e.g. "Amx-C-004". */
  peekNextId(): string;
  subscribe(listener: Listener): () => void;
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    if (err instanceof DOMException && (err.name === 'QuotaExceededError' || err.code === 22)) {
      throw new StorageFullError();
    }
    throw err;
  }
}

export function createCollection<T extends Stamped>(opts: {
  key: string;
  prefix: string;
  seed?: () => T[];
}): Collection<T> {
  const storageKey = `aamwala:${opts.key}`;
  const seqKey = `${storageKey}:seq`;
  const listeners = new Set<Listener>();

  const numberOf = (id: string) => Number(id.slice(opts.prefix.length + 1)) || 0;

  function load(): T[] {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) return JSON.parse(raw) as T[];
    } catch {
      /* fall through to seed */
    }
    const seeded = opts.seed?.() ?? [];
    try {
      write(storageKey, seeded);
    } catch {
      /* ignore — the app still works in memory */
    }
    return seeded;
  }

  let cache = load();

  function commit(next: T[]) {
    write(storageKey, next);
    cache = next;
    listeners.forEach((l) => l());
  }

  function lastNumber() {
    const stored = Number(localStorage.getItem(seqKey));
    const highest = cache.reduce((max, r) => Math.max(max, numberOf(r.id)), 0);
    return Math.max(Number.isFinite(stored) ? stored : 0, highest);
  }

  const format = (n: number) => `${opts.prefix}-${String(n).padStart(3, '0')}`;
  const norm = (id: string) => id.trim().toLowerCase();
  const hasId = (id: string) => cache.some((r) => norm(r.id) === norm(id));

  // Keep tabs in sync.
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (e) => {
      if (e.key === storageKey) {
        cache = load();
        listeners.forEach((l) => l());
      }
    });
  }

  return {
    list: () => cache,
    get: (id) => cache.find((r) => r.id === id),
    peekNextId: () => format(lastNumber() + 1),
    hasId,
    create(data, createOpts) {
      const manual = createOpts?.id?.trim();
      if (manual) {
        if (hasId(manual)) throw new DuplicateIdError(manual);
        const record = { ...data, id: manual, createdAt: new Date().toISOString() } as T;
        commit([...cache, record]);
        return record;
      }
      const n = lastNumber() + 1;
      const record = { ...data, id: format(n), createdAt: new Date().toISOString() } as T;
      commit([...cache, record]);
      localStorage.setItem(seqKey, String(n));
      return record;
    },
    update(id, patch) {
      const existing = cache.find((r) => r.id === id);
      if (!existing) throw new Error(`Record ${id} not found`);
      const updated = { ...existing, ...patch, id, updatedAt: new Date().toISOString() } as T;
      commit(cache.map((r) => (r.id === id ? updated : r)));
      return updated;
    },
    remove(id) {
      // Bump the sequence so a deleted id is never reused.
      localStorage.setItem(seqKey, String(lastNumber()));
      commit(cache.filter((r) => r.id !== id));
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** Live list of a collection's records. */
export function useCollection<T extends Stamped>(collection: Collection<T>): T[] {
  return useSyncExternalStore(collection.subscribe, collection.list, collection.list);
}

// ── Single-value settings store ───────────────────────────────
export function createSetting<T>(key: string, fallback: T) {
  const storageKey = `aamwala:${key}`;
  const listeners = new Set<Listener>();
  let cache: T = (() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? ({ ...fallback, ...(JSON.parse(raw) as T) } as T) : fallback;
    } catch {
      return fallback;
    }
  })();
  return {
    get: () => cache,
    set(next: T) {
      write(storageKey, next);
      cache = next;
      listeners.forEach((l) => l());
    },
    subscribe(listener: Listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export function useSetting<T>(setting: ReturnType<typeof createSetting<T>>): T {
  return useSyncExternalStore(setting.subscribe, setting.get, setting.get);
}
