import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { authService, type AccountSummary, type User } from './authService';

interface AuthContextValue {
  user: User | null;
  /** Re-reads the session from the auth service (call after a successful login). */
  refresh: () => void;
  logout: () => Promise<void>;
  updateProfile: (patch: Pick<User, 'name' | 'mobile'>) => Promise<User>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const sameUser = (a: User | null, b: User | null) =>
  a === b ||
  (!!a && !!b && a.id === b.id && a.role === b.role && a.name === b.name && a.mobile === b.mobile && a.employeeId === b.employeeId);

/** `fallback` shows while a saved session is being checked. */
export function AuthProvider({ children, fallback = null }: { children: ReactNode; fallback?: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  const refresh = useCallback(() => {
    const next = authService.getCurrentUser();
    setUser((prev) => (sameUser(prev, next) ? prev : next));
  }, []);

  useEffect(() => {
    let alive = true;
    void authService.ready().then(() => {
      if (!alive) return;
      refresh();
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [refresh]);

  // When an account changes (e.g. the Super Admin disables it, from any
  // device), re-check the session so a disabled user is signed out at once.
  useEffect(() => authService.subscribeAccounts(refresh), [refresh]);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
  }, []);

  const updateProfile = useCallback(async (patch: Pick<User, 'name' | 'mobile'>) => {
    const next = await authService.updateProfile(patch);
    setUser(next);
    return next;
  }, []);

  const value = useMemo(() => ({ user, refresh, logout, updateProfile }), [user, refresh, logout, updateProfile]);
  if (!ready) return <>{fallback}</>;
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

/** For pages that only render behind <RequireAuth>. */
export function useUser(): User {
  const { user } = useAuth();
  if (!user) throw new Error('useUser called without a signed-in user');
  return user;
}

const subscribeAccounts = (l: () => void) => authService.subscribeAccounts(l);
const listAccounts = () => authService.listAccounts();

/** Live list of every account and request. Empty unless a Super Admin is signed in. */
export function useAccounts(): AccountSummary[] {
  return useSyncExternalStore(subscribeAccounts, listAccounts, listAccounts);
}

/** Number of account requests waiting for review (Super Admin only). */
export function usePendingAccountCount(): number {
  return useAccounts().filter((a) => a.status === 'pending').length;
}
