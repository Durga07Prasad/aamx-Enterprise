import type { Role } from './roles';
import { passwordCheckClient, setRememberSession, supabase } from '../lib/supabase';
import { fromRow, isNetworkError, peekNext, type Change } from '../data/db';

/*
 * ──────────────────────────────────────────────────────────────────────────
 *  SECURITY NOTE
 *  Passwords and sessions are handled by Supabase Auth. Roles, approval
 *  status and every read or write are checked in the database: row level
 *  security and the account functions in supabase/migrations. The checks in
 *  this file and in the route guards only decide what the UI shows.
 * ──────────────────────────────────────────────────────────────────────────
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

/** An account or access request (a row of `profiles`). */
export interface AccountSummary {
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
  /** When their app last reported in; cleared when they log out. */
  lastSeenAt?: string;
}

export interface User {
  id: string;
  employeeId: string;
  name: string;
  email: string;
  mobile: string;
  role: Role;
}

export interface LoginInput {
  email: string;
  password: string;
  remember: boolean;
}

/** Roles the Super Admin can give a new account. Super Admin accounts are never self-registered. */
export type RequestableRole = Exclude<Role, 'super_admin'>;
export const REQUESTABLE_ROLES: RequestableRole[] = ['admin', 'user'];

export interface RegisterInput {
  name: string;
  email: string;
  mobile: string;
  password: string;
}

export type StaffMember = Pick<User, 'employeeId' | 'name' | 'role'>;

export interface AuthService {
  /** Resolves once a saved session has been checked. Render nothing that needs the user before this. */
  ready(): Promise<void>;
  login(input: LoginInput): Promise<User>;
  logout(): Promise<void>;
  getCurrentUser(): User | null;
  /** True when this is the signed-in person's own password. */
  confirmPassword(password: string): Promise<boolean>;
  updateProfile(patch: Pick<User, 'name' | 'mobile'>): Promise<User>;
  /** Approved, active staff only. */
  listStaff(): StaffMember[];

  /** Files a new account request. The account cannot sign in until a Super Admin approves it. */
  register(input: RegisterInput): Promise<void>;

  /** Loads staff names, and every account for a Super Admin (called by the workspace loader). */
  loadDirectory(): Promise<void>;
  /** Applies a live change to a profile (from the workspace's Realtime channel). */
  applyProfileChange(change: Change): void;

  // ── Super Admin only ────────────────────────────────────────────────
  /** Every account and request (empty for anyone but a Super Admin). Stable between changes. */
  listAccounts(): AccountSummary[];
  /** Whether the account is signed in right now (Active rather than Inactive). */
  isOnline(account: AccountSummary): boolean;
  /** Notifies when the signed-in user or any account changes. */
  subscribeAccounts(listener: () => void): () => void;
  /** The employee ID the next approval should issue. */
  peekNextEmployeeId(): string;
  /** pending | rejected → approved, with the final role. Issues an employee ID. */
  approveAccount(id: string, role: RequestableRole): Promise<AccountSummary>;
  /** Switches an approved account between Admin and User. */
  changeRole(id: string, role: RequestableRole): Promise<AccountSummary>;
  /** pending → rejected. The reason is shown to the applicant at sign-in. */
  rejectAccount(id: string, reason: string): Promise<AccountSummary>;
  /** approved → disabled. Their access stops at once; their records stay. */
  disableAccount(id: string): Promise<AccountSummary>;
  /** disabled → approved. */
  restoreAccount(id: string): Promise<AccountSummary>;
  /** Removes a pending or rejected request for good. */
  deleteRequest(id: string): Promise<void>;
}

export type AuthErrorCode =
  /** Wrong email, password or role. One code for all three so it reveals nothing. */
  | 'invalid'
  /** Correct details, but the account is waiting for approval. */
  | 'pending'
  /** Correct details, but the request was rejected (`detail` holds the reason). */
  | 'rejected'
  /** Correct details, but a Super Admin has disabled the account. */
  | 'disabled'
  /** Registration: the email already has an account or request. */
  | 'email_taken'
  /** Registration: the input failed validation (`detail` says why). */
  | 'validation'
  /** The signed-in user may not do this, or the account is in the wrong state. */
  | 'forbidden'
  /** The server can't be reached or is refusing for now (`detail` says why). */
  | 'unavailable';

