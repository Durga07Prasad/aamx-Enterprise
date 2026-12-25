import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { AnimatePresence, motion, useAnimate, useReducedMotion } from 'motion/react';
import { Eye, EyeOff, Lock, Mail, KeyRound, Check, Hourglass, Moon, Sun, Sunrise, Sunset, UserPlus } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { AuthError, authService, type RequestableRole } from '../auth/authService';
import { ROLE_HOME, ROLE_META, type Role } from '../auth/roles';
import { useScene } from '../components/scene/SceneContext';
import { useSplitTransition } from '../components/effects/MangoSplitTransition';
import { Wordmark } from '../components/brand/Wordmark';
import { LeafGlyph, ROLE_ICON } from '../components/brand/icons';
import { AamwalaButton } from '../components/ui/AamwalaButton';
import { FloatingInput } from '../components/ui/FloatingInput';
import { RoleSelector } from '../components/ui/RoleSelector';
import { SCENES, type SceneName } from '../lib/scenes';
import type { SeasonName } from '../lib/seasons';
import { SEASONS } from '../lib/seasons';
import { MODULES_BY_SLUG, canOpenModule } from '../lib/modules';
import { cardIn, ease, fadeUp, shakeKeyframes } from '../lib/motion';
import { firstName, formatTime } from '../lib/format';
import { useNow } from '../lib/hooks';
import { cn } from '../lib/cn';
import { RequestAccessForm } from './login/RequestAccessForm';

const SCENE_ICON: Record<SceneName, typeof Sun> = { dawn: Sunrise, day: Sun, evening: Sunset, night: Moon };

// The orchard is the heaviest part of the page: load it separately so the
// sign-in card paints first, then fade the scene in over a plain sky.
const loadOrchard = () => import('../components/scene/OrchardScene');
const OrchardScene = lazy(loadOrchard);

/**
 * The orchard is decoration, so it waits until the sign-in card has painted
 * and the browser is idle (its code is fetched straight away). Until then the
 * plain sky gradient shows, and the form is usable from the first frame.
 */
function useOrchardReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void loadOrchard();
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(() => setReady(true), { timeout: 1500 });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = window.setTimeout(() => setReady(true), 350);
    return () => window.clearTimeout(t);
  }, []);
  return ready;
}

/** Only send the user back to a page their role may open. */
function safeReturnPath(role: Role, from: unknown) {
  if (typeof from !== 'string') return ROLE_HOME[role];
  if (from === '/profile') return from;
  if (from.startsWith('/modules/')) {
    const mod = MODULES_BY_SLUG[from.slice('/modules/'.length)];
    if (mod && canOpenModule(role, mod)) return from;
  }
  return ROLE_HOME[role];
}

