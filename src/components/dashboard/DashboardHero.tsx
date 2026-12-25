import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { fadeUp } from '../../lib/motion';
import { useSvgId } from '../../lib/hooks';

/** Greeting banner at the top of each dashboard, with a gently swaying mango. */
export function DashboardHero({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow: ReactNode;
  title: ReactNode;
  subtitle: ReactNode;
  children?: ReactNode;
}) {
  const id = useSvgId('hero');
  return (
    <motion.section
      variants={fadeUp}
      className="relative mb-8 overflow-hidden rounded-[30px] border border-gold/40 p-7 text-cream shadow-[0_30px_60px_-30px_rgba(20,56,32,.8)] sm:p-9"
      style={{
        background:
          'radial-gradient(90% 140% at 100% 0%, rgba(244,163,0,.35), transparent 55%), linear-gradient(135deg, #1F4D2B 0%, #143820 60%, #0F2C19 100%)',
      }}
    >
      {/* faint leaf pattern */}
      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full opacity-[0.07]">
        <defs>
          <pattern id={`${id}-p`} width="90" height="90" patternUnits="userSpaceOnUse" patternTransform="rotate(-20)">
            <path d="M10 45C25 30 50 28 70 45 50 62 25 60 10 45z" fill="none" stroke="#EAD7A6" strokeWidth="1.2" />
            <path d="M12 45h56" stroke="#EAD7A6" strokeWidth="0.8" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id}-p)`} />
      </svg>

      {/* hanging mango */}
      <div aria-hidden="true" className="pointer-events-none absolute -top-2 right-6 hidden w-36 sm:block lg:right-14 lg:w-44">
        <div className="sway-soft">
          <svg viewBox="0 0 120 190">
            <defs>
              <radialGradient id={`${id}-m`} cx="36%" cy="32%" r="75%">
                <stop offset="0" stopColor="#FFE38F" />
                <stop offset=".55" stopColor="#F4A300" />
                <stop offset="1" stopColor="#E0661A" />
              </radialGradient>
              <radialGradient id={`${id}-b`} cx="78%" cy="28%" r="55%">
                <stop offset="0" stopColor="#E8481C" stopOpacity=".6" />
                <stop offset="1" stopColor="#E8481C" stopOpacity="0" />
              </radialGradient>
            </defs>
            <path d="M60 0v58" stroke="#C9A24B" strokeWidth="2" />
            <path d="M60 52c10-12 26-16 42-11-8 13-25 17-42 11z" fill="#2F6B3A" />
            <path d="M60 52c-9-9-24-12-38-7 8 11 23 13 38 7z" fill="#24573A" />
            <path
              d="M61 66c22-2 36 16 35 39-1 24-18 40-37 40-18 0-31-13-32-31-1-20 9-32 16-39 6-6 11-9 18-9z"
              fill={`url(#${id}-m)`}
            />
            <path
              d="M61 66c22-2 36 16 35 39-1 24-18 40-37 40-18 0-31-13-32-31-1-20 9-32 16-39 6-6 11-9 18-9z"
              fill={`url(#${id}-b)`}
            />
            <ellipse cx="48" cy="92" rx="6" ry="13" transform="rotate(-24 48 92)" fill="#fff" opacity=".38" />
          </svg>
        </div>
      </div>

      <div className="relative max-w-2xl">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-[12px] font-bold uppercase tracking-[0.2em] text-gold-soft">
          {eyebrow}
        </div>
        <h1 className="font-display text-[34px] font-semibold leading-[1.08] tracking-tight sm:text-[44px]">{title}</h1>
        <p className="mt-3 max-w-xl text-[15px] font-medium leading-relaxed text-cream/85">{subtitle}</p>
        {children && <div className="mt-6 flex flex-wrap gap-3">{children}</div>}
      </div>
    </motion.section>
  );
}