export class AuthError extends Error {
  constructor(
    readonly code: AuthErrorCode,
    readonly detail?: string,
  ) {
    super(detail ? `${code}: ${detail}` : code);
    this.name = 'AuthError';
  }
}

// ── Shared validation (Supabase Auth repeats the password rules) ───────

export const PASSWORD_RULES: { id: string; label: string; test: (pw: string) => boolean }[] = [
  { id: 'length', label: 'At least 8 characters', test: (pw) => pw.length >= 8 },
  { id: 'upper', label: 'An uppercase letter', test: (pw) => /[A-Z]/.test(pw) },
  { id: 'lower', label: 'A lowercase letter', test: (pw) => /[a-z]/.test(pw) },
  { id: 'number', label: 'A number', test: (pw) => /\d/.test(pw) },
];

export const isStrongPassword = (pw: string) => PASSWORD_RULES.every((r) => r.test(pw));

// ────────────────────────────────────────────────────────────────────────

/** How often a signed-in app reports in. */
const BEAT_MS = 60_000;
/** Silent for this long means inactive (browsers slow down hidden tabs). */
const AWAY_MS = 150_000;

const EMPTY: AccountSummary[] = [];
const OFFLINE = 'Can’t reach the server. Check your internet connection and try again.';

interface ApiError {
  message?: string;
  code?: string;
  status?: number;
}

/** A sign-in or sign-up failure that isn't about the details typed. */
function unavailable(error: unknown): AuthError {
  const e = (error ?? {}) as ApiError;
  if (e.status === 429 || e.code === 'over_request_rate_limit') {
    return new AuthError('unavailable', 'Too many attempts. Wait a few minutes and try again.');
  }
  if (!e.status || isNetworkError(e.message)) return new AuthError('unavailable', OFFLINE);
  return new AuthError('unavailable', 'Sign-in isn’t available right now. Please try again shortly.');
}

// The account functions raise these with a message written for the Super Admin.
const EXPLAINED_CODES = new Set(['42501', 'P0002', '55000', '22023']);

function rpcFailure(error: ApiError): AuthError {
  if (isNetworkError(error.message)) return new AuthError('unavailable', OFFLINE);
  return new AuthError('forbidden', EXPLAINED_CODES.has(error.code ?? '') ? error.message : 'Please try again.');
}

function toSummary(row: Record<string, unknown>): AccountSummary {
  const a = fromRow<AccountSummary>(row);
  return { ...a, employeeId: a.employeeId ?? '' };
}

const toUser = ({ id, employeeId, name, email, mobile, role }: AccountSummary): User => ({
  id,
  employeeId,
  name,
  email,
  mobile,
  role,
});

const staffFrom = (accounts: AccountSummary[]): StaffMember[] =>
  accounts
    .filter((a) => a.status === 'approved' && a.employeeId)
    .sort((a, b) => a.employeeId.localeCompare(b.employeeId))
    .map(({ employeeId, name, role }) => ({ employeeId, name, role }));

class SupabaseAuthService implements AuthService {
  private user: User | null = null;
  private accounts: AccountSummary[] = EMPTY;
  private staff: StaffMember[] = [];
  private readonly listeners = new Set<() => void>();
  private readonly restored: Promise<void>;
  private beat: number | undefined;
  /** Server clock minus this device's clock, in milliseconds. */
  private clockSkew = 0;

