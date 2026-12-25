import { useState, type CSSProperties } from 'react';
import { downwardLeafTips, pctX, pctY } from '../branchGeometry';

const rand = (min: number, max: number) => min + Math.random() * (max - min);

/**
 * Soft light rain for the monsoon. Thin slanted streaks falling on CSS
 * keyframes (transform only), plus a faint overcast haze at the top of the
 * sky. Hidden entirely with reduced motion.
 */
export function Rain({ count }: { count: number }) {
  const [drops] = useState(() =>
    Array.from({ length: count }, (_, i) => ({
      i,
      left: rand(-6, 106),
      length: rand(14, 26),
      duration: rand(0.7, 1.15),
      delay: -rand(0, 1.2),
      opacity: rand(0.35, 0.75),
    })),
  );

  return (
    <div aria-hidden="true" className="rain-layer pointer-events-none absolute inset-0 overflow-hidden">
      <div
        className="absolute inset-x-0 top-0 h-1/2"
        style={{ background: 'linear-gradient(180deg, rgba(96,118,128,0.22), transparent)' }}
      />
      <div className="absolute -inset-x-[12%] -top-[8%] h-[116%]" style={{ transform: 'rotate(9deg)' }}>
        {drops.map((d) => (
          <span
            key={d.i}
            className="rain-drop absolute top-0 block w-[1.5px] rounded-full"
            style={
              {
                left: `${d.left}%`,
                height: d.length,
                opacity: d.opacity,
                '--dur': `${d.duration}s`,
                '--delay': `${d.delay}s`,
              } as CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
}

/** Raindrops gathering on leaf tips, sliding off and falling. Lives inside the branch box. */
export function Drips({ count }: { count: number }) {
  const [drips] = useState(() => {
    const tips = downwardLeafTips();
    const step = Math.max(1, Math.floor(tips.length / count));
    return tips
      .filter((_, i) => i % step === 0)
      .slice(0, count)
      .map((t, i) => ({
        i,
        left: pctX(t.x),
        top: pctY(t.y),
        sx: t.dx * 12,
        sy: t.dy * 12,
        duration: rand(3.2, 5.2),
        delay: -rand(0, 5),
      }));
  });

  return (
    <div aria-hidden="true" className="drips pointer-events-none absolute inset-0">
      {drips.map((d) => (
        <span
          key={d.i}
          className="drip absolute -ml-[3px] -mt-[4px] block"
          style={
            {
              left: `${d.left}%`,
              top: `${d.top}%`,
              '--sx': `${d.sx.toFixed(1)}px`,
              '--sy': `${d.sy.toFixed(1)}px`,
              '--dur': `${d.duration}s`,
              '--delay': `${d.delay}s`,
            } as CSSProperties
          }
        >
          <svg width="6" height="9" viewBox="0 0 6 9">
            <path d="M3 0C4.6 2.4 6 4 6 5.8a3 3 0 0 1-6 0C0 4 1.4 2.4 3 0z" fill="rgba(235,245,255,0.9)" />
            <circle cx="2.1" cy="5.6" r="0.8" fill="#ffffff" />
          </svg>
        </span>
      ))}
    </div>
  );
}
