import { useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Check, Eye, EyeOff, Hourglass, KeyRound, Mail, Phone, Send, User as UserIcon } from 'lucide-react';
import {
  AuthError,
  authService,
  isStrongPassword,
  PASSWORD_RULES,
  REQUESTABLE_ROLES,
  type RequestableRole,
} from '../../auth/authService';
import { ROLE_META } from '../../auth/roles';
import { ROLE_ICON } from '../../components/brand/icons';
import { AamwalaButton } from '../../components/ui/AamwalaButton';
import { FloatingInput } from '../../components/ui/FloatingInput';
import { FieldError, Segmented } from '../../components/ui/form';
import { ease } from '../../lib/motion';
import { cn } from '../../lib/cn';
import { isEmail, isMobile, required, type Errors } from '../../lib/validate';

interface Draft {
  name: string;
  email: string;
  mobile: string;
  password: string;
  confirm: string;
}

const EMPTY: Draft = { name: '', email: '', mobile: '', password: '', confirm: '' };
const ORDER: (keyof Draft)[] = ['name', 'email', 'mobile', 'password', 'confirm'];

const ROLE_SUMMARY: Record<RequestableRole, string> = {
  admin: 'Runs the day’s operations: entries, management, ledgers and reports.',
  user: 'Records today’s entries: purchases, vouchers, customers and agents.',
};

function validate(d: Draft): Errors<Draft> {
  const e: Errors<Draft> = {};
  if (!required(d.name)) e.name = 'Enter your full name.';
  if (!isEmail(d.email)) e.email = 'Enter a valid email address.';
  if (!isMobile(d.mobile)) e.mobile = 'Enter a 10-digit Indian mobile number.';
  if (!isStrongPassword(d.password)) e.password = 'Your password doesn’t meet every rule below.';
  if (!d.confirm) e.confirm = 'Type your password again.';
  else if (d.confirm !== d.password) e.confirm = 'The two passwords don’t match.';
  return e;
}

/**
 * The "Request access" side of the sign-in card. Files a pending account
 * that a Super Admin must approve before it can sign in.
 */
