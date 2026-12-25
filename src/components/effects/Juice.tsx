import { useRef } from 'react';
import { motion, useInView } from 'motion/react';
import { useSvgId } from '../../lib/hooks';
import { EASE } from '../../lib/motion';

/*
 * Juice effects for stat cards and progress bars.
 *
 * Only transforms animate: the juice rises/slides in with translate, and its
 * wavy surface is a 200%-wide strip that slides left by half its width (two
 * whole wave periods, so the loop is seamless). The surface sloshes twice
 * when the juice arrives and again while the card is hovered, then rests:
 * dashboards stay calm. Reduced motion: the juice is simply there.
 */

/** One wave strip: two periods per half, so translateX(-50%) loops cleanly. */
function WaveStrip({ color, opacity, back, play, height = 12 }: { color: string; opacity: number; back?: boolean; play: boolean; height?: number }) {
  const mid = height / 2;
  const amp = height / 2 - 0.5;
  // 4 periods of 100 units across 400 units
  let d = `M0 ${mid}`;
  for (let x = 0; x < 400; x += 100) d += ` Q${x + 25} ${mid - amp} ${x + 50} ${mid} T${x + 100} ${mid}`;
  d += ` V${height} H0Z`;
  return (
    <svg
      viewBox={`0 0 400 ${height}`}
      preserveAspectRatio="none"
      className={`juice-wave absolute left-0 top-0 h-full w-[200%] ${back ? 'juice-wave--back' : ''} ${play ? 'is-sloshing' : ''}`}
    >
      <path d={d} fill={color} fillOpacity={opacity} />
    </svg>
  );
}

/**
 * Juice that rises into the bottom of a card. Put it first inside a
 * `group relative overflow-hidden` card and give the card's content `relative`.
 */
export function JuiceFill({ play, color, level = 0.38 }: { play: boolean; color: string; level?: number }) {
  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0"
      style={{ height: `${level * 100}%` }}
      initial={{ y: '120%' }}
      animate={play ? { y: '0%' } : undefined}
      transition={{ duration: 1.6, delay: 0.15, ease: EASE.out }}
    >
      <div className="absolute inset-x-0 bottom-full h-3.5 translate-y-px overflow-hidden">
        <WaveStrip color={color} opacity={0.09} back play={play} height={14} />
        <WaveStrip color={color} opacity={0.15} play={play} height={10} />
      </div>
      <div className="h-full" style={{ background: `linear-gradient(180deg, ${color}26 0%, ${color}12 100%)` }} />
    </motion.div>
  );
}

/** A progress bar that fills like juice poured along a glass tube. `value` is 0–1. */
export function JuiceBar({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '0px 0px -24px 0px' });
  const gid = useSvgId('jbar');
  const p = Math.max(0, Math.min(1, value));

  return (
    <div ref={ref} aria-hidden="true" className={`relative h-2.5 overflow-hidden rounded-full bg-sand ${className ?? ''}`}>
      <motion.div
        className="absolute inset-0 overflow-hidden rounded-full"
        style={{ background: 'linear-gradient(90deg,#F4A300,#FF8C1A)' }}
        initial={{ x: '-100%' }}
        animate={inView ? { x: `${(p - 1) * 100}%` } : undefined}
        transition={{ duration: 1.25, ease: EASE.out }}
      >
        {/* the liquid surface: a pale wave drifting along the top */}
        <div className="absolute inset-x-0 top-0 h-[55%] overflow-hidden opacity-70">
          <WaveStrip color="#FFE9A8" opacity={0.75} play={inView} height={6} />
        </div>
        {/* glassy highlight */}
        <svg className="absolute inset-0 size-full" preserveAspectRatio="none" viewBox="0 0 10 10">
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity="0" />
              <stop offset=".7" stopColor="#fff" stopOpacity="0" />
              <stop offset="1" stopColor="#B85A00" stopOpacity=".25" />
            </linearGradient>
          </defs>
          <rect width="10" height="10" fill={`url(#${gid})`} />
        </svg>
      </motion.div>
    </div>
  );
}
