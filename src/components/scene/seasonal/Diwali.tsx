import { useMemo, type CSSProperties } from 'react';

/*
 * Diwali: marigold garlands swagged along the top edge (still) and clay
 * diyas with softly flickering flames near the bottom (CSS, transform +
 * opacity only; static with reduced motion).
 */

function Marigold({ x, y, r, yellow }: { x: number; y: number; r: number; yellow: boolean }) {
  const outer = yellow ? '#F4B400' : '#F28C0F';
  const ruffle = yellow ? '#D99A00' : '#D9650C';
  const inner = yellow ? '#FFD24A' : '#FFA62B';
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={outer} />
      <circle cx={x} cy={y} r={r - 0.8} fill="none" stroke={ruffle} strokeWidth={r * 0.28} strokeDasharray="1.6 1.4" />
      <circle cx={x} cy={y} r={r * 0.62} fill={inner} />
      <circle cx={x} cy={y} r={r * 0.62} fill="none" stroke={ruffle} strokeWidth={r * 0.16} strokeDasharray="1.2 1.2" opacity="0.8" />
      <circle cx={x - r * 0.2} cy={y - r * 0.25} r={r * 0.22} fill="#FFE9A6" opacity="0.8" />
    </g>
  );
}

/** Swags of marigolds hung along the top edge, with short strands at each hook. */
export function Garland() {
  const { swagFlowers, strands } = useMemo(() => {
    const hooks = [0, 240, 480, 720, 960, 1200, 1440];
    const swagFlowers: Array<{ x: number; y: number; r: number; yellow: boolean }> = [];
    for (let h = 0; h < hooks.length - 1; h++) {
      const x0 = hooks[h]!;
      const x1 = hooks[h + 1]!;
      const n = 15;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        swagFlowers.push({ x: x0 + (x1 - x0) * t, y: 8 + 46 * 4 * t * (1 - t), r: 8.5, yellow: i % 2 === 1 });
      }
    }
    const strands = hooks.slice(1, -1).map((x) => ({
      x,
      flowers: [0, 1, 2, 3].map((i) => ({ x, y: 22 + i * 15, r: 7.2 - i * 0.6, yellow: i % 2 === 0 })),
    }));
    return { swagFlowers, strands };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[78px] sm:h-[104px]">
      <svg viewBox="0 0 1440 110" preserveAspectRatio="xMidYMin slice" className="size-full overflow-visible">
        {strands.map((s) => (
          <g key={s.x}>
            <path d={`M${s.x} 4V78`} stroke="#B88A2E" strokeWidth="1.2" />
            {s.flowers.map((f) => (
              <Marigold key={f.y} {...f} />
            ))}
            {/* mango-leaf pair and a little gold bell at the end */}
            <path d={`M${s.x} 84c-4 8-10 13-16 14 3-7 9-12 16-14z`} fill="#2F6B3A" />
            <path d={`M${s.x} 84c4 8 10 13 16 14-3-7-9-12-16-14z`} fill="#3E8A47" />
            <path d={`M${s.x - 4} 92h8l-1.4 7h-5.2z`} fill="#D4A63C" />
            <circle cx={s.x} cy="100.5" r="1.6" fill="#B88A2E" />
          </g>
        ))}
        {swagFlowers.map((f, i) => (
          <Marigold key={i} {...f} />
        ))}
        {[0, 240, 480, 720, 960, 1200, 1440].map((x) => (
          <circle key={x} cx={x} cy="6" r="4.5" fill="#C9A24B" stroke="#8A6A1F" strokeWidth="1" />
        ))}
      </svg>
    </div>
  );
}

const DIYA_SPOTS = {
  full: [24, 34, 46, 56, 96],
  lite: [7, 50, 93],
};

function DiyaArt() {
  return (
    <svg viewBox="0 0 60 30" className="block w-full overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id="diya-clay" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#C8682F" />
          <stop offset="1" stopColor="#8A3A15" />
        </linearGradient>
      </defs>
      <path d="M4 11C6 25 40 30 52 17L58 9C50 12 20 12 4 11Z" fill="url(#diya-clay)" />
      <ellipse cx="29" cy="11" rx="25" ry="3.6" fill="#9E4A1F" />
      <ellipse cx="28" cy="11" rx="20" ry="2.2" fill="#5E260C" />
      <path d="M10 17C18 21 34 22 46 18" stroke="#F4C04A" strokeWidth="1.2" fill="none" strokeDasharray="2 2.4" />
      {[14, 22, 30, 38].map((x) => (
        <circle key={x} cx={x} cy="21.5" r="1.1" fill="#F4C04A" />
      ))}
    </svg>
  );
}

/** Clay diyas along the ground with glowing, gently flickering flames. */
export function Diyas({ tier }: { tier: 'full' | 'lite' }) {
  const spots = DIYA_SPOTS[tier];
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {spots.map((left, i) => (
        <div
          key={left}
          className="absolute bottom-[1.2%] w-[46px] -translate-x-1/2 sm:w-[56px]"
          style={{ left: `${left}%` }}
        >
          {/* glow */}
          <div
            className="diya-glow absolute left-[90%] top-[-30%] size-[150px] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={
              {
                background: 'radial-gradient(circle, rgba(255,196,96,0.55) 0%, rgba(255,140,26,0.18) 40%, transparent 70%)',
                '--delay': `${-i * 0.7}s`,
              } as CSSProperties
            }
          />
          {/* flame, sitting on the spout */}
          <div
            className="diya-flame absolute left-[90%] top-[-62%] w-[14px] -translate-x-1/2 sm:w-[16px]"
            style={{ '--dur': `${1.2 + (i % 3) * 0.25}s`, '--delay': `${-i * 0.4}s` } as CSSProperties}
          >
            <svg viewBox="0 0 20 34" className="block w-full">
              <defs>
                <radialGradient id={`diya-flame-${i}`} cx="50%" cy="70%" r="65%">
                  <stop offset="0" stopColor="#FFFBE6" />
                  <stop offset="0.45" stopColor="#FFD24A" />
                  <stop offset="1" stopColor="#FF8C1A" />
                </radialGradient>
              </defs>
              <path d="M10 0C16 10 20 18 17 25 15 31 5 31 3 25 0 18 4 10 10 0Z" fill={`url(#diya-flame-${i})`} />
              <ellipse cx="10" cy="25" rx="3" ry="4.4" fill="#ffffff" opacity="0.85" />
            </svg>
          </div>
          <div className="relative">
            <DiyaArt />
          </div>
        </div>
      ))}
    </div>
  );
}
