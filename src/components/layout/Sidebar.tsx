import type { ReactNode } from 'react';
import { NavLink } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { LayoutDashboard, User as UserIcon, X } from 'lucide-react';
import { usePendingAccountCount, useUser } from '../../auth/AuthContext';
import { ROLE_HOME, ROLE_META } from '../../auth/roles';
import { MODULE_GROUPS, modulePath, modulesFor } from '../../lib/modules';
import { cn } from '../../lib/cn';
import { ease } from '../../lib/motion';
import { useLockBodyScroll } from '../../lib/hooks';
import { Wordmark } from '../brand/Wordmark';
import { ROLE_ICON } from '../brand/icons';

function NavItem({
  to,
  label,
  icon,
  soon,
  end,
  count,
}: {
  to: string;
  label: string;
  icon: ReactNode;
  soon?: boolean;
  end?: boolean;
  /** Items needing attention, e.g. account requests to review. */
  count?: number;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'group relative flex items-center gap-3 rounded-xl px-3 py-2 text-[13.5px] font-semibold outline-none transition-colors duration-200',
          'focus-visible:ring-2 focus-visible:ring-gold-soft',
          isActive ? 'text-ink' : 'text-cream/80 hover:bg-white/[0.06] hover:text-cream',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span
              layoutId="sidebar-active"
              className="absolute inset-0 -z-0 rounded-xl bg-[linear-gradient(100deg,#FFF3D6,#FFD27A)] shadow-[0_8px_20px_-12px_rgba(0,0,0,.6)]"
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            />
          )}
          <span className={cn('relative z-10 shrink-0', isActive ? 'text-leaf' : 'text-gold-soft/90')}>{icon}</span>
          <span className="relative z-10 min-w-0 flex-1 truncate">{label}</span>
          {soon && (
            <span
              className={cn(
                'relative z-10 rounded-full px-1.5 py-px text-[9.5px] font-extrabold uppercase tracking-wider',
                isActive ? 'bg-leaf/10 text-leaf' : 'bg-white/10 text-cream/70',
              )}
            >
              Soon
            </span>
          )}
          {!!count && (
            <span
              className="relative z-10 grid min-w-5 place-items-center rounded-full bg-saffron px-1.5 py-px text-[11px] font-extrabold tabular text-ink"
              aria-label={`${count} waiting`}
            >
              {count}
            </span>
          )}
        </>
      )}
    </NavLink>
  );
}

function SidebarBody({ onNavigate }: { onNavigate?: () => void }) {
  const user = useUser();
  const meta = ROLE_META[user.role];
  const RoleIcon = ROLE_ICON[user.role];
  const mods = modulesFor(user.role);
  const pendingAccounts = usePendingAccountCount();

  return (
    <div className="flex h-full flex-col" onClick={(e) => (e.target as HTMLElement).closest('a') && onNavigate?.()}>
      <div className="px-6 pb-5 pt-7">
        <Wordmark tone="cream" size="md" />
      </div>

      <div className="mx-4 mb-4 flex items-center gap-3 rounded-2xl border border-gold/30 bg-white/[0.06] px-3.5 py-3">
        <span className="grid size-9 place-items-center rounded-xl bg-gold/20 text-gold-soft">
          <RoleIcon size={18} />
        </span>
        <div className="min-w-0 leading-tight">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold-soft/90">Signed in as</p>
          <p className="truncate text-[14px] font-bold text-cream">{meta.badge}</p>
        </div>
      </div>

      <nav aria-label="Main" className="thin-scroll flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        <div className="space-y-0.5">
          <NavItem to={ROLE_HOME[user.role]} label="Overview" icon={<LayoutDashboard className="size-[17px]" />} end />
        </div>
        {MODULE_GROUPS.map((g) => {
          const items = mods.filter((m) => m.group === g.id);
          if (!items.length) return null;
          return (
            <div key={g.id}>
              <p className="mb-1.5 px-3 text-[10.5px] font-extrabold uppercase tracking-[0.22em] text-gold-soft/75">{g.title}</p>
              <div className="space-y-0.5">
                {items.map((m) => {
                  const Icon = m.icon;
                  return (
                    <NavItem
                      key={m.slug}
                      to={modulePath(m.slug)}
                      label={m.label}
                      icon={<Icon className="size-[17px]" />}
                      soon={m.status === 'soon'}
                      count={m.slug === 'accounts' ? pendingAccounts : undefined}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-white/10 px-3 py-4">
        <NavItem to="/profile" label="My profile" icon={<UserIcon className="size-[17px]" />} />
      </div>
    </div>
  );
}

const SIDEBAR_BG =
  'radial-gradient(120% 50% at 0% 0%, rgba(244,163,0,.16), transparent 60%), linear-gradient(180deg, #1F4D2B 0%, #173F23 55%, #10301A 100%)';

export function Sidebar({ mobileOpen, onClose }: { mobileOpen: boolean; onClose: () => void }) {
  useLockBodyScroll(mobileOpen);
  return (
    <>
      <aside
        className="fixed inset-y-0 left-0 z-40 hidden w-[284px] border-r border-gold/25 lg:block"
        style={{ background: SIDEBAR_BG }}
      >
        <SidebarBody />
      </aside>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-[60] lg:hidden">
            <motion.div
              className="absolute inset-0 bg-[#1b1208]/50 backdrop-blur-[2px]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
              className="absolute inset-y-0 left-0 w-[min(300px,86vw)] shadow-2xl"
              style={{ background: SIDEBAR_BG }}
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.45, ease }}
            >
              <button
                type="button"
                onClick={onClose}
                aria-label="Close menu"
                className="absolute right-3 top-6 z-10 grid size-9 place-items-center rounded-full border border-gold/40 text-cream outline-none focus-visible:ring-2 focus-visible:ring-gold-soft"
              >
                <X className="size-[18px]" />
              </button>
              <SidebarBody onNavigate={onClose} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
