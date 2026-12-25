import { useState, type CSSProperties } from 'react';

const PALETTES = [
  ['#F4715A', '#FFD27A'],
  ['#1F4D2B', '#F4A300'],
  ['#FF8C1A', '#FFF1D6'],
];

const SPOTS = [
  { left: 40, top: 30, size: 1 },
  { left: 56, top: 12, size: 0.8 },
  { left: 88, top: 4, size: 0.7 },
];

const rand = (min: number, max: number) => min + Math.random() * (max - min);

function KiteArt({ colors: [a, b], id }: { colors: string[]; id: number }) {
  return (
    <svg width="60" height="80" viewBox="-30 -34 60 80" className="overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={`kite-string-${id}`} gradientUnits="userSpaceOnUse" x1="0" y1="2" x2="300" y2="300">
          <stop offset="0" stopColor="#3C2814" stopOpacity="0.4" />
          <stop offset="1" stopColor="#3C2814" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* string fading toward someone on a rooftop far away */}
      <path d="M0 2C60 70 160 160 300 300" stroke={`url(#kite-string-${id})`} strokeWidth="0.9" fill="none" />
      {/* tail with three bows */}
      <path d="M0 30C6 40-6 50 2 60S-4 76 4 86" stroke={a} strokeWidth="1.4" fill="none" />
      {[44, 60, 76].map((y, i) => (
        <path key={y} d={`M${i % 2 ? 4 : -2} ${y}l-6-4v8zM${i % 2 ? 4 : -2} ${y}l6-4v8z`} fill={i % 2 ? b : a} />
      ))}
      <path d="M0-30L24-4 0 30-24-4Z" fill={b} />
      <path d="M0-30L-24-4 0 30Z" fill={a} />
      <circle cx="0" cy="-4" r="6" fill={a} stroke={b} strokeWidth="2" />
      <path d="M0-30V30M-24-4Q0-14 24-4" stroke="#6B4423" strokeWidth="1.2" fill="none" />
    </svg>
  );
}

/** Sankranti: a few kites drifting and swaying high in the sky. */
export function Kites({ count }: { count: number }) {
  const [kites] = useState(() =>
    SPOTS.slice(0, count).map((s, i) => ({
      ...s,
      i,
      kx1: rand(-50, 50),
      ky1: rand(-24, 18),
      kx2: rand(-60, 60),
      ky2: rand(-20, 24),
      drift: rand(16, 24),
      sway: rand(3.4, 5),
    })),
  );

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {kites.map((k) => (
        <div
          key={k.i}
          className="kite-drift absolute"
          style={
            {
              left: `${k.left}%`,
              top: `${k.top}%`,
              '--kx1': `${k.kx1}px`,
              '--ky1': `${k.ky1}px`,
              '--kx2': `${k.kx2}px`,
              '--ky2': `${k.ky2}px`,
              '--dur': `${k.drift}s`,
            } as CSSProperties
          }
        >
          <div className="kite-sway" style={{ '--dur': `${k.sway}s`, scale: String(k.size) } as CSSProperties}>
            <KiteArt id={k.i} colors={PALETTES[k.i % PALETTES.length]!} />
          </div>
        </div>
      ))}
    </div>
  );
}