export function RequestAccessForm({
  initialRole,
  onBack,
}: {
  initialRole: RequestableRole;
  /** Back to sign in; after a successful request, pre-fills the email and role. */
  onBack: (prefill?: { email: string; role: RequestableRole }) => void;
}) {
  const [role, setRole] = useState<RequestableRole>(initialRole);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Errors<Draft>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const set = (key: keyof Draft, value: string) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
    if (formError) setFormError(null);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (loading) return;
    const found = validate(draft);
    setErrors(found);
    const first = ORDER.find((k) => found[k]);
    if (first) {
      formRef.current?.querySelector<HTMLInputElement>(`#ra-${first}`)?.focus();
      return;
    }
    setLoading(true);
    try {
      await authService.register({ ...draft, role });
      setSentTo(draft.email.trim().toLowerCase());
    } catch (err) {
      if (err instanceof AuthError && err.code === 'email_taken') {
        setErrors({ email: 'This email already has an account or a pending request.' });
        formRef.current?.querySelector<HTMLInputElement>('#ra-email')?.focus();
      } else {
        setFormError(err instanceof AuthError && err.detail ? err.detail : 'Something went wrong. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  // ── Sent ──────────────────────────────────────────────────────────────
  if (sentTo) {
    const meta = ROLE_META[role];
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease }}
        className="text-center"
        role="status"
      >
        <span className="mx-auto grid size-16 place-items-center rounded-full border border-saffron/50 bg-saffron/15 text-[#A64B00]">
          <Hourglass className="size-7" />
        </span>
        <h2 className="mt-4 font-display text-[24px] font-semibold text-ink">Request sent</h2>
        <p className="mx-auto mt-2 max-w-[340px] text-[14px] font-medium leading-relaxed text-ink-soft">
          Your <strong className="text-ink">{meta.label}</strong> account for{' '}
          <strong className="break-all text-ink">{sentTo}</strong> is waiting for the Super Admin’s approval. Once
          it’s approved, sign in with this email and the password you chose.
        </p>
        <ol className="mx-auto mt-5 max-w-[320px] space-y-2 text-left text-[13px] font-semibold text-ink-soft">
          {[
            ['Request sent', true],
            ['Super Admin reviews it', false],
            ['You sign in', false],
          ].map(([label, done], i) => (
            <li key={label as string} className="flex items-center gap-3">
              <span
                className={cn(
                  'grid size-6 shrink-0 place-items-center rounded-full border text-[11px] font-extrabold',
                  done ? 'border-leaf bg-leaf text-cream' : 'border-gold/60 bg-white/70 text-gold-deep',
                )}
              >
                {done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
              </span>
              {label}
            </li>
          ))}
        </ol>
        <div className="mt-6">
          <AamwalaButton
            variant="primary"
            size="lg"
            fullWidth
            icon={<ArrowLeft className="size-[18px]" />}
            onClick={() => onBack({ email: sentTo, role })}
          >
            Back to sign in
          </AamwalaButton>
        </div>
      </motion.div>
    );
  }

  // ── Form ──────────────────────────────────────────────────────────────
  const RoleIcon = ROLE_ICON[role];
  const meta = ROLE_META[role];
  const pwRulesId = 'ra-password-rules';

  return (
    <div>
      <div className="flex items-center gap-3">
        <span
          className="grid size-11 shrink-0 place-items-center rounded-2xl border"
          style={{ borderColor: `${meta.accent}80`, background: meta.tint, color: meta.accentText }}
        >
          <RoleIcon size={21} />
        </span>
        <div>
          <h2 id="signin-heading" className="font-display text-[24px] font-semibold leading-tight text-ink">
            Request access
          </h2>
          <p className="text-[13.5px] font-semibold text-ink-soft">The Super Admin approves every new account.</p>
        </div>
      </div>

      <div className="mt-5">
        <p id="ra-role-label" className="mb-2 text-[13px] font-bold text-ink">
          Account type
        </p>
        <Segmented
          id="ra-role"
          label="Account type"
          value={role}
          onChange={setRole}
          options={REQUESTABLE_ROLES.map((r) => ({ value: r, label: ROLE_META[r].label, tone: ROLE_META[r].accentText }))}
        />
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={role}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2 }}
            className="mt-2 text-[12.5px] font-semibold"
            style={{ color: meta.accentText }}
          >
            {ROLE_SUMMARY[role]}
          </motion.p>
        </AnimatePresence>
      </div>

      <form ref={formRef} onSubmit={onSubmit} noValidate className="mt-5 space-y-3.5">
        <div>
          <FloatingInput
            id="ra-name"
            label="Full name"
            autoComplete="name"
            icon={<UserIcon className="size-[18px]" />}
            value={draft.name}
            invalid={!!errors.name}
            aria-describedby={errors.name ? 'ra-name-error' : undefined}
            onChange={(e) => set('name', e.target.value)}
          />
          <FieldError id="ra-name-error" message={errors.name} />
        </div>
        <div>
          <FloatingInput
            id="ra-email"
            type="email"
            label="Work email address"
            autoComplete="email"
            inputMode="email"
            icon={<Mail className="size-[18px]" />}
            value={draft.email}
            invalid={!!errors.email}
            aria-describedby={errors.email ? 'ra-email-error' : undefined}
            onChange={(e) => set('email', e.target.value)}
          />
          <FieldError id="ra-email-error" message={errors.email} />
        </div>
        <div>
          <FloatingInput
            id="ra-mobile"
            type="tel"
            label="Mobile number"
            autoComplete="tel"
            inputMode="tel"
            icon={<Phone className="size-[18px]" />}
            value={draft.mobile}
            invalid={!!errors.mobile}
            aria-describedby={errors.mobile ? 'ra-mobile-error' : undefined}
            onChange={(e) => set('mobile', e.target.value)}
          />
          <FieldError id="ra-mobile-error" message={errors.mobile} />
        </div>
        <div>
          <FloatingInput
            id="ra-password"
            type={showPassword ? 'text' : 'password'}
            label="Create a password"
            autoComplete="new-password"
            icon={<KeyRound className="size-[18px]" />}
            value={draft.password}
            invalid={!!errors.password}
            aria-describedby={[errors.password ? 'ra-password-error' : '', pwRulesId].filter(Boolean).join(' ')}
            onChange={(e) => set('password', e.target.value)}
            trailing={
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide passwords' : 'Show passwords'}
                aria-pressed={showPassword}
                className="focus-ring grid size-10 place-items-center rounded-xl text-ink-soft transition hover:bg-saffron/10 hover:text-ink"
              >
                {showPassword ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
              </button>
            }
          />
          <FieldError id="ra-password-error" message={errors.password} />
          <ul id={pwRulesId} aria-label="Password rules" className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
            {PASSWORD_RULES.map((r) => {
              const ok = r.test(draft.password);
              return (
                <li
                  key={r.id}
                  className={cn(
                    'flex items-center gap-1.5 text-[12px] font-semibold transition-colors',
                    ok ? 'text-leaf' : 'text-ink-soft',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'grid size-3.5 place-items-center rounded-full border transition-colors',
                      ok ? 'border-leaf bg-leaf text-cream' : 'border-ink-soft/40',
                    )}
                  >
                    {ok && <Check className="size-2.5" strokeWidth={3.5} />}
                  </span>
                  {r.label}
                  <span className="sr-only">{ok ? ' (done)' : ' (not yet)'}</span>
                </li>
              );
            })}
          </ul>
        </div>
        <div>
          <FloatingInput
            id="ra-confirm"
            type={showPassword ? 'text' : 'password'}
            label="Confirm password"
            autoComplete="new-password"
            icon={<KeyRound className="size-[18px]" />}
            value={draft.confirm}
            invalid={!!errors.confirm}
            aria-describedby={errors.confirm ? 'ra-confirm-error' : undefined}
            onChange={(e) => set('confirm', e.target.value)}
          />
          <FieldError id="ra-confirm-error" message={errors.confirm} />
        </div>

        <AnimatePresence initial={false}>
          {formError && (
            <motion.p
              role="alert"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="rounded-2xl border border-flame/40 bg-[#FFF1E8] px-4 py-3 text-[13.5px] font-semibold text-ember"
            >
              {formError}
            </motion.p>
          )}
        </AnimatePresence>

        <div className="space-y-3 pt-2">
          <AamwalaButton
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            loading={loading}
            icon={<Send className="size-[18px]" />}
            className="text-[16px] font-extrabold tracking-wide"
          >
            Send request
          </AamwalaButton>
          <p className="text-center text-[13.5px] font-semibold text-ink-soft">
            Already have an account?{' '}
            <button
              type="button"
              onClick={() => onBack()}
              className="focus-ring rounded font-bold text-gold-deep underline-offset-4 hover:underline"
            >
              Sign in
            </button>
          </p>
        </div>
      </form>
    </div>
  );
}
