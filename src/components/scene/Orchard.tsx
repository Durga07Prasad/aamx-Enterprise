import { useMemo } from 'react';
import { seeded } from '../../lib/hooks';

/* Distant rows of mango trees and the near tree line, as silhouettes. */

function hillPath(width: number, height: number, y: (x: number) => number) {
  let d = `M0 ${height} L0 ${y(0).toFixed(1)}`;
  for (let x = 30; x <= width; x += 30) d += ` L${x} ${y(x).toFixed(1)}`;
  return `${d} L${width} ${height} Z`;
}

interface Tree {
  x: number;
  base: number;
  r: number;
}

function Canopy({ x, base, r }: Tree) {
  return (
    <g>
      <rect x={x - r * 0.07} y={base - r * 0.7} width={r * 0.14} height={r * 0.75} rx={r * 0.05} />
      <circle cx={x} cy={base - r * 1.15} r={r} />
      <circle cx={x - r * 0.72} cy={base - r * 0.78} r={r * 0.74} />
      <circle cx={x + r * 0.74} cy={base - r * 0.8} r={r * 0.72} />
      <circle cx={x + r * 0.15} cy={base - r * 1.55} r={r * 0.62} />
    </g>
  );
}

export function FarOrchard() {
  const { hill, trees } = useMemo(() => {
    const y = (x: number) => 228 + 16 * Math.sin(x / 170) + 9 * Math.sin(x / 63 + 1);
    const rand = seeded(7);
    const list: Tree[] = [];
    for (let x = 10; x < 1460; x += 58 + rand() * 26) {
      list.push({ x, base: y(x) + 6, r: 20 + rand() * 14 });
    }
    return { hill: hillPath(1440, 360, y), trees: list };
  }, []);

  return (
    <svg viewBox="0 0 1440 360" preserveAspectRatio="xMidYMax slice" className="size-full" aria-hidden="true">
      <g style={{ fill: 'var(--hill-far)' }} opacity="0.92">
        {trees.map((t) => (
          <Canopy key={t.x} {...t} />
        ))}
        <path d={hill} />
      </g>
    </svg>
  );
}

export function NearOrchard() {
  const { ground, trees } = useMemo(() => {
    const y = (x: number) => 214 + 14 * Math.sin(x / 210 + 2) + 6 * Math.sin(x / 80);
    // Left-hand trees stay low so the login headline sits on open sky.
    const list: Tree[] = [
      { x: 30, base: y(30) + 12, r: 66 },
      { x: 190, base: y(190) + 10, r: 44 },
      { x: 330, base: y(330) + 6, r: 30 },
      { x: 1120, base: y(1120) + 6, r: 42 },
      { x: 1260, base: y(1260) + 8, r: 72 },
      { x: 1420, base: y(1420) + 10, r: 100 },
    ];
    return { ground: hillPath(1440, 300, y), trees: list };
  }, []);

  return (
    <svg viewBox="0 0 1440 300" preserveAspectRatio="xMidYMax slice" className="size-full" aria-hidden="true">
      <g style={{ fill: 'var(--hill-near)' }}>
        {trees.map((t) => (
          <Canopy key={t.x} {...t} />
        ))}
      </g>
      <path d={ground} style={{ fill: 'var(--ground)' }} />
      {/* grass tufts */}
      <g style={{ stroke: 'var(--ground)' }} strokeWidth="3" strokeLinecap="round" fill="none">
        {[90, 160, 420, 520, 640, 760, 880, 990, 1180, 1330].map((x, i) => {
          const base = 214 + 14 * Math.sin(x / 210 + 2) + 6 * Math.sin(x / 80) + 2;
          return (
            <g key={x}>
              <path d={`M${x} ${base}q-4-12-10-18`} />
              <path d={`M${x + 4} ${base}q1-14 ${i % 2 ? 6 : -3}-22`} />
              <path d={`M${x + 8} ${base}q5-10 12-15`} />
            </g>
          );
        })}
      </g>
    </svg>
  );
}
