import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarDays, LogOut, Menu, User as UserIcon } from 'lucide-react';
import { useAuth, useUser } from '../../auth/AuthContext';
import { ROLE_META } from '../../auth/roles';
import { formatLongDate, initials } from '../../lib/format';
import { useNow } from '../../lib/hooks';
import { ease } from '../../lib/motion';
import { MangoMark } from '../brand/MangoMark';
import { ROLE_ICON } from '../brand/icons';

export function RoleBadge({ compact }: { compact?: boolean }) {
  const user = useUser();
  const meta = ROLE_META[user.role];
  const Icon = ROLE_ICON[user.role];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-extrabold uppercase tracking-[0.12em]"
      style={{ borderColor: `${meta.accent}66`, background: meta.tint, color: meta.accentText }}
    >
      <Icon size={13} />
      {!compact && meta.badge}
    </span>
  );
}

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
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${user.name}`}
        onClick={() => setOpen((o) => !o)}
        className="focus-ring grid size-11 place-items-center rounded-full bg-leaf font-display text-[17px] font-semibold text-cream ring-2 ring-gold/60 ring-offset-2 ring-offset-cream transition hover:ring-gold"
      >
        {initials(user.name)}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.22, ease }}
            style={{ originX: 1, originY: 0 }}
            className="glass absolute right-0 top-[calc(100%+10px)] z-50 w-60 rounded-2xl p-2"
          >
            <Link
              role="menuitem"
              to="/profile"
              onClick={() => setOpen(false)}
              className="focus-ring flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-semibold text-ink hover:bg-saffron/10"
            >
              <UserIcon className="size-[18px] text-leaf" /> Profile
            </Link>
            <button
              role="menuitem"
              type="button"
              onClick={doLogout}
              className="focus-ring flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-semibold text-ember hover:bg-flame/10"
            >
              <LogOut className="size-[18px]" /> Log out
            </button>
            <div className="mt-1 border-t border-gold/25 px-3 pb-1.5 pt-3">
              <p className="truncate text-[14px] font-bold text-ink">{user.name}</p>
              <p className="text-[12.5px] font-semibold text-ink-soft">{ROLE_META[user.role].badge}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function TopBar({ onMenu }: { onMenu: () => void }) {
  const user = useUser();
  const now = useNow(60_000);

  return (
    <header className="sticky top-0 z-30 border-b border-gold/25 bg-cream/80 backdrop-blur-xl">
      {/* Three columns: logo on the left, date centred, account on the right. */}
      <div className="grid h-[72px] grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 sm:px-6 lg:px-10">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onMenu}
            aria-label="Open menu"
            className="focus-ring grid size-11 shrink-0 place-items-center rounded-full border border-gold/45 bg-white/60 text-ink lg:hidden"
          >
            <Menu className="size-5" />
          </button>
          <Link to="/" className="focus-ring flex min-w-0 items-center gap-2 rounded-lg" aria-label="AamX Enterprises home">
            <MangoMark className="size-8 shrink-0" />
            <span className="truncate font-display text-[20px] font-semibold text-ink">
              Aam<span className="italic text-gold-deep">X</span>
              <span className="hidden sm:inline"> Enterprises</span>
            </span>
          </Link>
        </div>

        <div className="hidden items-center gap-2 rounded-full border border-gold/35 bg-white/55 px-4 py-2 text-[13.5px] font-bold text-ink md:flex">
          <CalendarDays aria-hidden="true" className="size-4 text-gold-deep" />
          <time dateTime={now.toISOString()}>{formatLongDate(now)}</time>
        </div>

        <div className="col-start-3 flex items-center justify-end gap-3">
          <div className="hidden text-right leading-tight sm:block">
            <p className="text-[14px] font-bold text-ink">{user.name}</p>
            <div className="mt-1">
              <RoleBadge />
            </div>
          </div>
          <span className="sm:hidden">
            <RoleBadge compact />
          </span>
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
