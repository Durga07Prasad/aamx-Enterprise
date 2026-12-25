import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { CircleCheck, Info, X } from 'lucide-react';
import { LeafGlyph } from '../brand/icons';
import { ease } from '../../lib/motion';

type Tone = 'success' | 'error' | 'info';
interface ToastItem {
  id: number;
  title: string;
  description?: string;
  tone: Tone;
}

interface ToastApi {
  toast: (t: { title: string; description?: string; tone?: Tone }) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const TONE = {
  success: { icon: CircleCheck, ring: 'border-leaf/25', iconColor: 'text-leaf', bar: 'bg-leaf' },
  error: { icon: LeafGlyph, ring: 'border-flame/35', iconColor: 'text-ember', bar: 'bg-flame' },
  info: { icon: Info, ring: 'border-gold/45', iconColor: 'text-gold-deep', bar: 'bg-gold' },
} as const;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);

  const dismiss = useCallback((id: number) => setItems((all) => all.filter((t) => t.id !== id)), []);

  const toast = useCallback<ToastApi['toast']>(
    ({ title, description, tone = 'success' }) => {
      const id = ++seq.current;
      setItems((all) => [...all.slice(-2), { id, title, description, tone }]);
      window.setTimeout(() => dismiss(id), 4200);
    },
    [dismiss],
  );

  const api = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {createPortal(
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-0 z-[90] flex flex-col items-center gap-3 p-4 sm:inset-x-auto sm:right-0 sm:items-end sm:p-6"
        >
          <AnimatePresence initial={false}>
            {items.map((t) => {
              const tone = TONE[t.tone];
              const Icon = tone.icon;
              return (
                <motion.div
                  key={t.id}
                  layout
                  initial={{ opacity: 0, y: 24, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, x: 40, transition: { duration: 0.25 } }}
                  transition={{ duration: 0.45, ease }}
                  className={`glass pointer-events-auto relative flex w-full max-w-[380px] items-start gap-3 overflow-hidden rounded-2xl border p-4 pr-11 ${tone.ring}`}
                >
                  <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1 ${tone.bar}`} />
                  <Icon className={`mt-0.5 size-5 shrink-0 ${tone.iconColor}`} />
                  <div className="min-w-0">
                    <p className="text-[14.5px] font-bold text-ink">{t.title}</p>
                    {t.description && <p className="mt-0.5 text-[13px] font-medium text-ink-soft">{t.description}</p>}
                  </div>
                  <button
                    type="button"
                    aria-label="Dismiss"
                    onClick={() => dismiss(t.id)}
                    className="focus-ring absolute right-2.5 top-2.5 grid size-7 place-items-center rounded-full text-ink-soft hover:bg-ink/5"
                  >
                    <X className="size-4" />
                  </button>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx.toast;
}
