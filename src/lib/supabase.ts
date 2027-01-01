import { createClient } from '@supabase/supabase-js';

/*
 * The one Supabase client. The URL and publishable key come from .env.local
 * (see .env.example). The publishable key is meant to be public: what each
 * signed-in person may read or change is enforced in the database by row
 * level security (supabase/migrations).
 */

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(url && key);

const REMEMBER_KEY = 'aamwala:remember';

/** "Keep me signed in": the session lives in localStorage, otherwise only in this tab. */
export function setRememberSession(remember: boolean) {
  try {
    localStorage.setItem(REMEMBER_KEY, remember ? '1' : '0');
  } catch {
    /* storage unavailable: the session stays in memory */
  }
}

const sessionStore = {
  getItem(k: string) {
    try {
      return sessionStorage.getItem(k) ?? localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  setItem(k: string, v: string) {
    try {
      const keep = localStorage.getItem(REMEMBER_KEY) !== '0';
      (keep ? localStorage : sessionStorage).setItem(k, v);
      (keep ? sessionStorage : localStorage).removeItem(k);
    } catch {
      /* ignore */
    }
  },
  removeItem(k: string) {
    try {
      localStorage.removeItem(k);
      sessionStorage.removeItem(k);
    } catch {
      /* ignore */
    }
  },
};

/** A throw-away client to check a password without touching the signed-in session. */
export const passwordCheckClient = () =>
  createClient(url ?? 'http://localhost:54321', key ?? 'not-configured', {
    auth: { storageKey: 'aamwala:check', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

export const supabase = createClient(url ?? 'http://localhost:54321', key ?? 'not-configured', {
  auth: {
    storage: sessionStore,
    storageKey: 'aamwala:auth',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});
