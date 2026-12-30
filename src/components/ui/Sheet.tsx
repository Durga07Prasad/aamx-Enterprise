import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { cn } from '../../lib/cn';
import { useLockBodyScroll, useMediaQuery } from '../../lib/hooks';
import { ease } from '../../lib/motion';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Sticky footer (actions). */
  footer?: ReactNode;
  children: ReactNode;
  size?: 'md' | 'lg';
  /** A click outside does not close it, so a half-filled form isn't lost. */
  keepOpen?: boolean;
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Open sheets, oldest first: only the top one answers Esc and keeps focus inside. */
const openSheets: string[] = [];

/**
 * A sheet that slides over the page: from the right on tablets/desktops,
 * up from the bottom on phones. Esc closes it; focus stays inside while open.
 */
export function Sheet({ open, onClose, title, subtitle, footer, children, size = 'md', keepOpen }: SheetProps) {
  const wide = useMediaQuery('(min-width: 640px)');
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useLockBodyScroll(open);

  // Depends on `open` only, so parent re-renders never move focus.
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const t = window.setTimeout(() => {
      const first = panelRef.current?.querySelector<HTMLElement>('[data-autofocus]') ?? panelRef.current;
      first?.focus();
    }, 60);
    openSheets.push(titleId);
    const onKey = (e: KeyboardEvent) => {
      if (openSheets[openSheets.length - 1] !== titleId) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeRef.current();
      }
      if (e.key === 'Tab' && panelRef.current) {
        const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
        if (!items.length) return;
        const first = items[0]!;
        const last = items[items.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('keydown', onKey);
      openSheets.splice(openSheets.lastIndexOf(titleId), 1);
      previous?.focus?.();
    };
  }, [open]);

  const offscreen = wide ? { x: '104%', y: 0 } : { x: 0, y: '104%' };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70]">
          <motion.div
            className="absolute inset-0 bg-[#1b1208]/45 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            onClick={keepOpen ? undefined : onClose}
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            initial={{ ...offscreen, opacity: 0.6 }}
            animate={{ x: 0, y: 0, opacity: 1 }}
            exit={{ ...offscreen, opacity: 0.6 }}
            transition={{ duration: 0.5, ease }}
            className={cn(
              'absolute flex flex-col overflow-hidden bg-cream shadow-[0_30px_80px_-20px_rgba(27,18,8,.55)] outline-none',
              'inset-x-0 bottom-0 max-h-[94dvh] rounded-t-[28px] border-t border-gold/50',
              'sm:inset-y-3 sm:left-auto sm:right-3 sm:max-h-none sm:rounded-[28px] sm:border',
              size === 'lg' ? 'sm:w-[min(720px,calc(100vw-24px))]' : 'sm:w-[min(560px,calc(100vw-24px))]',
            )}
          >
            {/* gold hairline + soft glow */}
            <div aria-hidden="true" className="h-1 w-full bg-[linear-gradient(90deg,#C9A24B,#F4A300,#C9A24B)]" />
            <div className="flex items-start justify-between gap-4 border-b border-gold/25 px-6 pb-4 pt-5">
              <div className="min-w-0">
                <h2 id={titleId} className="font-display text-[22px] font-semibold leading-tight text-ink">
                  {title}
                </h2>
                {subtitle && <div className="mt-1 text-[13.5px] font-medium text-ink-soft">{subtitle}</div>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="focus-ring grid size-10 shrink-0 place-items-center rounded-full border border-gold/40 bg-white/70 text-ink transition hover:rotate-90 hover:border-gold"
              >
                <X className="size-[18px]" />
              </button>
            </div>
            <div className="thin-scroll flex-1 overflow-y-auto px-6 py-5">{children}</div>
            {footer && (
              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-gold/25 bg-ivory/80 px-6 py-4">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
