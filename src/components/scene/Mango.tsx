import { useEffect, useRef, useState } from 'react';
import { motion, useAnimate, useReducedMotion, useSpring } from 'motion/react';
import { useSvgId } from '../../lib/hooks';
import { cn } from '../../lib/cn';
import type { MangoVariant } from './branchGeometry';

/*
 * Hand-drawn hanging mango. Colours come from the scene's CSS variables
 * (--mango-light, --leaf …) so they glide between times of day.
 * viewBox 0 0 100 140 — the stem's top is at (50, 0).
 */

export const MANGO_BODY =
  'M50 22C70 19 90 34 92 60C94 86 86 110 70 126C62 134 52 138 43 136C26 132 12 116 10 94C8 70 16 50 28 36C35 28 42 23 50 22Z';

const v = (name: string) => `var(--${name})`;

export function MangoArt({ variant = 'ripe', wet = false }: { variant?: MangoVariant; wet?: boolean }) {
  const id = useSvgId('mango');
  return (
    <svg
      viewBox="0 0 100 140"
      className="block h-auto w-full overflow-visible"
      style={{ filter: 'drop-shadow(var(--mango-shadow))' }}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`${id}-body`} cx="34%" cy="34%" r="78%">
          <stop offset="0" style={{ stopColor: v('mango-light') }} />
          <stop offset="0.55" style={{ stopColor: v('mango-mid') }} />
          <stop offset="1" style={{ stopColor: v('mango-dark') }} />
        </radialGradient>
        <radialGradient id={`${id}-blush`} cx="82%" cy="26%" r="62%">
          <stop offset="0" style={{ stopColor: v('mango-blush'), stopOpacity: variant === 'blush' ? 0.85 : 0.5 }} />
          <stop offset="1" style={{ stopColor: v('mango-blush'), stopOpacity: 0 }} />
        </radialGradient>
        <radialGradient id={`${id}-young`} cx="22%" cy="88%" r="70%">
          <stop offset="0" style={{ stopColor: v('leaf'), stopOpacity: 0.6 }} />
          <stop offset="1" style={{ stopColor: v('leaf'), stopOpacity: 0 }} />
        </radialGradient>
        <radialGradient id={`${id}-shine`} cx="50%" cy="50%" r="50%">
          <stop offset="0" style={{ stopColor: v('mango-shine') }} />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        {wet && (
          <>
            <clipPath id={`${id}-clip`}>
              <path d={MANGO_BODY} />
            </clipPath>
            <linearGradient id={`${id}-gloss`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.55" />
              <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
          </>
        )}
      </defs>

      {/* stem + leaf */}
      <path d="M50 0C50.5 8 49 14 50.5 24" style={{ stroke: v('branch') }} strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M51 9C60-1 80-4 97 4 85 16 64 18 51 9Z" style={{ fill: v('leaf') }} />
      <path d="M51 9C60 14 78 13 97 4 85 16 64 18 51 9Z" style={{ fill: v('leaf-dark') }} opacity="0.7" />
      <path d="M52 9C66 6 81 4 96 4" style={{ stroke: v('leaf-vein') }} strokeWidth="1.1" fill="none" opacity="0.85" />

      {/* body */}
      <path d={MANGO_BODY} fill={`url(#${id}-body)`} />
      <path d={MANGO_BODY} fill={`url(#${id}-blush)`} />
      {variant === 'young' && <path d={MANGO_BODY} fill={`url(#${id}-young)`} />}

      {/* lenticels */}
      <g style={{ fill: v('mango-light') }} opacity="0.55">
        <circle cx="62" cy="58" r="0.9" />
        <circle cx="70" cy="78" r="0.8" />
        <circle cx="56" cy="96" r="0.9" />
        <circle cx="76" cy="100" r="0.7" />
        <circle cx="44" cy="112" r="0.8" />
        <circle cx="66" cy="118" r="0.7" />
      </g>

      {/* highlight */}
      <ellipse cx="35" cy="58" rx="9" ry="21" transform="rotate(-22 35 58)" fill={`url(#${id}-shine)`} />

      {/* monsoon: a faint gloss sweeping over the wet skin, plus a few beads of water */}
      {wet && (
        <>
          <g clipPath={`url(#${id}-clip)`}>
            <g transform="rotate(18 50 80)">
              <rect className="mango-gloss" x="-6" y="-10" width="18" height="170" fill={`url(#${id}-gloss)`} />
            </g>
          </g>
          <g fill="#ffffff">
            <ellipse cx="66" cy="50" rx="2.2" ry="3" opacity="0.7" />
            <ellipse cx="28" cy="96" rx="1.8" ry="2.5" opacity="0.6" />
            <ellipse cx="58" cy="112" rx="2.4" ry="3.2" opacity="0.65" />
            <ellipse cx="80" cy="84" rx="1.5" ry="2" opacity="0.55" />
          </g>
        </>
      )}

      <ellipse cx="50.5" cy="24.5" rx="4.6" ry="2.4" style={{ fill: v('branch-dark') }} />
    </svg>
  );
}

