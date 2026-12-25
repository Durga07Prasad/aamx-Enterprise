/**
 * Time-of-day orchard scenes for the login page.
 *
 * Every colour the scene uses lives here, so the look of each time of day
 * can be tuned in one place. Times are the visitor's local clock.
 *
 *   Dawn     05:00 – 11:59
 *   Day      12:00 – 16:59
 *   Evening  17:00 – 19:29
 *   Night    19:30 – 04:59
 *
 * Preview any scene with the hidden query param:  /login?scene=night
 * (values: dawn | day | evening | night | cycle — "cycle" rotates every 6s)
 */

export type SceneName = 'dawn' | 'day' | 'evening' | 'night';

export const SCENE_ORDER: SceneName[] = ['dawn', 'day', 'evening', 'night'];

/** Start time of each scene, in minutes after midnight. Must be sorted. */
export const SCENE_SCHEDULE: { scene: SceneName; from: number }[] = [
  { scene: 'night', from: 0 },
  { scene: 'dawn', from: 5 * 60 },
  { scene: 'day', from: 12 * 60 },
  { scene: 'evening', from: 17 * 60 },
  { scene: 'night', from: 19 * 60 + 30 },
];

/** How long colours take to glide from one scene to the next (seconds). */
export const SCENE_FADE_SECONDS = 2;

export interface SceneTheme {
  label: string;
  /** Small chip on the login page, e.g. "Dawn in the orchard". */
  caption: string;
  headline: string;
  subline: string;
  /** Sky gradient: top → middle → horizon. */
  sky: [string, string, string];
  orb: {
    kind: 'sun' | 'moon';
    /** Position of the orb's centre within the sky. */
    x: string;
    y: string;
    /** Disc diameter (CSS length). */
    size: string;
    core: string;
    rim: string;
    glow: string;
    glowSize: string;
  };
  hillFar: string;
  hillNear: string;
  ground: string;
  branch: string;
  branchDark: string;
  leaf: string;
  leafDark: string;
  leafVein: string;
  mango: { light: string; mid: string; dark: string; blush: string; shine: string };
  /** CSS drop-shadow() arguments for the hanging mangoes. Longer in the evening. */
  mangoShadow: string;
  /** Text drawn directly on the sky (wordmark, headline). */
  heroText: string;
  heroMuted: string;
  /** Soft halo behind hero text so it stays legible over the moving sky. */
  heroShadow: string;
  chipBg: string;
  chipBorder: string;
  /** Login card surface — kept light so text contrast holds in every scene. */
  cardBg: string;
  cardBorder: string;
  /** Soft light that tints the glass card: warm at dawn, golden in the evening, cool at night. */
  cardGlow: string;
  /** Overlay gradient that sets the mood (vignette / haze). */
  vignette: string;
  stars: boolean;
  fireflies: boolean;
}

