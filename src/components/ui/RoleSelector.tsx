import { useRef, type KeyboardEvent } from 'react';
import { motion } from 'motion/react';
import { ROLES, ROLE_META, type Role } from '../../auth/roles';
import { ROLE_ICON } from '../brand/icons';
import { cn } from '../../lib/cn';
import { springPill } from '../../lib/motion';

/**
 * Segmented control for Super Admin | Admin | User.
 * The active pill slides between options (shared layoutId).
 * Keyboard: arrow keys move the selection, as in a radio group.
 */
export function RoleSelector({ value, onChange }: { value: Role; onChange: (r: Role) => void }) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? ROLES.length - 1 : (index + step + ROLES.length) % ROLES.length;
    onChange(ROLES[next]!);
    refs.current[next]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label="Sign in as"
      className="relative grid grid-cols-3 gap-1 rounded-[18px] border border-gold/35 bg-[#F6EBD5]/70 p-1.5"
    >
      {ROLES.map((r, i) => {
        const active = r === value;
        const meta = ROLE_META[r];
        const Icon = ROLE_ICON[r];
        return (
          <button
            key={r}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(r)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              'focus-ring relative z-0 flex h-[58px] flex-col items-center justify-center gap-1 rounded-[13px] px-1 text-[12.5px] font-bold transition-colors duration-300 sm:h-12 sm:flex-row sm:gap-2 sm:text-[13px]',
              active ? 'text-ink' : 'text-ink-soft hover:text-ink',
            )}
          >
            {active && (
              <motion.span
                layoutId="role-pill"
                transition={springPill}
                className="absolute inset-0 -z-10 rounded-[13px] border bg-white shadow-[0_8px_20px_-12px_rgba(42,26,10,.45)]"
                style={{ borderColor: `${meta.accent}AA` }}
              />
            )}
            <motion.span
              animate={active ? { scale: [1, 1.25, 1], rotate: [0, -10, 0] } : { scale: 1, rotate: 0 }}
              transition={{ duration: 0.5 }}
              style={{ color: active ? meta.accentText : undefined }}
              className="inline-flex"
            >
              <Icon size={17} />
            </motion.span>
            <span className="whitespace-nowrap">{meta.label}</span>
          </button>
        );
      })}
    </div>
  );
}
