/*
 * Shared geometry of the login-page mango branch. Everything is in the
 * branch SVG's coordinate space (viewBox 0 0 1000 440), so blossoms, bees,
 * raindrops and mangoes all line up with the drawing.
 */

export const VIEW_W = 1000;
export const VIEW_H = 440;

/** viewBox x → % of the branch box width. */
export const pctX = (x: number) => (x / VIEW_W) * 100;
/** viewBox y → % of the branch box height. */
export const pctY = (y: number) => (y / VIEW_H) * 100;

export const LEAF = 'M0 0C22-16 70-20 110 0 70 18 24 14 0 0Z';
export const LEAF_SHADE = 'M0 0C24 14 70 18 110 0 70 6 26 5 0 0Z';
export const LEAF_VEIN = 'M3 0Q55-2 107 0';
export const LEAF_LENGTH = 110;

/** Leaf whorls: [x, y, scale, angles (deg, 0 = pointing right, 90 = down)…] */
export const WHORLS: Array<[number, number, number, number[]]> = [
  [70, 44, 1, [-165, 160, -125, 128]],
  [170, 36, 0.85, [-60, -100, -140]],
  [250, 50, 0.82, [62, 132, 168, 18]],
  [436, 8, 0.86, [-82, -42, -8, -122, -158, 24]],
  [522, 88, 0.8, [20, 160, 40, 138]],
  [735, 112, 0.72, [-32, 205, 52]],
  [912, 112, 0.95, [-28, 6, 38, 72, -60, 104, 136]],
];

export type MangoVariant = 'ripe' | 'blush' | 'young';

/** The three hanging mangoes. left/top = stem top in % of the branch box; width in %. */
export const MANGOES: Array<{
  left: number;
  top: number;
  width: number;
  stiffness: number;
  damping: number;
  firstGustMs: number;
  variant: MangoVariant;
}> = [
  { left: 23.8, top: 34, width: 11, stiffness: 34, damping: 2.6, firstGustMs: 500, variant: 'blush' },
  { left: 54.8, top: 48.6, width: 13, stiffness: 26, damping: 2.2, firstGustMs: 1400, variant: 'ripe' },
  { left: 72, top: 40, width: 9.2, stiffness: 44, damping: 3.1, firstGustMs: 2300, variant: 'young' },
];

/** Where mango blossom clusters grow: base point, direction (deg) and length. */
export const BLOSSOM_SITES: Array<{ x: number; y: number; angle: number; length: number }> = [
  { x: 330, y: 58, angle: 100, length: 74 },
  { x: 620, y: 100, angle: 68, length: 68 },
  { x: 962, y: 100, angle: 28, length: 72 },
  { x: 832, y: 117, angle: 108, length: 66 },
  { x: 470, y: 80, angle: -40, length: 58 },
  { x: 120, y: 54, angle: 150, length: 56 },
];

/** Tip of a blossom cluster — where the bees hover. */
export const blossomTip = (s: (typeof BLOSSOM_SITES)[number]) => {
  const a = (s.angle * Math.PI) / 180;
  return { x: s.x + Math.cos(a) * s.length * 0.6, y: s.y + Math.sin(a) * s.length * 0.6 };
};

/**
 * Leaf tips that point downward (where monsoon drops form), with the unit
 * vector along the leaf so a drop can slide toward the tip before falling.
 */
export function downwardLeafTips() {
  const tips: Array<{ x: number; y: number; dx: number; dy: number }> = [];
  for (const [x, y, s, angles] of WHORLS) {
    for (const deg of angles) {
      const a = (deg * Math.PI) / 180;
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      if (dy > 0.45) tips.push({ x: x + dx * LEAF_LENGTH * s, y: y + dy * LEAF_LENGTH * s, dx, dy });
    }
  }
  // spread them across the branch, left to right
  return tips.sort((a, b) => a.x - b.x);
}
