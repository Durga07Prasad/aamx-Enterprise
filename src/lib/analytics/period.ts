import { formatDate, todayISODate } from '../format';

/* Date ranges and time buckets. Dates are "yyyy-mm-dd"; the financial year runs April to March. */

export interface Range {
  from: string;
  to: string;
}

export type Grain = 'day' | 'week' | 'month';

export const PRESETS = [
  { id: 'month', label: 'This month' },
  { id: 'last-month', label: 'Last month' },
  { id: 'quarter', label: 'This quarter' },
  { id: 'fy', label: 'This financial year' },
  { id: 'last-fy', label: 'Last financial year' },
  { id: 'custom', label: 'Custom dates' },
] as const;
export type Preset = (typeof PRESETS)[number]['id'];

const at = (iso: string) => new Date(`${iso}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (y: number, m: number, d: number) => iso(new Date(Date.UTC(y, m, d)));

export const addDays = (date: string, n: number) => iso(new Date(at(date).getTime() + n * 86_400_000));
export const daysBetween = (from: string, to: string) => Math.round((at(to).getTime() - at(from).getTime()) / 86_400_000);

export function presetRange(preset: Preset, today = todayISODate()): Range {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7)) - 1;
  const fy = m >= 3 ? y : y - 1;
  switch (preset) {
    case 'month':
      return { from: utc(y, m, 1), to: today };
    case 'last-month':
      return { from: utc(y, m - 1, 1), to: utc(y, m, 0) };
    case 'quarter':
      // quarters of the financial year begin in April, July, October and January
      return { from: utc(y, m - (m % 3), 1), to: today };
    case 'last-fy':
      return { from: utc(fy - 1, 3, 1), to: utc(fy, 2, 31) };
    default:
      return { from: utc(fy, 3, 1), to: today };
  }
}

/** The same number of days immediately before. */
export function previousRange({ from, to }: Range): Range {
  const length = daysBetween(from, to);
  const end = addDays(from, -1);
  return { from: addDays(end, -length), to: end };
}

export const autoGrain = ({ from, to }: Range): Grain => {
  const days = daysBetween(from, to) + 1;
  return days <= 31 ? 'day' : days <= 120 ? 'week' : 'month';
};

export interface Bucket extends Range {
  /** Short axis label. */
  label: string;
  /** Spelled out, for tooltips and tables. */
  title: string;
}

const month = new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'UTC' });
const dayMonth = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export function buckets({ from, to }: Range, grain: Grain): Bucket[] {
  const out: Bucket[] = [];
  let start = from;
  while (start <= to && out.length < 800) {
    const d = at(start);
    let next: string;
    if (grain === 'day') next = addDays(start, 1);
    else if (grain === 'week') next = addDays(start, 7 - ((d.getUTCDay() + 6) % 7));
    else next = utc(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
    const end = addDays(next, -1) < to ? addDays(next, -1) : to;
    const label = grain === 'month' ? `${month.format(d)} ${String(d.getUTCFullYear()).slice(2)}` : dayMonth.format(d);
    const title = grain === 'day' ? formatDate(start) : grain === 'week' ? `${formatDate(start)} to ${formatDate(end)}` : `${month.format(d)} ${d.getUTCFullYear()}`;
    out.push({ from: start, to: end, label, title });
    start = next;
  }
  return out;
}
