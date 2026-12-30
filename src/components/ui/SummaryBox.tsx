import { useRef } from 'react';
import { motion, useInView } from 'motion/react';
import type { LucideIcon } from 'lucide-react';
import { formatINRWhole } from '../../lib/format';
import { useCountUp } from '../../lib/hooks';
import { fadeUp } from '../../lib/motion';

/** A total with how many records make it up. */
export function SummaryBox({
  label,
  amount,
  count,
  noun,
  icon: Icon,
  accent,
  highlight,
}: {
  label: string;
  amount: number;
  count: number;
  /** "voucher", "receipt" */
  noun: string;
  icon: LucideIcon;
  accent: string;
  highlight?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true });
  const shown = useCountUp(amount, inView, 1.2);
  return (
    <motion.div
      ref={ref}
      variants={fadeUp}
      className={
        highlight
          ? 'relative overflow-hidden rounded-[22px] border border-gold/50 p-5 text-cream shadow-[0_20px_40px_-24px_rgba(20,56,32,.9)]'
          : 'glass relative overflow-hidden rounded-[22px] p-5'
      }
      style={highlight ? { background: 'linear-gradient(135deg,#1F4D2B,#143820)' } : undefined}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className="grid size-10 place-items-center rounded-xl border"
          style={highlight ? { borderColor: 'rgba(234,215,166,.4)', color: '#EAD7A6' } : { borderColor: `${accent}55`, background: `${accent}14`, color: '#1F4D2B' }}
        >
          <Icon className="size-[19px]" />
        </span>
        <span
          className={highlight ? 'rounded-full bg-white/10 px-2.5 py-1 text-[11.5px] font-extrabold text-gold-soft' : 'rounded-full bg-ink/[0.05] px-2.5 py-1 text-[11.5px] font-extrabold text-ink-soft'}
        >
          {count} {count === 1 ? noun : `${noun}s`}
        </span>
      </div>
      <p className={highlight ? 'mt-4 text-[12.5px] font-bold uppercase tracking-[0.12em] text-gold-soft' : 'mt-4 text-[12.5px] font-bold uppercase tracking-[0.12em] text-ink-soft'}>
        {label}
      </p>
      <p className="mt-1 font-display text-[26px] font-semibold leading-none tabular">
        <span className="sr-only">{formatINRWhole(amount)}</span>
        <span aria-hidden="true">{formatINRWhole(shown)}</span>
      </p>
      <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: accent, opacity: highlight ? 0.8 : 0.55 }} />
    </motion.div>
  );
}