export default function LoginPage() {
  const { user, refresh } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const orchardReady = useOrchardReady();
  const playTransition = useSplitTransition();
  const reduce = useReducedMotion();
  const now = useNow(30_000);

  const { scene, season, sceneTheme: theme } = useScene();

  const [role, setRole] = useState<Role>('super_admin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Calm (non-error) message, e.g. "your account is waiting for approval". */
  const [notice, setNotice] = useState<string | null>(null);
  const [mode, setMode] = useState<'signin' | 'request'>('signin');
  const [forgotOpen, setForgotOpen] = useState(false);
  const [cardScope, animateCard] = useAnimate<HTMLDivElement>();
  const emailRef = useRef<HTMLInputElement>(null);
  const transitioning = useRef(false);

  if (user && !transitioning.current) return <Navigate to={ROLE_HOME[user.role]} replace />;

  const meta = ROLE_META[role];
  const RoleIcon = ROLE_ICON[role];

  const fail = (message: string) => {
    setNotice(null);
    setError(message);
    if (!reduce && cardScope.current) {
      animateCard(cardScope.current, { x: shakeKeyframes }, { duration: 0.5, ease: 'easeInOut' });
    }
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (!email.trim() || !password) {
      fail('Enter your email and password to continue.');
      if (!email.trim()) emailRef.current?.focus();
      return;
    }
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const signedIn = await authService.login({ email, password, role, remember });
      transitioning.current = true;
      const dest = safeReturnPath(signedIn.role, (location.state as { from?: unknown } | null)?.from);
      playTransition({
        name: firstName(signedIn.name),
        onCovered: () => {
          refresh();
          navigate(dest, { replace: true });
        },
      });
    } catch (err) {
      setLoading(false);
      const code = err instanceof AuthError ? err.code : 'invalid';
      if (code === 'pending') {
        setNotice(
          'Your account request is waiting for the Super Admin’s approval. You’ll be able to sign in as soon as it’s approved.',
        );
      } else if (code === 'rejected') {
        const reason = err instanceof AuthError && err.detail ? ` Reason: “${err.detail}”` : '';
        fail(`Your account request wasn’t approved.${reason} Contact your Super Admin if you think this is a mistake.`);
      } else if (code === 'disabled') {
        fail('This account has been disabled by the Super Admin. Contact them to restore your access.');
      } else if (code === 'unavailable') {
        fail(err instanceof AuthError && err.detail ? err.detail : 'Sign-in isn’t available right now. Please try again shortly.');
      } else {
        fail(`Those details don’t match a ${meta.label} account. Check them and try again.`);
      }
    }
  };

  const clearError = () => {
    if (error) setError(null);
    if (notice) setNotice(null);
  };

  const openRequest = () => {
    clearError();
    setMode('request');
  };

  const backToSignIn = (prefill?: { email: string; role: RequestableRole }) => {
    if (prefill) {
      setEmail(prefill.email);
      setRole(prefill.role);
      setPassword('');
    }
    setMode('signin');
  };
  const invalid = Boolean(error);

  return (
    <div className="relative min-h-dvh overflow-x-hidden" style={{ backgroundColor: theme.sky[2] }}>
      {/* plain sky shown instantly; the full orchard fades in over it once loaded */}
      <div
        aria-hidden="true"
        className="fixed inset-0 transition-colors duration-[2000ms]"
        style={{ background: `linear-gradient(180deg, ${theme.sky[0]} 0%, ${theme.sky[1]} 46%, ${theme.sky[2]} 84%)` }}
      />
      {orchardReady && (
        <Suspense fallback={null}>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.7, ease }}>
            <OrchardScene scene={scene} />
          </motion.div>
        </Suspense>
      )}

      <div className="pointer-events-none relative z-10 grid min-h-dvh lg:grid-cols-[1.12fr_1fr]">
        {/* ── Left: headline over the orchard (desktop) ───────────── */}
        <section
          className="hidden flex-col justify-end px-12 pb-14 lg:flex xl:px-16"
          style={{ color: theme.heroText, textShadow: theme.heroShadow }}
          aria-label="Welcome"
        >
          <div className="mb-[max(19vh,120px)] max-w-[560px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={scene}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.9, ease }}
              >
                <SceneChip scene={scene} season={season} time={formatTime(now)} />
                <h1 className="mt-5 font-display text-[52px] font-semibold leading-[1.04] tracking-tight xl:text-[60px]">
                  {theme.headline}
                </h1>
                <p className="mt-4 max-w-md text-[16.5px] font-semibold leading-relaxed" style={{ color: theme.heroMuted }}>
                  {theme.subline}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>
          {/* Sits on the dark ground in every scene, so it is always cream. */}
          <p className="text-[12.5px] font-semibold text-cream/90" style={{ textShadow: '0 1px 8px rgba(0,0,0,.45)' }}>
            © {now.getFullYear()} AamX Enterprises · Bengaluru
          </p>
        </section>

        {/* ── Right: the sign-in card ─────────────────────────────── */}
        <main className="flex flex-col items-center justify-center px-4 pb-8 pt-[clamp(210px,58vw,250px)] sm:px-8 sm:pt-[330px] lg:py-10">

          <div ref={cardScope} className="pointer-events-auto w-full max-w-[452px]">
            <motion.section
              variants={cardIn}
              initial="hidden"
              animate="show"
              aria-labelledby="signin-heading"
              className="relative isolate overflow-hidden rounded-[32px] border p-7 shadow-[var(--shadow-glass)] backdrop-blur-xl transition-[background-color,border-color] duration-[2000ms] sm:p-9"
              style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }}
            >
              {/* scene light on the glass: warm at dawn, golden in the evening, cool at night */}
              <AnimatePresence initial={false}>
                <motion.span
                  key={scene}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 -z-10"
                  style={{ background: theme.cardGlow }}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 2, ease: 'easeInOut' }}
                />
              </AnimatePresence>
              {/* role accent hairline */}
              <span
                aria-hidden="true"
                className="absolute inset-x-10 top-0 h-[3px] rounded-b-full transition-colors duration-500"
                style={{ backgroundColor: meta.accent }}
              />
              {/* soft corner glow */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-24 -top-24 -z-10 size-56 rounded-full opacity-60 blur-2xl transition-colors duration-700"
                style={{ backgroundColor: meta.tint }}
              />

              <motion.div variants={fadeUp}>
                <Wordmark size="md" />
              </motion.div>

              <motion.div variants={fadeUp} aria-hidden="true" className="my-6 flex items-center gap-3">
                <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/60" />
                <LeafGlyph size={16} className="text-gold" />
                <span className="h-px flex-1 bg-gradient-to-l from-transparent to-gold/60" />
              </motion.div>

              <AnimatePresence mode="wait" initial={false}>
                {mode === 'request' ? (
                  <motion.div
                    key="request"
                    initial={{ opacity: 0, x: 24 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -24 }}
                    transition={{ duration: 0.3, ease }}
                  >
                    <RequestAccessForm initialRole={role === 'admin' ? 'admin' : 'user'} onBack={backToSignIn} />
                  </motion.div>
                ) : (
                  <motion.div
                    key="signin"
                    initial={{ opacity: 0, x: -24 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 24 }}
                    transition={{ duration: 0.3, ease }}
                  >
                    <motion.div variants={fadeUp}>
                      <RoleSelector
                        value={role}
                        onChange={(r) => {
                          setRole(r);
                          clearError();
                        }}
                      />
                    </motion.div>

                    <motion.div variants={fadeUp} className="mt-6 min-h-[58px]">
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.div
                          key={role}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.28, ease }}
                          className="flex items-center gap-3"
                        >
                          <span
                            className="grid size-11 shrink-0 place-items-center rounded-2xl border"
                            style={{ borderColor: `${meta.accent}80`, background: meta.tint, color: meta.accentText }}
                          >
                            <RoleIcon size={21} />
                          </span>
                          <div>
                            <h2 id="signin-heading" className="font-display text-[24px] font-semibold leading-tight text-ink">
                              {meta.heading}
                            </h2>
                            <p className="text-[13.5px] font-semibold" style={{ color: meta.accentText }}>
                              {meta.blurb}
                            </p>
                          </div>
                        </motion.div>
                      </AnimatePresence>
                    </motion.div>

                    <motion.form variants={fadeUp} onSubmit={onSubmit} noValidate className="mt-5 space-y-4">
                      <FloatingInput
                        ref={emailRef}
                        id="email"
                        type="email"
                        label="Email address"
                        autoComplete="username"
                        inputMode="email"
                        icon={<Mail className="size-[18px]" />}
                        value={email}
                        invalid={invalid}
                        aria-describedby={error ? 'signin-error' : undefined}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          clearError();
                        }}
                      />
                      <FloatingInput
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        label="Password"
                        autoComplete="current-password"
                        icon={<KeyRound className="size-[18px]" />}
                        value={password}
                        invalid={invalid}
                        aria-describedby={error ? 'signin-error' : undefined}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          clearError();
                        }}
                        trailing={
                          <button
                            type="button"
                            onClick={() => setShowPassword((s) => !s)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            aria-pressed={showPassword}
                            className="focus-ring grid size-10 place-items-center rounded-xl text-ink-soft transition hover:bg-saffron/10 hover:text-ink"
                          >
                            <AnimatePresence mode="wait" initial={false}>
                              <motion.span
                                key={showPassword ? 'hide' : 'show'}
                                initial={{ opacity: 0, rotate: -40, scale: 0.7 }}
                                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                                exit={{ opacity: 0, rotate: 40, scale: 0.7 }}
                                transition={{ duration: 0.18 }}
                                className="inline-flex"
                              >
                                {showPassword ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
                              </motion.span>
                            </AnimatePresence>
                          </button>
                        }
                      />

                      <div className="flex items-center justify-between gap-3 pt-1">
                        <label className="group flex cursor-pointer select-none items-center gap-2.5 text-[13.5px] font-semibold text-ink">
                          <input
                            type="checkbox"
                            className="peer sr-only"
                            checked={remember}
                            onChange={(e) => setRemember(e.target.checked)}
                          />
                          <span
                            aria-hidden="true"
                            className={cn(
                              'grid size-5 place-items-center rounded-md border transition-colors duration-200',
                              'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold-deep',
                              remember ? 'border-leaf bg-leaf text-cream' : 'border-gold/70 bg-white/80',
                            )}
                          >
                            <motion.span initial={false} animate={{ scale: remember ? 1 : 0 }} className="inline-flex">
                              <Check className="size-3.5" strokeWidth={3} />
                            </motion.span>
                          </span>
                          Remember me
                        </label>
                        <button
                          type="button"
                          onClick={() => setForgotOpen((o) => !o)}
                          aria-expanded={forgotOpen}
                          aria-controls="forgot-note"
                          className="focus-ring rounded text-[13.5px] font-bold text-gold-deep underline-offset-4 hover:underline"
                        >
                          Forgot password?
                        </button>
                      </div>

                      <AnimatePresence initial={false}>
                        {forgotOpen && (
                          <motion.p
                            id="forgot-note"
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            className="rounded-2xl border border-gold/40 bg-ivory/90 px-4 py-3 text-[13px] font-semibold leading-relaxed text-ink-soft"
                          >
                            Passwords are reset by your Super Admin. Ask them to send you a new one — for your safety we never
                            reset passwords by email.
                          </motion.p>
                        )}
                      </AnimatePresence>

                      <AnimatePresence initial={false}>
                        {error && (
                          <motion.div
                            id="signin-error"
                            role="alert"
                            initial={{ opacity: 0, scale: 0.9, y: -4 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            transition={{ type: 'spring', stiffness: 380, damping: 26 }}
                            className="flex items-start gap-3 rounded-[26px_6px_26px_6px] border border-flame/40 bg-[#FFF1E8] px-4 py-3 text-[13.5px] font-semibold text-ember"
                          >
                            <LeafGlyph size={20} className="mt-px shrink-0 -rotate-12 text-flame" />
                            <span>{error}</span>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <AnimatePresence initial={false}>
                        {notice && (
                          <motion.div
                            role="status"
                            initial={{ opacity: 0, scale: 0.9, y: -4 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            transition={{ type: 'spring', stiffness: 380, damping: 26 }}
                            className="flex items-start gap-3 rounded-[26px_6px_26px_6px] border border-saffron/50 bg-[#FFF6E0] px-4 py-3 text-[13.5px] font-semibold text-[#7A4B00]"
                          >
                            <Hourglass aria-hidden="true" className="mt-px size-[18px] shrink-0 text-[#A64B00]" />
                            <span>{notice}</span>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <div className="pt-2">
                        <AamwalaButton
                          type="submit"
                          variant="primary"
                          size="lg"
                          fullWidth
                          loading={loading}
                          shine
                          className="text-[16px] font-extrabold tracking-wide"
                        >
                          Sign in
                        </AamwalaButton>
                      </div>

                      <p className="flex flex-wrap items-center justify-center gap-x-1.5 text-center text-[13.5px] font-semibold text-ink-soft">
                        New to the team?
                        <button
                          type="button"
                          onClick={openRequest}
                          className="focus-ring inline-flex items-center gap-1.5 rounded font-bold text-gold-deep underline-offset-4 hover:underline"
                        >
                          <UserPlus aria-hidden="true" className="size-4" />
                          Request access
                        </button>
                      </p>
                    </motion.form>
                  </motion.div>
                )}
              </AnimatePresence>

              <motion.p
                variants={fadeUp}
                className="mt-6 flex items-center justify-center gap-2 text-[12.5px] font-semibold text-ink-soft"
              >
                <Lock aria-hidden="true" className="size-3.5 text-gold-deep" />
                Private workspace of AamX Enterprises
              </motion.p>
            </motion.section>
          </div>

          {/* Phones/tablets: time-of-day chip under the card, clear of the mangoes */}
          <div className="pointer-events-auto mt-5 lg:hidden">
            <SceneChip scene={scene} season={season} time={formatTime(now)} />
          </div>
        </main>
      </div>
    </div>
  );
}

function SceneChip({ scene, season, time }: { scene: SceneName; season: SeasonName; time: string }) {
  const theme = SCENES[scene];
  const seasonLabel = SEASONS[season].caption;
  const Icon = SCENE_ICON[scene];
  return (
    <span
      className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[12.5px] font-bold backdrop-blur-md"
      style={{ background: theme.chipBg, borderColor: theme.chipBorder, color: theme.heroText, textShadow: 'none' }}
    >
      <Icon aria-hidden="true" className="size-4" />
      {theme.caption}
      {seasonLabel && (
        <>
          <span aria-hidden="true" className="opacity-50">
            ·
          </span>
          <span>{seasonLabel}</span>
        </>
      )}
      <span aria-hidden="true" className="opacity-50">
        ·
      </span>
      <span className="tabular">{time}</span>
    </span>
  );
}
