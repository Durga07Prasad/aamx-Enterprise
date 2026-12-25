import { useSvgId } from '../../lib/hooks';

/** Original Aamwala mark: a ripe mango with a single gold-veined leaf. */
export function MangoMark({ className, tone = 'color' }: { className?: string; tone?: 'color' | 'cream' }) {
  const id = useSvgId('mark');
  const leaf = tone === 'cream' ? '#EAD7A6' : '#1F4D2B';
  const stem = tone === 'cream' ? '#EAD7A6' : '#5B3A22';
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`${id}-body`} cx="36%" cy="32%" r="74%">
          <stop offset="0" stopColor="#FFE38F" />
          <stop offset="0.55" stopColor="#F4A300" />
          <stop offset="1" stopColor="#E0661A" />
        </radialGradient>
        <radialGradient id={`${id}-blush`} cx="78%" cy="30%" r="55%">
          <stop offset="0" stopColor="#E8481C" stopOpacity="0.55" />
          <stop offset="1" stopColor="#E8481C" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-leaf`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={leaf} stopOpacity="0.85" />
          <stop offset="1" stopColor={leaf} />
        </linearGradient>
      </defs>
      <path
        d="M24.5 12.2c8.9-.8 14.6 6.6 14 16.1-.6 9.8-7.2 16-14.9 15.9-7.1-.1-12.4-5.4-12.6-12.4-.2-7.9 3.4-12.6 6.3-15.6 2.2-2.3 4.4-3.8 7.2-4z"
        fill={`url(#${id}-body)`}
      />
      <path
        d="M24.5 12.2c8.9-.8 14.6 6.6 14 16.1-.6 9.8-7.2 16-14.9 15.9-7.1-.1-12.4-5.4-12.6-12.4-.2-7.9 3.4-12.6 6.3-15.6 2.2-2.3 4.4-3.8 7.2-4z"
        fill={`url(#${id}-blush)`}
      />
      <ellipse cx="19.4" cy="22.5" rx="2.6" ry="5.4" transform="rotate(-24 19.4 22.5)" fill="#fff" opacity="0.4" />
      <path d="M24.6 12.6c-.7-2.6-.5-4.9.6-7.2" stroke={stem} strokeWidth="1.9" fill="none" strokeLinecap="round" />
      <path d="M25.3 9.4c3.2-4.8 8.7-6.9 14.6-5.6-2.7 5.3-8.5 7.8-14.6 5.6z" fill={`url(#${id}-leaf)`} />
      <path d="M26.4 8.9c3.6-1.9 7.6-3 11.6-3.6" stroke="#C9A24B" strokeWidth="0.9" fill="none" strokeLinecap="round" />
    </svg>
  );
}