  constructor() {
    this.restored = this.restore();
    // A tab brought back to the front reports at once.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.user) void this.reportPresence(true);
    });
    // Signed out here, in another tab, or because the session was revoked.
    supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') this.clear();
    });
  }

  private emit() {
    this.listeners.forEach((l) => l());
  }

  private async reportPresence(online: boolean) {
    const { data, error } = await supabase.rpc('set_presence', { p_online: online });
    if (!error && data) this.clockSkew = Date.parse(data as string) - Date.now();
  }

  private startPresence() {
    this.stopPresence();
    void this.reportPresence(true);
    this.beat = window.setInterval(() => void this.reportPresence(true), BEAT_MS);
  }

  private stopPresence() {
    window.clearInterval(this.beat);
    this.beat = undefined;
  }

  private clear() {
    this.stopPresence();
    if (!this.user && this.accounts === EMPTY && !this.staff.length) return;
    this.user = null;
    this.accounts = EMPTY;
    this.staff = [];
    this.emit();
  }

  private async endSession() {
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
  }

  private async fetchProfile(id: string): Promise<AccountSummary | null> {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return data ? toSummary(data) : null;
  }

  /** Picks up a saved session, if its account is still approved. */
  private async restore() {
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) return;
      const profile = await this.fetchProfile(data.session.user.id);
      if (profile?.status === 'approved') {
        this.user = toUser(profile);
        this.startPresence();
      } else if (profile) await this.endSession();
    } catch {
      // Offline or the server is down: show the sign-in page. The saved session is kept.
    }
  }

  private isSuperAdmin() {
    return this.user?.role === 'super_admin';
  }

  private requireSuperAdmin() {
    if (!this.isSuperAdmin()) throw new AuthError('forbidden', 'Only the Super Admin can manage accounts.');
  }

  private upsertAccount(account: AccountSummary) {
    if (!this.isSuperAdmin()) return;
    const i = this.accounts.findIndex((a) => a.id === account.id);
    this.accounts = i === -1 ? [...this.accounts, account] : this.accounts.map((a, j) => (j === i ? account : a));
    this.staff = staffFrom(this.accounts);
  }

  ready() {
    return this.restored;
  }

  // ── Session ───────────────────────────────────────────────────────────

  async login({ email, password, remember }: LoginInput): Promise<User> {
    setRememberSession(remember);
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error) {
      // One generic error for an unknown email or a wrong password.
      if (error.code === 'invalid_credentials' || error.status === 400) throw new AuthError('invalid');
      throw unavailable(error);
    }

    let profile: AccountSummary | null;
    try {
      profile = await this.fetchProfile(data.user.id);
    } catch (err) {
      await this.endSession();
      throw unavailable(err);
    }
    // The account's own role decides which pages open.
    if (!profile) {
      await this.endSession();
      throw new AuthError('invalid');
    }
    // The approval status is only revealed to someone who proved the password.
    if (profile.status !== 'approved') {
      await this.endSession();
      throw new AuthError(profile.status, profile.status === 'rejected' ? profile.reviewNote : undefined);
    }
    this.user = toUser(profile);
    this.startPresence();
    return this.user;
  }

  async confirmPassword(password: string) {
    if (!this.user) return false;
    const check = passwordCheckClient();
    const { error } = await check.auth.signInWithPassword({ email: this.user.email, password });
    if (error) {
      if (error.code === 'invalid_credentials' || error.status === 400) return false;
      throw unavailable(error);
    }
    // ends only the session this check made
    await check.auth.signOut({ scope: 'local' });
    return true;
  }

  async logout() {
    this.stopPresence();
    // while still signed in, so the Super Admin sees "Inactive" straight away
    if (this.user) await this.reportPresence(false);
    await this.endSession();
    this.clear();
  }

  /** Null when signed out, or when the account has since been disabled or removed. */
  getCurrentUser(): User | null {
    return this.user;
  }

  async updateProfile(patch: Pick<User, 'name' | 'mobile'>): Promise<User> {
    if (!this.user) throw new AuthError('forbidden', 'Not signed in');
    const { data, error } = await supabase.rpc('update_my_profile', { p_name: patch.name, p_mobile: patch.mobile });
    if (error) throw rpcFailure(error);
    const account = toSummary(data);
    this.user = toUser(account);
    this.upsertAccount(account);
    this.emit();
    return this.user;
  }

  listStaff(): StaffMember[] {
    return this.staff;
  }

  // ── Registration ──────────────────────────────────────────────────────

  async register(input: RegisterInput): Promise<void> {
    const name = input.name.trim();
    const email = input.email.trim().toLowerCase();
    const mobile = input.mobile.trim();
    if (!name || !email || !mobile) throw new AuthError('validation', 'Fill in every field.');
    if (!isStrongPassword(input.password)) throw new AuthError('validation', 'Choose a stronger password.');

    // With email confirmation off, signing up also signs the person in. A
    // pending account can't use the app, so that session stays in this tab
    // and is ended straight away. The database files the request as pending.
    setRememberSession(false);
    const { data, error } = await supabase.auth.signUp({
      email,
      password: input.password,
      options: { data: { name, mobile } },
    });
    if (error) {
      if (error.code === 'user_already_exists' || error.code === 'email_exists') throw new AuthError('email_taken');
      if (error.code === 'weak_password') throw new AuthError('validation', 'Choose a stronger password.');
      if (error.code === 'email_address_invalid') throw new AuthError('validation', 'Enter a valid email address.');
      if (error.code === 'signup_disabled') {
        throw new AuthError('validation', 'New account requests are closed. Contact your Super Admin.');
      }
      throw unavailable(error);
    }
    if (data.session) await this.endSession();
  }

  // ── Directory ─────────────────────────────────────────────────────────

  async loadDirectory() {
    if (!this.user) return;
    if (this.isSuperAdmin()) {
      const { data, error } = await supabase.from('profiles').select('*').order('requested_at');
      if (error) throw error;
      this.accounts = data.map(toSummary);
      this.staff = staffFrom(this.accounts);
    } else {
      const { data, error } = await supabase.rpc('list_staff');
      if (error) throw error;
      this.staff = ((data ?? []) as { employee_id: string; name: string; role: Role }[]).map((r) => ({
        employeeId: r.employee_id,
        name: r.name,
        role: r.role,
      }));
    }
    this.emit();
  }

  applyProfileChange(change: Change) {
    if (change.eventType === 'DELETE') {
      const id = (change.old as { id?: string }).id;
      if (id && this.isSuperAdmin()) {
        this.accounts = this.accounts.filter((a) => a.id !== id);
        this.staff = staffFrom(this.accounts);
      }
    } else {
      const account = toSummary(change.new);
      if (account.id === this.user?.id && account.status !== 'approved') {
        // Disabled by the Super Admin: sign out here at once.
        void this.endSession();
        this.clear();
        return;
      }
      if (account.id === this.user?.id) this.user = toUser(account);
      this.upsertAccount(account);
    }
    this.emit();
  }

  // ── Super Admin ───────────────────────────────────────────────────────

  listAccounts(): AccountSummary[] {
    return this.isSuperAdmin() ? this.accounts : EMPTY;
  }

  isOnline(account: AccountSummary) {
    if (account.id === this.user?.id) return true;
    return !!account.lastSeenAt && Date.now() + this.clockSkew - Date.parse(account.lastSeenAt) < AWAY_MS;
  }

  subscribeAccounts(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  peekNextEmployeeId() {
    return peekNext(
      'Amx-E',
      this.accounts.map((a) => a.employeeId),
    );
  }

  /** Runs one of the database's account functions and applies the result. */
  private async review(fn: string, args: Record<string, unknown>): Promise<AccountSummary> {
    this.requireSuperAdmin();
    const { data, error } = await supabase.rpc(fn, args);
    if (error) throw rpcFailure(error);
    const account = toSummary(data);
    this.upsertAccount(account);
    this.emit();
    return account;
  }

  async approveAccount(id: string, role: RequestableRole): Promise<AccountSummary> {
    if (!REQUESTABLE_ROLES.includes(role)) throw new AuthError('forbidden', 'Approve as Admin or User.');
    return this.review('approve_account', { p_id: id, p_role: role });
  }

  async changeRole(id: string, role: RequestableRole): Promise<AccountSummary> {
    if (!REQUESTABLE_ROLES.includes(role)) throw new AuthError('forbidden', 'Choose Admin or User.');
    return this.review('set_account_role', { p_id: id, p_role: role });
  }

  async rejectAccount(id: string, reason: string): Promise<AccountSummary> {
    return this.review('reject_account', { p_id: id, p_reason: reason });
  }

  async disableAccount(id: string): Promise<AccountSummary> {
    if (id === this.user?.id) throw new AuthError('forbidden', 'You can’t disable your own account.');
    return this.review('disable_account', { p_id: id });
  }

  async restoreAccount(id: string): Promise<AccountSummary> {
    return this.review('restore_account', { p_id: id });
  }

  async deleteRequest(id: string): Promise<void> {
    this.requireSuperAdmin();
    const { error } = await supabase.rpc('delete_request', { p_id: id });
    if (error) throw rpcFailure(error);
    this.accounts = this.accounts.filter((a) => a.id !== id);
    this.emit();
  }
}

export const authService: AuthService = new SupabaseAuthService();
