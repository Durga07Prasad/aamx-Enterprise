import { useState, type CSSProperties } from 'react';
import { particleCount } from '../../lib/budget';
import { useScene } from './SceneContext';

const rand = (min: number, max: number) => min + Math.random() * (max - min);

/**
 * Mango leaves (count from lib/budget.ts) drifting down on randomised paths, forever.
 * Three nested layers: fall (vertical), sway (side to side + rotate),
 * flutter (3D flip). Pure CSS keyframes, transform only.
 */
export function DriftingLeaves() {
  const { tier } = useScene();
  const [leaves] = useState(() =>
    Array.from({ length: particleCount('driftingLeaves', tier) }, (_, i) => {
      const fall = rand(15, 27);
      return {
        i,
        left: rand(-2, 98),
        size: rand(20, 36),
        fall,
        delay: -rand(0, fall),
        drift: rand(-90, 90),
        sway: rand(18, 60),
        swayDur: rand(3.6, 6.8),
        r0: rand(-50, 0),
        r1: rand(15, 70),
        flutter: rand(1.6, 3.4),
        flip: rand(35, 75),
        dark: i % 3 === 0,
      };
    }),
  );

  return (
    <div className="drifting-leaves pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {leaves.map((l) => (
        <div
          key={l.i}
          className="leaf-fall absolute top-0"
          style={
            {
              left: `${l.left}%`,
              '--fall-dur': `${l.fall}s`,
              '--delay': `${l.delay}s`,
              '--drift': `${l.drift}px`,
            } as CSSProperties
          }
        >
          <div
            className="leaf-sway"
            style={
              {
                '--sway': `${l.sway}px`,
                '--sway-dur': `${l.swayDur}s`,
                '--r0': `${l.r0}deg`,
                '--r1': `${l.r1}deg`,
              } as CSSProperties
            }
          >
            <svg
              viewBox="0 0 60 24"
              className="leaf-flutter block"
              style={{ width: l.size, '--flutter-dur': `${l.flutter}s`, '--flip': `${l.flip}deg` } as CSSProperties}
            >
              <path d="M1 12C12 2 38 0 59 12 38 24 12 22 1 12Z" style={{ fill: l.dark ? 'var(--leaf-dark)' : 'var(--leaf)' }} />
              <path d="M1 12C12 19 38 22 59 12 38 15 14 14 1 12Z" style={{ fill: 'var(--leaf-dark)' }} opacity="0.5" />
              <path d="M2 12Q30 11 58 12" style={{ stroke: 'var(--leaf-vein)' }} strokeWidth="0.9" fill="none" />
            </svg>
          </div>
        </div>
      ))}
    </div>
  );
}
