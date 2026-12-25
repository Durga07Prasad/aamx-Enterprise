import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'motion/react';
import { CalendarDays, LogOut, Menu, Search, User as UserIcon } from 'lucide-react';
import { useAuth, useUser } from '../../auth/AuthContext';
import { ROLE_META } from '../../auth/roles';
import { formatLongDate, initials } from '../../lib/format';
import { useNow } from '../../lib/hooks';
import { cn } from '../../lib/cn';
import { ease, fadeUp, stagger } from '../../lib/motion';
import { MangoMark } from '../brand/MangoMark';
import { ROLE_ICON } from '../brand/icons';
import { Magnetic } from '../motion/Magnetic';

export function RoleBadge({ compact }: { compact?: boolean }) {
  const user = useUser();
  const meta = ROLE_META[user.role];
  const Icon = ROLE_ICON[user.role];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em]"
      style={{ borderColor: `${meta.accent}66`, background: meta.tint, color: meta.accentText }}
    >
      <Icon size={13} />
      {!compact && meta.badge}
    </span>
  );
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

function UserMenu() {
  const user = useUser();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const doLogout = async () => {
    setOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div ref={rootRef} className="relative">
      <Magnetic strength={0.22}>
        <motion.button
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={`Account menu for ${user.name}`}
          onClick={() => setOpen((o) => !o)}
          whileTap={{ scale: 0.94 }}
          className="focus-ring grid size-11 place-items-center rounded-full bg-[linear-gradient(145deg,#2F6B3A,#143820)] font-display text-[17px] font-semibold text-cream ring-2 ring-gold/60 ring-offset-2 ring-offset-cream transition-[box-shadow] duration-300 hover:ring-gold"
        >
          {initials(user.name)}
        </motion.button>
      </Magnetic>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.22, ease }}
            style={{ originX: 1, originY: 0 }}
            className="glass absolute right-0 top-[calc(100%+12px)] z-50 w-64 rounded-2xl p-2"
          >
            <div className="mb-1 flex items-center gap-3 border-b border-gold/25 px-3 pb-3 pt-2">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-leaf font-display text-[14px] font-semibold text-cream">
                {initials(user.name)}
              </span>
              <div className="min-w-0 leading-tight">
                <p className="truncate text-[14px] font-bold text-ink">{user.name}</p>
                <p className="truncate text-[12px] font-semibold text-ink-soft">
                  {ROLE_META[user.role].badge} · {user.employeeId}
                </p>
              </div>
            </div>
            <motion.div variants={stagger(0.04, 0.05)} initial="hidden" animate="show">
              <motion.div variants={fadeUp}>
                <Link
                  role="menuitem"
                  to="/profile"
                  onClick={() => setOpen(false)}
                  className="focus-ring group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-semibold text-ink hover:bg-saffron/10"
                >
                  <UserIcon className="size-[18px] text-leaf transition-transform duration-300 group-hover:scale-110" /> Profile
                </Link>
              </motion.div>
              <motion.div variants={fadeUp}>
                <button
                  role="menuitem"
                  type="button"
                  onClick={doLogout}
                  className="focus-ring group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-semibold text-ember hover:bg-flame/10"
                >
                  <LogOut className="size-[18px] transition-transform duration-300 group-hover:translate-x-0.5" /> Log out
                </button>
              </motion.div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function TopBar({ onMenu, onSearch }: { onMenu: () => void; onSearch: () => void }) {
  const user = useUser();
  const now = useNow(60_000);

  // Gains a shadow once the page scrolls. Only flips state when crossing the line.
  const { scrollY } = useScroll();
  const [raised, setRaised] = useState(false);
  useMotionValueEvent(scrollY, 'change', (y) => {
    const next = y > 8;
    if (next !== raised) setRaised(next);
  });

  return (
    <header className="sticky top-0 z-30">
      {/* glass ground + a shadow and hairline that fade in on scroll (opacity only) */}
      <div aria-hidden="true" className="absolute inset-0 bg-cream/75 backdrop-blur-xl" />
      <div
        aria-hidden="true"
        className={cn(
          'absolute inset-0 shadow-[0_14px_30px_-22px_rgba(42,26,10,.45)] transition-opacity duration-500',
          raised ? 'opacity-100' : 'opacity-0',
        )}
      />
      <div
        aria-hidden="true"
        className={cn(
          'absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-gold/50 to-transparent transition-opacity duration-500',
          raised ? 'opacity-100' : 'opacity-60',
        )}
      />

      <div className="relative grid h-[72px] grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 sm:px-6 lg:px-10">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onMenu}
            aria-label="Open menu"
            className="focus-ring grid size-11 shrink-0 place-items-center rounded-full border border-gold/45 bg-white/60 text-ink lg:hidden"
          >
            <Menu className="size-5" />
          </button>
          <Link to="/" className="focus-ring group flex min-w-0 items-center gap-2 rounded-lg" aria-label="AamX Enterprises home">
            <MangoMark className="size-8 shrink-0 transition-transform duration-500 ease-juicy group-hover:-rotate-12" />
            <span className="truncate font-display text-[20px] font-semibold tracking-[-0.01em] text-ink">
              Aam<span className="italic text-gold-deep">X</span>
              <span className="hidden sm:inline"> Enterprises</span>
            </span>
          </Link>
        </div>

        {/* ⌘K search */}
        <button
          type="button"
          onClick={onSearch}
          aria-label="Search modules"
          aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}
          className="focus-ring group hidden h-11 w-[min(400px,32vw)] items-center gap-3 rounded-full border border-gold/35 bg-white/60 px-4 text-left text-[13.5px] font-semibold text-ink-soft shadow-[inset_0_1px_0_rgba(255,255,255,.8)] transition-[border-color,background-color] duration-300 hover:border-gold hover:bg-white/85 md:flex"
        >
          <Search aria-hidden="true" className="size-[17px] text-gold-deep transition-transform duration-300 group-hover:scale-110" />
          <span className="flex-1 truncate">Search modules…</span>
          <kbd className="rounded-md border border-gold/40 bg-cream px-1.5 py-0.5 font-sans text-[11px] font-bold text-ink-soft">
            {isMac ? '⌘' : 'Ctrl'} K
          </kbd>
        </button>

        <div className="col-start-3 flex items-center justify-end gap-3">
          <div className="hidden items-center gap-2 rounded-full border border-gold/30 bg-white/50 px-3.5 py-2 text-[12.5px] font-bold text-ink 2xl:flex">
            <CalendarDays aria-hidden="true" className="size-4 text-gold-deep" />
            <time dateTime={now.toISOString()}>{formatLongDate(now)}</time>
          </div>
          <button
            type="button"
            onClick={onSearch}
            aria-label="Search modules"
            className="focus-ring grid size-11 shrink-0 place-items-center rounded-full border border-gold/45 bg-white/60 text-ink md:hidden"
          >
            <Search className="size-[18px]" />
          </button>
          <div className="hidden text-right leading-tight sm:block">
            <p className="text-[14px] font-bold text-ink">{user.name}</p>
            <div className="mt-1">
              <RoleBadge />
            </div>
          </div>
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