export const SCENES: Record<SceneName, SceneTheme> = {
  dawn: {
    label: 'Dawn',
    caption: 'Dawn in the orchard',
    headline: 'The orchard wakes in saffron light.',
    subline: 'First pick of the morning — purchases, vouchers and ledgers, ready when you are.',
    sky: ['#FFF3DC', '#FFD48A', '#FFA94D'],
    orb: {
      kind: 'sun',
      x: '50%',
      y: '71%',
      size: '9vmax',
      core: '#FFF6DA',
      rim: '#FFC94D',
      glow: 'rgba(255, 196, 84, 0.78)',
      glowSize: '78vmax',
    },
    hillFar: '#E2A363',
    hillNear: '#6F7536',
    ground: '#3E5428',
    branch: '#5B3A22',
    branchDark: '#3E2716',
    leaf: '#2F6B3A',
    leafDark: '#1F4D2B',
    leafVein: '#86B06E',
    mango: { light: '#FFE07A', mid: '#F4A300', dark: '#E06A14', blush: '#E8481C', shine: 'rgba(255,255,240,0.7)' },
    mangoShadow: '6px 10px 10px rgba(110, 50, 0, 0.28)',
    heroText: '#2A1A0A',
    heroMuted: '#5C3A14',
    heroShadow: '0 1px 18px rgba(255, 244, 220, 0.65)',
    chipBg: 'rgba(255, 248, 236, 0.62)',
    chipBorder: 'rgba(201, 162, 75, 0.55)',
    cardBg: 'rgba(255, 250, 240, 0.8)',
    cardBorder: 'rgba(201, 162, 75, 0.5)',
    cardGlow: 'radial-gradient(120% 85% at 0% 100%, rgba(255, 186, 120, 0.32), transparent 62%)',
    vignette:
      'radial-gradient(120% 90% at 68% 85%, transparent 45%, rgba(140, 60, 0, 0.14) 100%)',
    stars: false,
    fireflies: false,
  },
  day: {
    label: 'Day',
    caption: 'High sun over the orchard',
    headline: 'Full sun, full crates, full ledger.',
    subline: 'The harvest is in. Every entry, every rupee — clear as noon.',
    sky: ['#FFFCF3', '#FFF0C6', '#FBD98A'],
    orb: {
      kind: 'sun',
      x: '93%',
      y: '9%',
      size: '7vmax',
      core: '#FFFEF6',
      rim: '#FFE38F',
      glow: 'rgba(255, 228, 140, 0.75)',
      glowSize: '60vmax',
    },
    hillFar: '#B5CC8A',
    hillNear: '#4F8A45',
    ground: '#2F6B3A',
    branch: '#5E3D22',
    branchDark: '#3F2816',
    leaf: '#2E7D3A',
    leafDark: '#1F5A2B',
    leafVein: '#A3D184',
    mango: { light: '#FFE680', mid: '#FFB21A', dark: '#F07A10', blush: '#E5501E', shine: 'rgba(255,255,255,0.78)' },
    mangoShadow: '3px 6px 6px rgba(70, 45, 0, 0.22)',
    heroText: '#2A1A0A',
    heroMuted: '#5C4632',
    heroShadow: '0 1px 18px rgba(255, 252, 240, 0.7)',
    chipBg: 'rgba(255, 252, 245, 0.7)',
    chipBorder: 'rgba(201, 162, 75, 0.5)',
    cardBg: 'rgba(255, 252, 245, 0.78)',
    cardBorder: 'rgba(201, 162, 75, 0.45)',
    cardGlow: 'radial-gradient(120% 80% at 100% 0%, rgba(255, 234, 160, 0.34), transparent 60%)',
    vignette: 'radial-gradient(130% 90% at 80% 10%, transparent 55%, rgba(120, 90, 20, 0.08) 100%)',
    stars: false,
    fireflies: false,
  },
  evening: {
    label: 'Evening',
    caption: 'Golden hour in the orchard',
    headline: 'Golden hour. Time to count the day.',
    subline: 'Settle balances, close vouchers and see what the orchard earned.',
    sky: ['#FADCA6', '#F4A75A', '#D9683A'],
    orb: {
      kind: 'sun',
      x: '30%',
      y: '80%',
      size: '11vmax',
      core: '#FFE6B0',
      rim: '#FF9F43',
      glow: 'rgba(255, 150, 60, 0.72)',
      glowSize: '85vmax',
    },
    hillFar: '#C9774A',
    hillNear: '#6A4329',
    ground: '#3B2617',
    branch: '#4A2C18',
    branchDark: '#2F1C0F',
    leaf: '#4E6E2C',
    leafDark: '#2F4A1C',
    leafVein: '#C2A75E',
    mango: { light: '#FFD27A', mid: '#F39A2A', dark: '#C9561C', blush: '#C8401C', shine: 'rgba(255,232,185,0.65)' },
    mangoShadow: '18px 16px 14px rgba(80, 28, 0, 0.34)',
    heroText: '#2A1A0A',
    heroMuted: '#3A1C06',
    heroShadow: '0 1px 20px rgba(255, 226, 170, 0.6)',
    chipBg: 'rgba(255, 240, 215, 0.6)',
    chipBorder: 'rgba(201, 162, 75, 0.6)',
    cardBg: 'rgba(255, 248, 236, 0.84)',
    cardBorder: 'rgba(201, 162, 75, 0.55)',
    cardGlow: 'radial-gradient(130% 90% at 0% 100%, rgba(255, 168, 76, 0.36), transparent 62%)',
    vignette:
      'radial-gradient(120% 90% at 24% 90%, transparent 40%, rgba(110, 30, 0, 0.22) 100%)',
    stars: false,
    fireflies: false,
  },
  night: {
    label: 'Night',
    caption: 'Moonlight over the orchard',
    headline: 'The orchard rests. Your books never do.',
    subline: 'Fireflies on watch. Sign in to close out the day.',
    sky: ['#0B1626', '#10243A', '#14342A'],
    orb: {
      kind: 'moon',
      x: '92%',
      y: '8%',
      size: '6.5vmax',
      core: '#F6F2DE',
      rim: '#CFD8E8',
      glow: 'rgba(196, 214, 255, 0.24)',
      glowSize: '55vmax',
    },
    hillFar: '#173A35',
    hillNear: '#0F2A20',
    ground: '#0A1D15',
    branch: '#2C2419',
    branchDark: '#1A140E',
    leaf: '#22503A',
    leafDark: '#153424',
    leafVein: '#4E7E66',
    mango: { light: '#E8D58F', mid: '#B8953E', dark: '#6E5A2C', blush: '#7C4A30', shine: 'rgba(205,222,255,0.6)' },
    mangoShadow: '-5px 9px 12px rgba(0, 0, 0, 0.45)',
    heroText: '#FFF8EC',
    heroMuted: '#D9CDB4',
    heroShadow: '0 2px 18px rgba(0, 0, 0, 0.55)',
    chipBg: 'rgba(14, 34, 30, 0.55)',
    chipBorder: 'rgba(201, 162, 75, 0.5)',
    // Brighter, more opaque card at night: reads as a warm lantern and keeps ink text ≥ 12:1.
    cardBg: 'rgba(250, 248, 242, 0.93)',
    cardBorder: 'rgba(201, 162, 75, 0.65)',
    cardGlow: 'radial-gradient(120% 80% at 100% 0%, rgba(186, 206, 255, 0.34), transparent 60%)',
    vignette:
      'radial-gradient(120% 100% at 50% 40%, transparent 40%, rgba(2, 8, 12, 0.5) 100%)',
    stars: true,
    fireflies: true,
  },
};

/** Which scene applies at a given moment (visitor's local time). */
export function sceneAt(date: Date): SceneName {
  const minutes = date.getHours() * 60 + date.getMinutes();
  let current: SceneName = SCENE_SCHEDULE[0].scene;
  for (const slot of SCENE_SCHEDULE) {
    if (minutes >= slot.from) current = slot.scene;
  }
  return current;
}

/** Reads ?scene=… from a query string. */
export function parseSceneParam(search: string): SceneName | 'cycle' | null {
  const value = new URLSearchParams(search).get('scene')?.toLowerCase();
  if (value === 'cycle') return 'cycle';
  return value && (SCENE_ORDER as string[]).includes(value) ? (value as SceneName) : null;
}
