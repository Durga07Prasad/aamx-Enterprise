/**
 * Seasonal and festival themes. They layer on top of the time-of-day scene
 * (lib/scenes.ts), so "Diwali at night" and "Monsoon at dawn" both work.
 *
 * ── Edit each year ──────────────────────────────────────────────────────
 *  • YEARLY_SEASONS repeat every year (month-day, inclusive).
 *  • FESTIVALS move every year. Add next year's dates before they arrive
 *    and check them against a local panchang. A festival wins over a season
 *    while it is on.
 *
 * Preview any theme with ?season=mango|monsoon|diwali|ugadi|sankranti|none
 * (use ?season=auto, or no parameter, to follow the calendar again).
 */

export type SeasonName = 'mango' | 'monsoon' | 'diwali' | 'ugadi' | 'sankranti' | 'none';

export const SEASON_NAMES: SeasonName[] = ['mango', 'monsoon', 'diwali', 'ugadi', 'sankranti', 'none'];

/** Seasons that repeat on the same dates every year. "MM-DD", inclusive. */
export const YEARLY_SEASONS: { season: SeasonName; from: string; to: string }[] = [
  { season: 'mango', from: '04-01', to: '06-30' },
  { season: 'monsoon', from: '07-01', to: '09-30' },
];

/**
 * Festival days ("YYYY-MM-DD") and how many days around them the theme shows.
 * Sources disagree by a day for some years — confirm locally.
 */
export const FESTIVALS: { season: SeasonName; date: string; daysBefore: number; daysAfter: number }[] = [
  { season: 'sankranti', date: '2026-01-14', daysBefore: 3, daysAfter: 2 },
  { season: 'ugadi', date: '2026-03-19', daysBefore: 3, daysAfter: 1 },
  { season: 'diwali', date: '2026-11-08', daysBefore: 5, daysAfter: 2 },
  { season: 'sankranti', date: '2027-01-14', daysBefore: 3, daysAfter: 2 }, // some calendars: Jan 15
  { season: 'ugadi', date: '2027-04-07', daysBefore: 3, daysAfter: 1 }, // some calendars: Apr 8
  { season: 'diwali', date: '2027-10-29', daysBefore: 5, daysAfter: 2 },
];

export interface SeasonTheme {
  label: string;
  /** Short line for chips, e.g. "Mango season". */
  caption: string;
  /** Accent for small touches (User dashboard header, chips). */
  accent: string;
  /** Accent for text: ≥ 4.5:1 on cream. */
  accentText: string;
  /** Which ornaments the login orchard draws (built in Phase B). */
  ornaments: {
    blossoms?: boolean;
    bees?: boolean;
    rain?: boolean;
    garland?: boolean;
    diyas?: boolean;
    toran?: boolean;
    kites?: boolean;
  };
}

export const SEASONS: Record<SeasonName, SeasonTheme> = {
  mango: {
    label: 'Mango season',
    caption: 'Mango season',
    accent: '#F4A300',
    accentText: '#8A5A00',
    ornaments: { blossoms: true, bees: true },
  },
  monsoon: {
    label: 'Monsoon',
    caption: 'Monsoon showers',
    accent: '#3E7C6B',
    accentText: '#2B5E50',
    ornaments: { rain: true },
  },
  diwali: {
    label: 'Diwali',
    caption: 'Happy Diwali',
    accent: '#FF8C1A',
    accentText: '#A64B00',
    ornaments: { garland: true, diyas: true },
  },
  ugadi: {
    label: 'Ugadi',
    caption: 'Ugadi greetings',
    accent: '#2F6B3A',
    accentText: '#1F4D2B',
    ornaments: { toran: true },
  },
  sankranti: {
    label: 'Sankranti',
    caption: 'Happy Sankranti',
    accent: '#F4715A',
    accentText: '#A63A24',
    ornaments: { kites: true },
  },
  none: {
    label: 'Orchard',
    caption: '',
    accent: '#C9A24B',
    accentText: '#7A5C14',
    ornaments: {},
  },
};

const localDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
};

const DAY = 24 * 60 * 60 * 1000;

/** The theme for a given day (visitor's local calendar). Festivals win over seasons. */
export function seasonAt(date: Date): SeasonName {
  const today = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

  for (const f of FESTIVALS) {
    const day = localDate(f.date).getTime();
    if (today >= day - f.daysBefore * DAY && today <= day + f.daysAfter * DAY) return f.season;
  }

  const md = `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  for (const s of YEARLY_SEASONS) {
    if (md >= s.from && md <= s.to) return s.season;
  }
  return 'none';
}

/** Reads ?season=… from a query string. "auto" (or nothing) means follow the calendar. */
export function parseSeasonParam(search: string): SeasonName | null {
  const value = new URLSearchParams(search).get('season')?.toLowerCase();
  return value && (SEASON_NAMES as string[]).includes(value) ? (value as SeasonName) : null;
}
