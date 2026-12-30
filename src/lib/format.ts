const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const inrWhole = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});
const plain = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

export const formatINR = (n: number) => inr.format(Number.isFinite(n) ? n : 0);
export const formatINRWhole = (n: number) => inrWhole.format(Number.isFinite(n) ? n : 0);
export const formatNumber = (n: number) => plain.format(Number.isFinite(n) ? n : 0);

/** "12 Dec 2026" */
export function formatDate(iso: string | Date) {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

/** "Saturday, 12 December 2026" */
export function formatLongDate(d: Date) {
  return d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

/** "7:42 am" */
const shortDate = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
export const formatShortDate = (d: Date) => shortDate.format(d);

export function formatTime(d: Date) {
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

/** Local calendar date as yyyy-mm-dd (for <input type="date">). */
export function todayISODate(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]!.toUpperCase())
      .join('') || 'A'
  );
}

export function firstName(name: string) {
  return name.split(/\s+/)[0] ?? name;
}

export function parseAmount(raw: string) {
  const cleaned = raw.replace(/[,\s₹]/g, '');
  if (cleaned === '') return NaN;
  return Number(cleaned);
}

// ── Amount in words, Indian numbering (for printed vouchers) ──────────
const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function belowHundred(n: number): string {
  if (n < 20) return ONES[n]!;
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? ' ' + ONES[n % 10] : ''}`;
}
function belowThousand(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  return [h ? `${ONES[h]} Hundred` : '', r ? belowHundred(r) : ''].filter(Boolean).join(' ');
}

export function amountInWords(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0) return '';
  const rupees = Math.floor(amount);
  const paise = Math.round((amount - rupees) * 100);
  if (rupees === 0 && paise === 0) return 'Rupees Zero Only';

  const parts: string[] = [];
  let n = rupees;
  const crore = Math.floor(n / 1_00_00_000);
  n %= 1_00_00_000;
  const lakh = Math.floor(n / 1_00_000);
  n %= 1_00_000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (crore) parts.push(`${belowThousand(crore)} Crore`);
  if (lakh) parts.push(`${belowHundred(lakh)} Lakh`);
  if (thousand) parts.push(`${belowHundred(thousand)} Thousand`);
  if (n) parts.push(belowThousand(n));

  let words = rupees ? `Rupees ${parts.join(' ')}` : 'Rupees Zero';
  if (paise) words += ` and ${belowHundred(paise)} Paise`;
  return `${words} Only`;
}

const short = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });
/** "₹3.4L", "₹1.2Cr": for axes and other tight places. */
export function formatCompactINR(n: number) {
  const size = Math.abs(n);
  const [unit, divide] = size >= 1e7 ? ['Cr', 1e7] : size >= 1e5 ? ['L', 1e5] : size >= 1e3 ? ['K', 1e3] : ['', 1];
  return `${n < 0 ? '−' : ''}₹${short.format(size / Number(divide))}${unit}`;
}
