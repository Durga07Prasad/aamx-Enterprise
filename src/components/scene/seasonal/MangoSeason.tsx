import { useMemo } from 'react';
import { seeded } from '../../../lib/hooks';
import { BLOSSOM_SITES } from '../branchGeometry';

/**
 * Mango blossoms (Apr–Jun): upright clusters (panicles) of tiny cream and
 * blush flowers growing from the branch. Drawn inside the branch SVG, still.
 */
export function Blossoms({ count }: { count: number }) {
  const sites = BLOSSOM_SITES.slice(0, count);

  const flowers = useMemo(() => {
    const r = seeded(11);
    return sites.flatMap((s, si) => {
      const a = (s.angle * Math.PI) / 180;
      const ax = Math.cos(a);
      const ay = Math.sin(a);
      return Array.from({ length: 30 }, (_, i) => {
        const t = r();
        const spread = (1 - t * 0.8) * 19 * (r() * 2 - 1);
        return {
          key: `${si}-${i}`,
          x: s.x + ax * t * s.length - ay * spread,
          y: s.y + ay * t * s.length + ax * spread,
          r: 3.2 + r() * 2,
          blush: r() < 0.3,
        };
      });
    });
  }, [sites]);

  return (
    <g aria-hidden="true">
      {sites.map((s) => {
        const a = (s.angle * Math.PI) / 180;
        const tip = { x: s.x + Math.cos(a) * s.length, y: s.y + Math.sin(a) * s.length };
        return (
          <g key={`${s.x}-${s.y}`} style={{ stroke: 'var(--branch)' }} fill="none" strokeLinecap="round" opacity="0.85">
            <path d={`M${s.x} ${s.y}L${tip.x.toFixed(1)} ${tip.y.toFixed(1)}`} strokeWidth="2.2" />
            {[0.3, 0.55, 0.78].map((t) => {
              const bx = s.x + Math.cos(a) * s.length * t;
              const by = s.y + Math.sin(a) * s.length * t;
              const side = 9 * (1 - t);
              return (
                <path
                  key={t}
                  d={`M${(bx + Math.sin(a) * side).toFixed(1)} ${(by - Math.cos(a) * side).toFixed(1)}L${(bx - Math.sin(a) * side).toFixed(1)} ${(by + Math.cos(a) * side).toFixed(1)}`}
                  strokeWidth="1.1"
                />
              );
            })}
          </g>
        );
      })}
      {flowers.map((f) => (
        <g key={f.key}>
          <circle cx={f.x} cy={f.y} r={f.r} fill={f.blush ? '#F9DCCB' : '#FFF8E8'} stroke="#E9D2B0" strokeWidth="0.4" />
          <circle cx={f.x} cy={f.y} r={f.r * 0.32} fill="#E9B949" />
        </g>
      ))}
    </g>
  );
}
