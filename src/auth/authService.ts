import type { Role } from './roles';
import { accountStore, type Account, type AccountStatus, type AccountSummary } from './accountStore';
import { hashPassword, verifyPassword } from './passwordHash';

export type { AccountStatus, AccountSummary };

/*
 * ──────────────────────────────────────────────────────────────────────────
 *  SECURITY NOTE
 *  Everything in this file runs in the browser, so it can be read and
 *  changed by anyone using the app. Role and approval checks here (and in
 *  the route guards) only decide what the UI shows. The server MUST verify
 *  the session, the user's role and the account's approval status on every
 *  request before reading or writing data.
 * ──────────────────────────────────────────────────────────────────────────
 */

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
  role: Role;
  remember: boolean;
}

/** Roles anyone may request. Super Admin accounts are never self-registered. */
export type RequestableRole = Exclude<Role, 'super_admin'>;
export const REQUESTABLE_ROLES: RequestableRole[] = ['admin', 'user'];

export interface RegisterInput {
  name: string;
  email: string;
  mobile: string;
  role: RequestableRole;
  password: string;
}

export type StaffMember = Pick<User, 'employeeId' | 'name' | 'role'>;

/** Swap MockAuthService for an HTTP implementation of this interface. */
export interface AuthService {
  login(input: LoginInput): Promise<User>;
  logout(): Promise<void>;
  getCurrentUser(): User | null;
  updateProfile(patch: Pick<User, 'name' | 'mobile'>): Promise<User>;
  /** Approved, active staff only. */
  listStaff(): StaffMember[];

  /** Files a new account request. The account cannot sign in until a Super Admin approves it. */
  register(input: RegisterInput): Promise<void>;

  // ── Super Admin only ────────────────────────────────────────────────
  /** Every account and request (empty for anyone but a Super Admin). Stable between changes. */
  listAccounts(): AccountSummary[];
  /** Notifies when any account changes. */
  subscribeAccounts(listener: () => void): () => void;
  /** The employee ID the next approval will issue. */
  peekNextEmployeeId(): string;
  /** pending | rejected → approved, with the final role. Issues an employee ID. */
  approveAccount(id: string, role: RequestableRole): Promise<AccountSummary>;
  /** pending → rejected. The reason is shown to the applicant at sign-in. */
  rejectAccount(id: string, reason: string): Promise<AccountSummary>;
  /** approved → disabled. Signs the person out everywhere. */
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
  | 'forbidden';

export class AuthError extends Error {
  constructor(
    readonly code: AuthErrorCode,
    readonly detail?: string,
  ) {
    super(detail ? `${code}: ${detail}` : code);
    this.name = 'AuthError';
  }
}

// ── Shared validation (the server must repeat these checks) ────────────

export const PASSWORD_RULES: { id: string; label: string; test: (pw: string) => boolean }[] = [
  { id: 'length', label: 'At least 8 characters', test: (pw) => pw.length >= 8 },
  { id: 'upper', label: 'An uppercase letter', test: (pw) => /[A-Z]/.test(pw) },
  { id: 'lower', label: 'A lowercase letter', test: (pw) => /[a-z]/.test(pw) },
  { id: 'number', label: 'A number', test: (pw) => /\d/.test(pw) },
];

export const isStrongPassword = (pw: string) => PASSWORD_RULES.every((r) => r.test(pw));

// ────────────────────────────────────────────────────────────────────────

const SESSION_KEY = 'aamwala:session';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const EMPTY: AccountSummary[] = [];

class MockAuthService implements AuthService {
  private toUser(account: Account | undefined): User | null {
    if (!account || account.status !== 'approved') return null;
    const { id, employeeId, name, email, mobile, role } = account;
    return { id, employeeId, name, email, mobile, role };
  }

