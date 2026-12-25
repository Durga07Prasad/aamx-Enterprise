import type { Role } from './roles';
import { MOCK_ACCOUNTS } from './mockAccounts';
import { hashPassword, randomToken, type Credential } from './passwordHash';

/*
 * DEVELOPMENT ONLY — the account registry behind the mock auth service.
 *
 * Accounts live in this browser's localStorage, so a request made on one
 * device is only visible to a Super Admin using the same browser. The real
 * backend must own this table; see "Connecting a real backend" in README.md.
 */

/**
 * Account lifecycle:
 *
 *   register ─▶ pending ─┬─ approve ─▶ approved ◀─ restore ─┐
 *                        │                 └── disable ─▶ disabled
 *                        └─ reject ──▶ rejected ── approve ─▶ approved
 *
 * Only `approved` accounts can sign in.
 */
export type AccountStatus = 'pending' | 'approved' | 'rejected' | 'disabled';

export interface Account {
  id: string;
  /** Issued on approval ("Amx-E-004"); empty while the request is pending or rejected. */
  employeeId: string;
  name: string;
  email: string;
  mobile: string;
  /** The role the account has (or will have, once approved). */
  role: Role;
  /** The role the person asked for when registering. */
  requestedRole: Role;
  status: AccountStatus;
  requestedAt: string;
  /** Last approve / reject / disable / restore decision. */
  reviewedAt?: string;
  /** Employee ID of the Super Admin who made that decision. */
  reviewedBy?: string;
  /** Rejection reason, shown to the applicant when they try to sign in. */
  reviewNote?: string;
  credential: Credential;
}

/** An account without its credential: the only shape that leaves the auth layer. */
export type AccountSummary = Omit<Account, 'credential'>;

const STORAGE_KEY = 'aamwala:accounts';
/** Profile edits saved by the earlier version of the mock (merged in once, then removed). */
const LEGACY_PROFILE_KEY = 'aamwala:profiles';
const EMPLOYEE_PREFIX = 'Amx-E';

type Listener = () => void;

function seed(): Account[] {
  let legacy: Record<string, Partial<Pick<Account, 'name' | 'mobile'>>> = {};
  try {
    legacy = JSON.parse(localStorage.getItem(LEGACY_PROFILE_KEY) ?? '{}');
  } catch {
    /* ignore a corrupt value */
  }
  const now = new Date().toISOString();
  return MOCK_ACCOUNTS.map(({ password, ...a }) => ({
    ...a,
    ...legacy[a.id],
    requestedRole: a.role,
    status: 'approved' as const,
    requestedAt: now,
    credential: hashPassword(password),
  }));
}

function load(): Account[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Account[];
  } catch {
    /* fall through to seed */
  }
  const seeded = seed();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
    localStorage.removeItem(LEGACY_PROFILE_KEY);
  } catch {
    /* storage unavailable: work in memory */
  }
  return seeded;
}

const strip = ({ credential: _credential, ...summary }: Account): AccountSummary => summary;

let cache: Account[] = load();
let summaries: AccountSummary[] = cache.map(strip);
const listeners = new Set<Listener>();

function commit(next: Account[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  cache = next;
  summaries = next.map(strip);
  listeners.forEach((l) => l());
}

// Keep other tabs in step (e.g. a Super Admin approving in one tab).
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) {
      cache = load();
      summaries = cache.map(strip);
      listeners.forEach((l) => l());
    }
  });
}

const normalizeEmail = (email: string) => email.trim().toLowerCase();

export const accountStore = {
  /** Stable array (same reference until something changes) for useSyncExternalStore. */
  summaries: () => summaries,
  get: (id: string) => cache.find((a) => a.id === id),
  findByEmail: (email: string) => cache.find((a) => normalizeEmail(a.email) === normalizeEmail(email)),

  insert(data: Omit<Account, 'id'>): Account {
    const account: Account = { ...data, id: `usr_${randomToken(6)}`, email: normalizeEmail(data.email) };
    commit([...cache, account]);
    return account;
  },

  update(id: string, patch: Partial<Omit<Account, 'id'>>): Account {
    const existing = cache.find((a) => a.id === id);
    if (!existing) throw new Error(`Account ${id} not found`);
    const updated = { ...existing, ...patch, id };
    commit(cache.map((a) => (a.id === id ? updated : a)));
    return updated;
  },

  remove(id: string) {
    commit(cache.filter((a) => a.id !== id));
  },

  /**
   * The next employee ID. IDs are never reused: disabled accounts keep theirs,
   * and only approved accounts ever receive one.
   */
  nextEmployeeId(): string {
    const highest = cache.reduce((max, a) => {
      const n = a.employeeId.startsWith(`${EMPLOYEE_PREFIX}-`) ? Number(a.employeeId.slice(EMPLOYEE_PREFIX.length + 1)) : 0;
      return Number.isFinite(n) ? Math.max(max, n) : max;
    }, 0);
    return `${EMPLOYEE_PREFIX}-${String(highest + 1).padStart(3, '0')}`;
  },

  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
