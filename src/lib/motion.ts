import type { Transition, Variants } from 'motion/react';

/*
 * Shared motion language for Aamwala. Use these instead of ad-hoc values so
 * everything moves with the same feel: springs and ease-out, never linear.
 */

// ── Easing ──────────────────────────────────────────────────────────────
export const EASE = {
  /** Signature: fast out, long silky settle. Default for entrances. */
  out: [0.22, 1, 0.36, 1],
  /** Symmetric, for things that travel across the screen (wipes, birds). */
  inOut: [0.65, 0, 0.35, 1],
  /** Gentle ease-out for ambient drifting. */
  soft: [0.33, 1, 0.68, 1],
  /** Exponential ease-out: hero reveals and page transitions. */
  expo: [0.16, 1, 0.3, 1],
} as const;

/** Kept for existing imports. Same as EASE.out. */
export const ease = EASE.out;

// ── Durations (seconds) ─────────────────────────────────────────────────
export const DURATION = {
  instant: 0.12,
  fast: 0.22,
  base: 0.45,
  slow: 0.8,
  /** Time-of-day colour fade on the login scene. */
  scene: 2,
} as const;

// ── Springs ─────────────────────────────────────────────────────────────
export const SPRING = {
  /** Cards, chips, general UI. */
  soft: { type: 'spring', stiffness: 260, damping: 30 },
  /** Sliding pills (role selector, segmented controls). */
  pill: { type: 'spring', stiffness: 420, damping: 34 },
  /** Playful pop with a small overshoot (badges, counters). */
  bouncy: { type: 'spring', stiffness: 320, damping: 16 },
  /** Hover lift on buttons and tiles. */
  lift: { type: 'spring', stiffness: 380, damping: 22 },
  /** Magnetic pull towards the pointer: light and a little elastic. */
  magnetic: { type: 'spring', stiffness: 220, damping: 18, mass: 0.6 },
  /** 3D tilt cards: smooth, no wobble. */
  tilt: { type: 'spring', stiffness: 180, damping: 20 },
  /** Scroll-linked progress bar: follows the page without jitter. */
  progress: { type: 'spring', stiffness: 140, damping: 30, restDelta: 0.001 },
} as const satisfies Record<string, Transition>;

/** Kept for existing imports. */
export const springSoft: Transition = SPRING.soft;
export const springPill: Transition = SPRING.pill;

// ── Variants ────────────────────────────────────────────────────────────

/** Fade + rise. The default entrance for content. */
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE.out } },
};

/** Opacity only — the reduced-motion fallback for every entrance. */
export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: DURATION.base, ease: EASE.out } },
};

/** Grows in from slightly smaller. For badges, icons, celebratory moments. */
export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.86 },
  show: { opacity: 1, scale: 1, transition: SPRING.soft },
};

/** Parent that staggers its children. */
export const stagger = (gap = 0.07, delay = 0): Variants => ({
  hidden: {},
  show: { transition: { staggerChildren: gap, delayChildren: delay } },
});

/**
 * Curved "leaf unfolding" reveal, transform-only. A clipping window with a
 * curved top slides up while its content slides down by the same amount, so
 * the content stays still and the curved edge sweeps over it.
 * Use via <MaskReveal> (components/motion/MaskReveal.tsx). Pass the delay
 * in seconds as the `custom` prop.
 */
export const maskReveal = {
  outer: {
    hidden: { y: '100%' },
    show: (delay = 0) => ({ y: '0%', transition: { duration: 0.95, ease: EASE.out, delay } }),
  },
  inner: {
    hidden: { y: '-100%' },
    show: (delay = 0) => ({ y: '0%', transition: { duration: 0.95, ease: EASE.out, delay } }),
  },
} satisfies Record<'outer' | 'inner', Variants>;

/** Login card: fade + scale in, then stagger its children. */
export const cardIn: Variants = {
  hidden: { opacity: 0, scale: 0.94, y: 24 },
  show: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: DURATION.slow, ease: EASE.out, staggerChildren: 0.045, delayChildren: 0.08 },
  },
};

/** Route transitions inside the app shell: fade + slight upward slide. */
export const pageTransition: Variants = {
  initial: { opacity: 0, y: 18, scale: 0.995 },
  animate: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.6, ease: EASE.expo } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.18, ease: EASE.out } },
};

/** Gentle shake for a rejected sign-in. */
export const shakeKeyframes = [0, -11, 10, -8, 6, -3, 0];

/** Small "pop" for chips and badges. */
export const pop: Variants = {
  hidden: { opacity: 0, scale: 0.85 },
  show: { opacity: 1, scale: 1, transition: SPRING.soft },
};
