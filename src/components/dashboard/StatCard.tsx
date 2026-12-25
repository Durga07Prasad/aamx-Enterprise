import { useRef } from 'react';
import { useInView } from 'motion/react';
import type { LucideIcon } from 'lucide-react';
import { useCountUpText } from '../../lib/hooks';
import { fadeUp, SPRING } from '../../lib/motion';
import { JuiceFill } from '../effects/Juice';
import { TiltCard } from '../motion/TiltCard';
import { formatINRWhole } from '../../lib/format';

interface StatCardProps {
  label: string;
  value: number;
  icon: LucideIcon;
  currency?: boolean;
  sub?: string;
  accent?: string;
}

/**
 * Stat card: tilts towards the mouse with a soft glare, its number counts up
 * the first time it scrolls into view, and a little juice rises in the
 * bottom of the card.
 */
export function StatCard({ label, value, icon: Icon, currency, sub, accent = '#F4A300' }: StatCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  const numRef = useRef<HTMLSpanElement>(null);
  const format = (n: number) => (currency ? formatINRWhole(n) : Math.round(n).toLocaleString('en-IN'));
  useCountUpText(numRef, value, inView, format);

  return (
    <TiltCard variants={fadeUp} max={7} radius="rounded-[24px]" whileHover={{ y: -4 }} transition={SPRING.lift}>
      <div ref={ref} className="glass group relative h-full overflow-hidden rounded-[24px] p-5">
        <JuiceFill play={inView} color={accent} />
        {/* decorative leaf */}
        <svg
          aria-hidden="true"
          viewBox="0 0 120 60"
          className="pointer-events-none absolute -bottom-5 -right-10 h-20 w-40 -rotate-12 opacity-[0.09] transition-transform duration-700 group-hover:rotate-0"
        >
          <path d="M2 30C30 6 80 2 118 30 80 58 30 54 2 30z" fill={accent} />
          <path d="M4 30h112" stroke="#2A1A0A" strokeWidth="1.5" />
        </svg>
        <div className="relative flex items-center gap-3">
          <span
            className="grid size-10 place-items-center rounded-xl border transition-transform duration-500 ease-juicy group-hover:-rotate-6 group-hover:scale-110"
            style={{ borderColor: `${accent}66`, background: `${accent}1A`, color: '#1F4D2B' }}
          >
            <Icon className="size-[19px]" />
          </span>
          <span className="text-[12px] font-bold uppercase tracking-[0.14em] text-ink-soft">{label}</span>
        </div>
        <div className="relative mt-4 font-display text-[32px] font-semibold leading-none tracking-[-0.01em] tabular text-ink" aria-live="off">
          <span className="sr-only">{currency ? formatINRWhole(value) : value.toLocaleString('en-IN')}</span>
          <span aria-hidden="true" ref={numRef}>{format(0)}</span>
        </div>
        {sub && <p className="relative mt-2 text-[13px] font-semibold text-ink-soft">{sub}</p>}
        <span
          aria-hidden="true"
          className="absolute inset-x-5 bottom-0 h-[3px] origin-left scale-x-0 rounded-full transition-transform duration-700 group-hover:scale-x-100"
          style={{ background: `linear-gradient(90deg, ${accent}, #C9A24B)` }}
        />
      </div>
    </TiltCard>
  );
}
