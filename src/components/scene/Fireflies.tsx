import { useState, type CSSProperties } from 'react';
import { particleCount } from '../../lib/budget';
import { useScene } from './SceneContext';

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const px = (n: number) => `${n.toFixed(1)}px`;

/**
 * Fireflies (15–25, fewer on phones — lib/budget.ts) that drift and blink at random (night scene only).
 * With reduced motion they stay put and glow softly (see index.css).
 */
export function Fireflies() {
  const { tier } = useScene();
  const [flies] = useState(() =>
    Array.from({ length: particleCount('fireflies', tier) }, (_, i) => ({
      i,
      left: rand(3, 97),
      top: rand(30, 94),
      size: rand(4, 8),
      dur: rand(9, 18),
      delay: -rand(0, 18),
      blink: rand(2.4, 5.6),
      path: Array.from({ length: 6 }, () => rand(-70, 70)),
    })),
  );

  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {flies.map((f) => (
        <span
          key={f.i}
          className="firefly absolute"
          style={
            {
              left: `${f.left}%`,
              top: `${f.top}%`,
              '--dur': `${f.dur}s`,
              '--delay': `${f.delay}s`,
              '--x1': px(f.path[0]!),
              '--y1': px(f.path[1]! * 0.6),
              '--x2': px(f.path[2]!),
              '--y2': px(f.path[3]! * 0.6),
              '--x3': px(f.path[4]!),
              '--y3': px(f.path[5]! * 0.6),
            } as CSSProperties
          }
        >
          <span
            className="firefly-glow block rounded-full"
            style={
              {
                width: f.size,
                height: f.size,
                '--blink': `${f.blink}s`,
                background: 'radial-gradient(circle, #FFFCD6 0%, #EEF78A 38%, rgba(214,240,110,0) 72%)',
                boxShadow: `0 0 ${f.size * 2.2}px ${f.size * 0.7}px rgba(226,245,120,.42)`,
              } as CSSProperties
            }
          />
        </span>
      ))}
    </div>
  );
}
