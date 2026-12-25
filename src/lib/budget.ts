/**
 * Motion performance budget — one place to tune how much moves.
 *
 * Rules every effect follows:
 *  1. Animate only `transform` and `opacity` (never width, height, top,
 *     left, or blur on large areas).
 *  2. Simple endless loops (leaves, fireflies, rain) are CSS keyframes:
 *     they run on the compositor and cost almost nothing.
 *     Physics-style particles (falling mango, celebration, cursor trail)
 *     run in ONE requestAnimationFrame loop per effect (see useRafLoop).
 *  3. Every loop stops while the tab is hidden and when the visitor
 *     prefers reduced motion.
 *  4. No more than MAX_AMBIENT_EFFECTS ambient effects in view at once.
 *  5. Particle counts below are hard caps. "lite" applies on phones and
 *     low-power devices.
 */

import type { SceneName } from './scenes';
import type { SeasonTheme } from './seasons';

export type DeviceTier = 'full' | 'lite';

type Range = readonly [min: number, max: number];

export const PARTICLES = {
  driftingLeaves: { full: [8, 12], lite: [5, 7] },
  fireflies: { full: [15, 25], lite: [10, 14] },
  /** Night-sky stars (about half of them twinkle). */
  stars: { full: [55, 55], lite: [26, 26] },
  bees: { full: [2, 3], lite: [2, 2] },
  butterflies: { full: [3, 3], lite: [2, 2] },
  raindrops: { full: [56, 64], lite: [26, 30] },
  /** Drops sliding off leaf tips during the monsoon. */
  drips: { full: [5, 5], lite: [3, 3] },
  /** Blossom clusters (panicles) on the branch in mango season. */
  blossoms: { full: [6, 6], lite: [4, 4] },
  kites: { full: [3, 3], lite: [2, 2] },
  diyas: { full: [5, 5], lite: [3, 3] },
  celebration: { full: [34, 38], lite: [16, 20] },
  cursorSparkles: { full: [10, 10], lite: [0, 0] },
} as const satisfies Record<string, Record<DeviceTier, Range>>;

export type ParticleEffect = keyof typeof PARTICLES;

/** Ambient effects (birds, butterflies, bees, rain…) allowed in view at once. */
export const MAX_AMBIENT_EFFECTS = 3;

/** Phones, low-core CPUs and data-saver mode get the lite budget. */
export function detectTier(): DeviceTier {
  if (typeof window === 'undefined') return 'full';
  const small = window.matchMedia('(max-width: 640px)').matches;
  const cores = navigator.hardwareConcurrency ?? 8;
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
  return small || cores <= 4 || saveData ? 'lite' : 'full';
}

/** A random particle count within the cap for this effect and device. */
export function particleCount(effect: ParticleEffect, tier: DeviceTier) {
  const [min, max] = PARTICLES[effect][tier];
  return Math.round(min + Math.random() * (max - min));
}

/** Seconds between parrot fly-bys on the login page (random in this range). */
export const PARROT_INTERVAL: readonly [number, number] = [20, 30];

export interface AmbientPlan {
  // moving effects
  leaves: boolean;
  fireflies: boolean;
  butterflies: boolean;
  parrots: boolean;
  bees: boolean;
  rain: boolean;
  kites: boolean;
  /** Diyas: decoration with a soft flame flicker. */
  diyas: boolean;
  // still decoration
  blossoms: boolean;
  garland: boolean;
  toran: boolean;
  wetMangoes: boolean;
}

/**
 * Which effects run on the login orchard for a time of day + season.
 *
 * Balance rule: at most ~3 moving effects at once, so a seasonal effect
 * REPLACES something rather than adding to it:
 *   • rain replaces the falling leaves (and the fireflies at night)
 *   • bees, kites or diyas replace the butterflies
 *   • parrots and butterflies only appear by day and in the evening
 *
 *   day/evening, no season → leaves · butterflies · parrots (every 20–30s)
 *   mango season           → leaves · bees · parrots   (+ still blossoms)
 *   monsoon                → rain · parrots            (+ wet mangoes)
 *   Diwali (day)           → leaves · diyas · parrots  (+ garland)
 *   Diwali (night)         → leaves · fireflies · diyas
 *   Sankranti              → leaves · kites · parrots
 *   Ugadi                  → leaves · butterflies · parrots (+ toran)
 */
export function ambientPlan(scene: SceneName, ornaments: SeasonTheme['ornaments']): AmbientPlan {
  const life = scene === 'day' || scene === 'evening';
  const daylight = scene !== 'night';
  const rain = !!ornaments.rain;
  const bees = !!ornaments.bees && daylight;
  const kites = !!ornaments.kites && daylight;
  const diyas = !!ornaments.diyas;
  return {
    leaves: !rain,
    fireflies: scene === 'night' && !rain,
    butterflies: life && !rain && !bees && !kites && !diyas,
    parrots: life,
    bees,
    rain,
    kites,
    diyas,
    blossoms: !!ornaments.blossoms,
    garland: !!ornaments.garland,
    toran: !!ornaments.toran,
    wetMangoes: rain,
  };
}
