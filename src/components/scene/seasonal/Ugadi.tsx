import { useMemo } from 'react';
import { seeded } from '../../../lib/hooks';

/** Ugadi: a mango-leaf toran strung along the top edge, with a few marigolds. Still. */
export function Toran() {
  const items = useMemo(() => {
    const r = seeded(5);
    const span = 360;
    const out: Array<{ x: number; y: number; kind: 'leaf' | 'flower'; tilt: number; len: number; dark: boolean }> = [];
    for (let x = 6; x <= 1434; x += 30) {
      const t = (x % span) / span;
      const y = 8 + 16 * 4 * t * (1 - t);
      const i = Math.round(x / 30);
      out.push({
        x,
        y,
        kind: i % 4 === 2 ? 'flower' : 'leaf',
        tilt: (r() - 0.5) * 14,
        len: 46 + r() * 10,
        dark: i % 2 === 0,
      });
    }
    return out;
  }, []);

  const rope = useMemo(() => {
    let d = '';
    for (let x = 0; x <= 1440; x += 12) {
      const t = (x % 360) / 360;
      d += `${x === 0 ? 'M' : 'L'}${x} ${(8 + 16 * 4 * t * (1 - t)).toFixed(1)}`;
    }
    return d;
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[62px] sm:h-[84px]">
      <svg viewBox="0 0 1440 84" preserveAspectRatio="xMidYMin slice" className="size-full overflow-visible">
        {items
          .filter((it) => it.kind === 'leaf')
          .map((it) => (
            <g key={it.x} transform={`translate(${it.x} ${it.y}) rotate(${it.tilt})`}>
              <path
                d={`M0 0C-8 ${it.len * 0.3} -7 ${it.len * 0.72} 0 ${it.len} 7 ${it.len * 0.72} 8 ${it.len * 0.3} 0 0Z`}
                fill={it.dark ? '#2F6B3A' : '#3E8A47'}
              />
              <path d={`M0 2V${it.len - 3}`} stroke="#9CCB7E" strokeWidth="1" opacity="0.8" />
            </g>
          ))}
        <path d={rope} stroke="#B88A2E" strokeWidth="2.2" fill="none" />
        {items
          .filter((it) => it.kind === 'flower')
          .map((it) => (
            <g key={it.x}>
              <circle cx={it.x} cy={it.y + 4} r="7" fill="#F28C0F" />
              <circle cx={it.x} cy={it.y + 4} r="6.2" fill="none" stroke="#D9650C" strokeWidth="2" strokeDasharray="1.5 1.3" />
              <circle cx={it.x} cy={it.y + 4} r="3.6" fill="#FFB43A" />
            </g>
          ))}
      </svg>
    </div>
  );
}
