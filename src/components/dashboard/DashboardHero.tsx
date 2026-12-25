import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { fadeUp, stagger } from '../../lib/motion';
import { useSvgId } from '../../lib/hooks';
import { SplitReveal } from '../motion/SplitReveal';
import { HeroMango } from '../three/HeroMango';

/** The hanging, gently swaying SVG mango: the fallback for (and the first frame before) the 3D mango. */
function HangingMango() {
  const id = useSvgId('hero');
  return (
    <div className="absolute -top-2 right-6 w-36 lg:right-14 lg:w-44">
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
  );
}

/**
 * Greeting banner at the top of each dashboard: the screen's one hero moment.
 * The headline rises line by line (GSAP SplitText), and a 3D mango floats on
 * the right on capable desktops (the SVG mango everywhere else).
 */
export function DashboardHero({
  eyebrow,
  date,
  title,
  subtitle,
  children,
}: {
  eyebrow: ReactNode;
  /** Shown after the eyebrow; on phones it drops to its own line. */
  date?: string;
  title: ReactNode;
  subtitle: ReactNode;
  children?: ReactNode;
}) {
  const id = useSvgId('hero');
  const titleClass = 'font-display text-[34px] font-semibold leading-[1.06] tracking-[-0.02em] sm:text-[46px]';
  return (
    <motion.section
      variants={fadeUp}
      className="relative isolate mb-8 overflow-hidden rounded-[30px] border border-gold/40 p-7 text-cream shadow-[0_40px_80px_-40px_rgba(20,56,32,.85),0_12px_30px_-18px_rgba(20,56,32,.6)] sm:p-9 lg:p-11"
      style={{
        background:
          'radial-gradient(90% 140% at 100% 0%, rgba(244,163,0,.32), transparent 55%), radial-gradient(60% 90% at 0% 100%, rgba(201,162,75,.16), transparent 60%), linear-gradient(135deg, #1F4D2B 0%, #143820 58%, #0E2A17 100%)',
      }}
    >
      {/* faint leaf pattern */}
      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 size-full opacity-[0.06]">
        <defs>
          <pattern id={`${id}-p`} width="90" height="90" patternUnits="userSpaceOnUse" patternTransform="rotate(-20)">
            <path d="M10 45C25 30 50 28 70 45 50 62 25 60 10 45z" fill="none" stroke="#EAD7A6" strokeWidth="1.2" />
            <path d="M12 45h56" stroke="#EAD7A6" strokeWidth="0.8" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id}-p)`} />
      </svg>

      {/* a slow band of light that crosses the banner now and then */}
      <span
        aria-hidden="true"
        className="hero-sheen pointer-events-none absolute inset-y-0 left-0 -z-10 w-1/3 bg-[linear-gradient(100deg,transparent,rgba(255,232,180,.09),transparent)]"
      />
      {/* gold hairline along the top edge */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-gold-soft/80 to-transparent"
      />

      <HeroMango
        className="pointer-events-none absolute inset-y-0 right-0 hidden w-[36%] max-w-[420px] sm:block"
        fallback={<HangingMango />}
      />

      <motion.div variants={stagger(0.08, 0.05)} className="relative max-w-2xl sm:max-w-[64%]">
        <motion.div
          variants={fadeUp}
          className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-bold uppercase tracking-[0.18em] text-gold-soft sm:inline-flex sm:rounded-full sm:border sm:border-gold-soft/25 sm:bg-white/[0.06] sm:px-3.5 sm:py-1.5 sm:text-[11.5px] sm:tracking-[0.2em]"
        >
          <span className="inline-flex items-center gap-2">{eyebrow}</span>
          {date && (
            <>
              <span aria-hidden="true" className="hidden opacity-60 sm:inline">
                ·
              </span>
              <span className="basis-full text-gold-soft/80 sm:basis-auto sm:text-gold-soft">{date}</span>
            </>
          )}
        </motion.div>
        {typeof title === 'string' ? (
          <SplitReveal text={title} className={titleClass} delay={0.15} />
        ) : (
          <h1 className={titleClass}>{title}</h1>
        )}
        <motion.p variants={fadeUp} className="mt-3.5 max-w-xl text-[15.5px] font-medium leading-relaxed text-cream/80">
          {subtitle}
        </motion.p>
        {children && (
          <motion.div variants={fadeUp} className="mt-7 flex flex-wrap items-center gap-3">
            {children}
          </motion.div>
        )}
      </motion.div>
    </motion.section>
  );
}
