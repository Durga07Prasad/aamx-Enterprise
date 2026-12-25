import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Trash } from 'lucide-react';
import { AamwalaButton } from './AamwalaButton';
import { useLockBodyScroll } from '../../lib/hooks';
import { ease } from '../../lib/motion';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  body: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Icon in the header badge and on the confirm button (defaults to a bin). */
  icon?: ReactNode;
  /** Shows a loader on the confirm button while the action runs. */
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** In-page confirmation (no browser confirm()), used before deleting records. */
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel = 'Delete',
  cancelLabel = 'Keep it',
  icon,
  busy,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const glyph = icon ?? <Trash className="size-5" />;
  const titleId = useId();
  const cancelRef = useRef<HTMLDivElement>(null);
  const cancelFn = useRef(onCancel);
  cancelFn.current = onCancel;
  useLockBodyScroll(open);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const t = window.setTimeout(() => cancelRef.current?.querySelector('button')?.focus(), 50);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        cancelFn.current();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('keydown', onKey, true);
      previous?.focus?.();
    };
  }, [open]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] grid place-items-center p-4">
          <motion.div
            className="absolute inset-0 bg-[#1b1208]/50 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCancel}
          />
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={{ opacity: 0, scale: 0.92, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.35, ease }}
            className="glass relative w-full max-w-[420px] rounded-[26px] p-7"
          >
            <div className="mb-4 grid size-12 place-items-center rounded-2xl border border-flame/30 bg-[#FFF1E8] text-ember">
              {glyph}
            </div>
            <h2 id={titleId} className="font-display text-[22px] font-semibold text-ink">
              {title}
            </h2>
            <div className="mt-2 text-[14.5px] font-medium leading-relaxed text-ink-soft">{body}</div>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <div ref={cancelRef}>
                <AamwalaButton variant="ghost" onClick={onCancel}>
                  {cancelLabel}
                </AamwalaButton>
              </div>
              <AamwalaButton variant="danger" icon={icon ? undefined : <Trash className="size-4" />} loading={busy} onClick={onConfirm}>
                {confirmLabel}
              </AamwalaButton>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