  private readSession(): { userId: string } | null {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY) ?? localStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as { userId: string }) : null;
    } catch {
      return null;
    }
  }

  /** Throws unless a Super Admin is signed in. */
  private requireSuperAdmin(): User {
    const me = this.getCurrentUser();
    if (!me || me.role !== 'super_admin') throw new AuthError('forbidden', 'Only the Super Admin can manage accounts.');
    return me;
  }

  /** Loads an account and checks it is in one of the allowed states. */
  private target(id: string, allowed: AccountStatus[]): Account {
    const account = accountStore.get(id);
    if (!account) throw new AuthError('forbidden', 'That account no longer exists.');
    if (!allowed.includes(account.status)) {
      throw new AuthError('forbidden', 'This account has changed since you opened it. Refresh and try again.');
    }
    return account;
  }

  private review(me: User, patch: Partial<Account>) {
    return { ...patch, reviewedAt: new Date().toISOString(), reviewedBy: me.employeeId };
  }

  private summary(account: Account): AccountSummary {
    return accountStore.summaries().find((s) => s.id === account.id)!;
  }

  // ── Session ───────────────────────────────────────────────────────────

  async login({ email, password, role, remember }: LoginInput): Promise<User> {
    await wait(900); // simulate network latency
    const account = accountStore.findByEmail(email);
    // One generic error for an unknown email, a wrong password or the wrong role.
    if (!account || !verifyPassword(password, account.credential) || account.role !== role) {
      throw new AuthError('invalid');
    }
    // The approval status is only revealed to someone who proved the password.
    if (account.status === 'pending') throw new AuthError('pending');
    if (account.status === 'rejected') throw new AuthError('rejected', account.reviewNote);
    if (account.status === 'disabled') throw new AuthError('disabled');

    const session = JSON.stringify({ userId: account.id, issuedAt: Date.now() });
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(SESSION_KEY);
    (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, session);
    return this.toUser(account)!;
  }

  async logout() {
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(SESSION_KEY);
  }

  /** Null when signed out, or when the account has since been disabled or removed. */
  getCurrentUser(): User | null {
    const session = this.readSession();
    return session ? this.toUser(accountStore.get(session.userId)) : null;
  }

  async updateProfile(patch: Pick<User, 'name' | 'mobile'>): Promise<User> {
    await wait(500);
    const current = this.getCurrentUser();
    if (!current) throw new AuthError('forbidden', 'Not signed in');
    return this.toUser(accountStore.update(current.id, { name: patch.name, mobile: patch.mobile }))!;
  }

  listStaff(): StaffMember[] {
    return accountStore
      .summaries()
      .filter((a) => a.status === 'approved')
      .map(({ employeeId, name, role }) => ({ employeeId, name, role }));
  }

  // ── Registration ──────────────────────────────────────────────────────

  async register(input: RegisterInput): Promise<void> {
    await wait(900);
    const name = input.name.trim();
    const email = input.email.trim().toLowerCase();
    if (!name || !email || !input.mobile.trim()) throw new AuthError('validation', 'Fill in every field.');
    if (!REQUESTABLE_ROLES.includes(input.role)) throw new AuthError('validation', 'Choose Admin or User.');
    if (!isStrongPassword(input.password)) throw new AuthError('validation', 'Choose a stronger password.');
    if (accountStore.findByEmail(email)) throw new AuthError('email_taken');

    accountStore.insert({
      employeeId: '',
      name,
      email,
      mobile: input.mobile.trim(),
      role: input.role,
      requestedRole: input.role,
      status: 'pending',
      requestedAt: new Date().toISOString(),
      credential: hashPassword(input.password),
    });
  }

  // ── Super Admin ───────────────────────────────────────────────────────

  listAccounts(): AccountSummary[] {
    return this.getCurrentUser()?.role === 'super_admin' ? accountStore.summaries() : EMPTY;
  }

  subscribeAccounts(listener: () => void) {
    return accountStore.subscribe(listener);
  }

  peekNextEmployeeId() {
    return accountStore.nextEmployeeId();
  }

  async approveAccount(id: string, role: RequestableRole): Promise<AccountSummary> {
    await wait(400);
    const me = this.requireSuperAdmin();
    if (!REQUESTABLE_ROLES.includes(role)) throw new AuthError('forbidden', 'Approve as Admin or User.');
    const account = this.target(id, ['pending', 'rejected']);
    const updated = accountStore.update(
      account.id,
      this.review(me, {
        status: 'approved',
        role,
        employeeId: account.employeeId || accountStore.nextEmployeeId(),
        reviewNote: undefined,
      }),
    );
    return this.summary(updated);
  }

  async rejectAccount(id: string, reason: string): Promise<AccountSummary> {
    await wait(400);
    const me = this.requireSuperAdmin();
    const account = this.target(id, ['pending']);
    const updated = accountStore.update(
      account.id,
      this.review(me, { status: 'rejected', reviewNote: reason.trim() || undefined }),
    );
    return this.summary(updated);
  }

  async disableAccount(id: string): Promise<AccountSummary> {
    await wait(400);
    const me = this.requireSuperAdmin();
    const account = this.target(id, ['approved']);
    if (account.id === me.id) throw new AuthError('forbidden', 'You can’t disable your own account.');
    if (account.role === 'super_admin') throw new AuthError('forbidden', 'Super Admin accounts can’t be disabled here.');
    const updated = accountStore.update(account.id, this.review(me, { status: 'disabled' }));
    return this.summary(updated);
  }

  async restoreAccount(id: string): Promise<AccountSummary> {
    await wait(400);
    const me = this.requireSuperAdmin();
    const account = this.target(id, ['disabled']);
    const updated = accountStore.update(account.id, this.review(me, { status: 'approved' }));
    return this.summary(updated);
  }

  async deleteRequest(id: string): Promise<void> {
    await wait(300);
    this.requireSuperAdmin();
    const account = this.target(id, ['pending', 'rejected']);
    accountStore.remove(account.id);
  }
}

export const authService: AuthService = new MockAuthService();
