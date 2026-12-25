import { useSvgId } from '../../../lib/hooks';

/* Original hand-drawn creatures for the orchard. Wings flap with CSS (index.css). */

const BUTTERFLY_PALETTES = [
  { upper: '#F4715A', lower: '#FFB23E', edge: '#4A2414', spot: '#FFF3DA' },
  { upper: '#FF8C1A', lower: '#FFD873', edge: '#3E2410', spot: '#FFFBEA' },
  { upper: '#F4A300', lower: '#FFF1C9', edge: '#4A3210', spot: '#FFFFFF' },
];

/** Top-down butterfly, facing right. Each wing pair folds toward the body. */
export function ButterflyArt({ palette = 0, size = 36 }: { palette?: number; size?: number }) {
  const c = BUTTERFLY_PALETTES[palette % BUTTERFLY_PALETTES.length]!;
  const wing = (
    <g className="bfly-wing">
      <path d="M0 -1C-3-12-14-14-15-6-16 0-8 2 0 0Z" fill={c.upper} stroke={c.edge} strokeWidth="1" />
      <path d="M0 1C-4 4-11 9-9 12-6 14-1 8 0 1Z" fill={c.lower} stroke={c.edge} strokeWidth="1" />
      <circle cx="-10" cy="-7" r="1.6" fill={c.spot} />
      <circle cx="-6" cy="8" r="1.1" fill={c.spot} />
    </g>
  );
  return (
    <svg width={size} height={size * 0.86} viewBox="-16 -15 32 28" aria-hidden="true" className="overflow-visible">
      {wing}
      <g transform="scale(-1 1)">{wing}</g>
      <ellipse cx="0" cy="0" rx="1.3" ry="6.5" fill={c.edge} />
      <path d="M0-6C1-10 3-12 5-13M0-6C-1-10-3-12-5-13" stroke={c.edge} strokeWidth="0.8" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** Side-view honey bee, facing right, with buzzing wings. */
export function BeeArt({ size = 22 }: { size?: number }) {
  const id = useSvgId('bee');
  return (
    <svg width={size} height={size * 0.8} viewBox="-12 -10 25 20" aria-hidden="true" className="overflow-visible">
      <defs>
        <clipPath id={`${id}-b`}>
          <ellipse cx="0" cy="1" rx="7" ry="4.8" />
        </clipPath>
      </defs>
      <g className="bee-wing">
        <ellipse cx="-1.5" cy="-5" rx="3.6" ry="5.6" transform="rotate(-22 -1.5 -5)" fill="#ffffff" fillOpacity="0.7" stroke="#C9D6E3" strokeWidth="0.5" />
        <ellipse cx="2.6" cy="-4.6" rx="3" ry="5" transform="rotate(16 2.6 -4.6)" fill="#ffffff" fillOpacity="0.6" stroke="#C9D6E3" strokeWidth="0.5" />
      </g>
      <ellipse cx="0" cy="1" rx="7" ry="4.8" fill="#F4B400" />
      <g clipPath={`url(#${id}-b)`} fill="#2A1A0A">
        <rect x="-3.4" y="-5" width="2" height="12" />
        <rect x="0.8" y="-5" width="2" height="12" />
        <rect x="-8" y="-5" width="1.6" height="12" />
      </g>
      <circle cx="7.6" cy="0.4" r="3" fill="#2A1A0A" />
      <path d="M-7 1.5L-10 2.2-7 3" fill="#2A1A0A" />
      <path d="M8.5-2.4C9.5-5 11-6 12-6.4" stroke="#2A1A0A" strokeWidth="0.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** Rose-ringed parakeet in flight, side view, facing right. */
export function ParrotArt({ width = 96, flapDelay = 0 }: { width?: number; flapDelay?: number }) {
  const id = useSvgId('parrot');
  return (
    <svg width={width} height={width * 0.52} viewBox="0 0 120 62" aria-hidden="true" className="overflow-visible">
      <defs>
        <linearGradient id={`${id}-body`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5BD27A" />
          <stop offset="1" stopColor="#21924A" />
        </linearGradient>
        <linearGradient id={`${id}-tail`} x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#2B9A50" />
          <stop offset="1" stopColor="#7FC86A" />
        </linearGradient>
      </defs>
      {/* far wing (behind the body), flaps in step */}
      <path
        className="parrot-wing"
        style={{ animationDelay: `${flapDelay}s`, opacity: 0.55 }}
        d="M76 27C70 13 58 5 46 2 52 10 60 19 64 29Z"
        fill="#167036"
      />
      {/* tail */}
      <path d="M56 30C42 32 22 37 2 46 22 41 42 39 58 36Z" fill={`url(#${id}-tail)`} />
      <path d="M56 33C42 37 26 44 10 52 28 46 44 41 58 37Z" fill="#3FA85A" opacity="0.85" />
      {/* body */}
      <path d="M50 31C56 21 76 18 88 22 97 25 99 34 90 38 78 43 58 41 50 31Z" fill={`url(#${id}-body)`} />
      {/* head */}
      <circle cx="92" cy="24" r="8.5" fill="#4CC96B" />
      {/* collar: black above rose */}
      <path d="M85 30C89 34 95 34 99 30" stroke="#2A1A0A" strokeWidth="1.7" fill="none" strokeLinecap="round" />
      <path d="M85.5 32C89 35.5 95 35.5 98.5 32" stroke="#F27A8A" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      {/* beak */}
      <path d="M98.5 20.5C106 20.5 108.5 27 104 31 102.5 28 100.5 27 97.5 27Z" fill="#E8462A" />
      <path d="M98 27.5C100.5 27.5 102 29 102 31 100 30.5 98.5 29.5 98 27.5Z" fill="#A82E1C" />
      {/* eye */}
      <circle cx="94.5" cy="21.6" r="2.4" fill="#FFF6D8" />
      <circle cx="95" cy="21.6" r="1.4" fill="#1B1B1B" />
      {/* near wing, flapping around the shoulder */}
      <g className="parrot-wing" style={{ animationDelay: `${flapDelay}s` }}>
        <path d="M76 27C68 10 52 1 34 0 44 8 54 19 60 30Z" fill="#1F7A3A" />
        <path d="M60 30C54 22 46 14 36 7M66 28C60 19 52 11 42 5" stroke="#145C2A" strokeWidth="1.1" fill="none" strokeLinecap="round" />
      </g>
    </svg>
  );
}