interface SwingingMangoProps {
  /** Position of the stem's top inside the branch box, in %. */
  left: number;
  top: number;
  /** Width as % of the branch box. */
  width: number;
  stiffness: number;
  damping: number;
  firstGustMs: number;
  variant?: MangoVariant;
  wet?: boolean;
  paused: boolean;
  /** Shared lock so only one mango falls at a time. */
  claimFall: () => boolean;
  releaseFall: () => void;
}

const REGROW_AFTER_MS = 3000;

/**
 * A mango that swings on spring physics. Every few seconds a gust of "wind"
 * pushes it; the spring overshoots and settles like a pendulum, and each
 * mango has its own stiffness/damping so they never move in sync.
 *
 * Hover: a little push. Click: it drops, bounces, rolls and fades, then a
 * new mango grows back on the stem after 3s. Decoration only — pointer
 * only, never focusable, and switched off with reduced motion.
 */
export function SwingingMango({
  left,
  top,
  width,
  stiffness,
  damping,
  firstGustMs,
  variant,
  wet,
  paused,
  claimFall,
  releaseFall,
}: SwingingMangoProps) {
  const reduce = useReducedMotion();
  const rotate = useSpring(0, { stiffness, damping, mass: 1 });
  const [dropScope, animateDrop] = useAnimate<HTMLDivElement>();
  const [hanging, setHanging] = useState(true);
  const alive = useRef(true);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      timers.current.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  // wind gusts
  useEffect(() => {
    if (reduce || paused) return;
    let gustTimer = 0;
    let releaseTimer = 0;
    const gust = () => {
      const dir = Math.random() > 0.5 ? 1 : -1;
      rotate.set(dir * (3.5 + Math.random() * 5));
      releaseTimer = window.setTimeout(() => rotate.set(0), 320 + Math.random() * 320);
      gustTimer = window.setTimeout(gust, 2600 + Math.random() * 2800);
    };
    gustTimer = window.setTimeout(gust, firstGustMs);
    return () => {
      window.clearTimeout(gustTimer);
      window.clearTimeout(releaseTimer);
    };
  }, [reduce, paused, rotate, firstGustMs]);

  const nudge = () => {
    if (reduce || !hanging) return;
    rotate.set(rotate.get() >= 0 ? -11 : 11);
    timers.current.push(window.setTimeout(() => rotate.set(0), 240));
  };

  const drop = async () => {
    const el = dropScope.current;
    if (reduce || !hanging || !el || !claimFall()) return;
    setHanging(false);
    rotate.jump(0);

    // fall to the ground line near the bottom of the screen
    const rect = el.getBoundingClientRect();
    const fall = Math.max(80, window.innerHeight * 0.93 - rect.bottom);
    const dir = Math.random() > 0.5 ? 1 : -1;
    const roll = dir * (55 + Math.random() * 45);
    const bounce = Math.min(48, fall * 0.12);
    const fallTime = 0.3 + Math.sqrt(fall) / 42; // farther falls take longer, like gravity
    const total = fallTime + 0.95;
    const t = (s: number) => s / total;

    el.style.transformOrigin = '50% 62%';
    await animateDrop(
      el,
      {
        y: [0, fall, fall - bounce, fall, fall - bounce * 0.3, fall],
        x: [0, dir * 4, dir * 14, roll * 0.5, roll * 0.8, roll],
        rotate: [0, dir * 16, dir * 70, dir * 150, dir * 215, dir * 265],
      },
      {
        duration: total,
        times: [0, t(fallTime), t(fallTime + 0.22), t(fallTime + 0.44), t(fallTime + 0.6), 1],
        ease: ['easeIn', 'easeOut', 'easeIn', 'easeOut', 'easeOut'],
      },
    );
    if (!alive.current) return;
    await animateDrop(el, { opacity: 0 }, { duration: 0.5, ease: 'easeOut' });
    if (!alive.current) return;
    releaseFall();

    // grow a new one on the stem
    timers.current.push(
      window.setTimeout(async () => {
        if (!alive.current) return;
        el.style.transformOrigin = '50% 0%';
        await animateDrop(el, { x: 0, y: 0, rotate: 0, scale: 0, opacity: 1 }, { duration: 0 });
        await animateDrop(el, { scale: 1 }, { type: 'spring', stiffness: 140, damping: 14 });
        if (alive.current) setHanging(true);
      }, REGROW_AFTER_MS),
    );
  };

  return (
    <motion.div
      className={cn('absolute will-change-transform', reduce ? 'pointer-events-none' : 'pointer-events-auto cursor-pointer')}
      style={{
        left: `${left - width / 2}%`,
        top: `${top}%`,
        width: `${width}%`,
        rotate,
        transformOrigin: '50% 0%',
      }}
      onPointerEnter={nudge}
      onClick={drop}
    >
      <div ref={dropScope} className="will-change-transform">
        <MangoArt variant={variant} wet={wet} />
      </div>
    </motion.div>
  );
}
