import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { CornerDownLeft, LayoutDashboard, Search, User as UserIcon, type LucideIcon } from 'lucide-react';
import { useUser } from '../../auth/AuthContext';
import { ROLE_HOME } from '../../auth/roles';
import { MODULE_GROUPS, modulePath, modulesFor } from '../../lib/modules';
import { cn } from '../../lib/cn';
import { EASE, SPRING } from '../../lib/motion';
import { useLockBodyScroll } from '../../lib/hooks';

interface Item {
  key: string;
  label: string;
  hint: string;
  group: string;
  to: string;
  icon: LucideIcon;
  soon?: boolean;
}

/**
 * ⌘K / Ctrl+K: jump to any module the signed-in role may open.
 * Lazy-loaded (see AppLayout). Combobox + listbox semantics; ↑ ↓ move,
 * Enter opens, Esc closes and focus returns to where it was.
 */
export default function CommandPalette({ onClose }: { onClose: () => void }) {
  const user = useUser();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const uid = useId().replace(/:/g, '');
  useLockBodyScroll(true);

  const all = useMemo<Item[]>(() => {
    const base: Item[] = [
      { key: 'home', label: 'Overview', hint: 'Your dashboard', group: 'Go to', to: ROLE_HOME[user.role], icon: LayoutDashboard },
      { key: 'profile', label: 'My profile', hint: 'Your name and mobile number', group: 'Go to', to: '/profile', icon: UserIcon },
    ];
    const mods = modulesFor(user.role).map<Item>((m) => ({
      key: m.slug,
      label: m.label,
      hint: m.description,
      group: MODULE_GROUPS.find((g) => g.id === m.group)?.title ?? 'Modules',
      to: modulePath(m.slug),
      icon: m.icon,
      soon: m.status === 'soon',
    }));
    return [...base, ...mods];
  }, [user.role]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return all;
    // every word must appear somewhere in the label, hint or group
    const words = q.split(/\s+/);
    return all.filter((i) => {
      const hay = `${i.label} ${i.hint} ${i.group}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [all, query]);

  // Focus the search box on open; give focus back on close.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    inputRef.current?.focus();
    return () => previous?.focus?.();
  }, []);

  useEffect(() => setActive(0), [query]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const open = (item: Item | undefined) => {
    if (!item) return;
    onClose();
    navigate(item.to);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => (results.length ? (a + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => (results.length ? (a - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      open(results[active]);
    } else if (e.key === 'Tab') {
      // the search box is the only stop: keep focus inside the dialog
      e.preventDefault();
      inputRef.current?.focus();
    }
  };

  // group headings, in result order
  let lastGroup = '';

  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center px-4 pt-[12vh]" onKeyDown={onKeyDown}>
      <motion.div
        aria-hidden="true"
        className="absolute inset-0 bg-[#1b1208]/45 backdrop-blur-[2px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, transition: { duration: 0.18 } }}
        onClick={onClose}
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Search modules"
        className="glass relative w-full max-w-[640px] overflow-hidden rounded-[24px] shadow-[0_40px_90px_-30px_rgba(42,26,10,.55)]"
        initial={{ opacity: 0, scale: 0.96, y: -10 }}
        animate={{ opacity: 1, scale: 1, y: 0, transition: SPRING.soft }}
        exit={{ opacity: 0, scale: 0.97, y: -6, transition: { duration: 0.16, ease: EASE.out } }}
      >
        <div className="flex items-center gap-3 border-b border-gold/25 px-5">
          <Search aria-hidden="true" className="size-5 shrink-0 text-gold-deep" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            role="combobox"
            aria-expanded="true"
            aria-controls={`${uid}-list`}
            aria-activedescendant={results[active] ? `${uid}-${results[active].key}` : undefined}
            aria-autocomplete="list"
            aria-label="Search modules"
            placeholder="Search modules, ledgers, settings…"
            className="h-16 min-w-0 flex-1 bg-transparent text-[16px] font-medium text-ink outline-none placeholder:text-ink-soft/60"
          />
          <kbd className="hidden rounded-md border border-gold/40 bg-white/70 px-2 py-0.5 text-[11px] font-bold text-ink-soft sm:block">
            Esc
          </kbd>
        </div>

        <ul ref={listRef} id={`${uid}-list`} role="listbox" aria-label="Results" className="thin-scroll max-h-[min(56vh,440px)] overflow-y-auto p-2">
          {results.length === 0 && (
            <li className="px-4 py-10 text-center text-[14px] font-semibold text-ink-soft" role="presentation">
              No modules match “{query.trim()}”.
            </li>
          )}
          {results.map((item, i) => {
            const Icon = item.icon;
            const heading = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            const isActive = i === active;
            return (
              <li key={item.key} role="presentation">
                {heading && (
                  <p
                    role="presentation"
                    className="px-3 pb-1.5 pt-3 text-[10.5px] font-extrabold uppercase tracking-[0.22em] text-gold-deep first:pt-1"
                  >
                    {heading}
                  </p>
                )}
                <div
                  id={`${uid}-${item.key}`}
                  role="option"
                  aria-selected={isActive}
                  data-index={i}
                  onPointerMove={() => !isActive && setActive(i)}
                  onClick={() => open(item)}
                  className="relative flex cursor-pointer items-center gap-3.5 rounded-2xl px-3 py-2.5"
                >
                  {isActive && (
                    <motion.span
                      layoutId={`${uid}-active`}
                      className="absolute inset-0 rounded-2xl border border-gold/40 bg-[linear-gradient(100deg,#FFF6E0,#FFE6AE)]"
                      transition={SPRING.pill}
                    />
                  )}
                  <span
                    className={cn(
                      'relative grid size-10 shrink-0 place-items-center rounded-xl border transition-colors duration-200',
                      isActive ? 'border-gold/60 bg-ivory text-leaf' : 'border-gold/30 bg-cream/70 text-leaf/80',
                    )}
                  >
                    <Icon className="size-[18px]" />
                  </span>
                  <span className="relative min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-[14.5px] font-bold text-ink">
                      <span className="truncate">{item.label}</span>
                      {item.soon && (
                        <span className="rounded-full border border-leaf/15 bg-leaf/[0.07] px-1.5 py-px text-[9.5px] font-extrabold uppercase tracking-wider text-leaf">
                          Soon
                        </span>
                      )}
                    </span>
                    <span className="block truncate text-[12.5px] font-medium text-ink-soft">{item.hint}</span>
                  </span>
                  <CornerDownLeft
                    aria-hidden="true"
                    className={cn(
                      'relative size-4 shrink-0 text-gold-deep transition-[opacity,transform] duration-200',
                      isActive ? 'translate-x-0 opacity-100' : '-translate-x-1 opacity-0',
                    )}
                  />
                </div>
              </li>
            );
          })}
        </ul>

        <div className="flex items-center gap-4 border-t border-gold/20 bg-cream/60 px-5 py-2.5 text-[11.5px] font-semibold text-ink-soft">
          <span className="flex items-center gap-1.5">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> move
          </span>
          <span className="flex items-center gap-1.5">
            <Kbd>↵</Kbd> open
          </span>
          <span className="ml-auto hidden sm:inline">AamX Enterprises</span>
        </div>
      </motion.div>
    </div>
  );
}

function Kbd({ children }: { children: string }) {
  return (
    <kbd className="grid min-w-5 place-items-center rounded-md border border-gold/40 bg-white/80 px-1 py-px text-[11px] font-bold text-ink">
      {children}
    </kbd>
  );
}
