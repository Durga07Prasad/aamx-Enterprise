import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { EllipsisVertical } from 'lucide-react';
import { AamwalaButton } from './AamwalaButton';
import { ease } from '../../lib/motion';

export interface MenuItem {
  label: string;
  icon?: ReactNode;
  /** Left out for a line that only says something. */
  onSelect?: () => void;
}

/** The ⋮ button at the end of a row, with its short list of actions. */
export function RowMenu({ label, items }: { label: string; items: MenuItem[] }) {
  const [at, setAt] = useState<{ top?: number; bottom?: number; right: number } | null>(null);
  const anchor = useRef<HTMLSpanElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  const toggle = () => {
    if (at) return setAt(null);
    const r = anchor.current!.getBoundingClientRect();
    const right = window.innerWidth - r.right;
    // opens upwards when there is no room below
    const up = r.bottom + items.length * 44 + 24 > window.innerHeight;
    setAt(up ? { bottom: window.innerHeight - r.top + 6, right } : { top: r.bottom + 6, right });
  };

  useEffect(() => {
    if (!at) return;
    const close = () => setAt(null);
    const outside = (e: Event) => {
      const t = e.target as Node;
      if (!menu.current?.contains(t) && !anchor.current?.contains(t)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      close();
      anchor.current?.querySelector('button')?.focus();
    };
    menu.current?.querySelector('button')?.focus();
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [at]);

  return (
    <span ref={anchor} className="inline-flex">
      <AamwalaButton size="icon" variant="ghost" aria-label={label} title="More" aria-haspopup="menu" aria-expanded={!!at} onClick={toggle}>
        <EllipsisVertical className="size-[18px]" />
      </AamwalaButton>
      {at &&
        createPortal(
          <motion.div
            ref={menu}
            role="menu"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.18, ease }}
            style={at}
            className="fixed z-[60] min-w-[240px] rounded-2xl border border-gold/50 bg-cream p-1.5 shadow-[0_18px_44px_-14px_rgba(27,18,8,.45)]"
          >
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                disabled={!item.onSelect}
                onClick={() => {
                  setAt(null);
                  item.onSelect?.();
                }}
                className="focus-ring flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-[14px] font-bold text-ink transition hover:bg-white disabled:cursor-default disabled:text-ink-soft disabled:hover:bg-transparent"
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </motion.div>,
          document.body,
        )}
    </span>
  );
}
