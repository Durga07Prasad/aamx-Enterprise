import { lazy, Suspense, useCallback, useMemo, useRef } from 'react';
import type { AmbientPlan, DeviceTier } from '../../lib/budget';
import { particleCount } from '../../lib/budget';
import { LEAF, LEAF_SHADE, LEAF_VEIN, MANGOES, WHORLS } from './branchGeometry';
import { BranchLife } from './life/BranchLife';
import { SwingingMango } from './Mango';

// Seasonal extras load only when their season is on.
const Blossoms = lazy(() => import('./seasonal/MangoSeason').then((m) => ({ default: m.Blossoms })));
const Drips = lazy(() => import('./seasonal/Monsoon').then((m) => ({ default: m.Drips })));

/*
 * The mango branch that reaches in from the top-left of the login scene.
 * Branch and leaves are one SVG (viewBox 1000 × 440); mangoes, butterflies,
 * bees and raindrops are separate layers positioned in the same coordinate
 * space (see branchGeometry.ts) so each can move on its own GPU layer.
 */
export function Branch({ paused, plan, tier }: { paused: boolean; plan: AmbientPlan; tier: DeviceTier }) {
  // only one mango may be falling at a time
  const falling = useRef(false);
  const claimFall = useCallback(() => {
    if (falling.current) return false;
    falling.current = true;
    return true;
  }, []);
  const releaseFall = useCallback(() => {
    falling.current = false;
  }, []);

  // counts are picked once per plan/tier so re-renders don't reshuffle them
  const counts = useMemo(
    () => ({
      butterflies: plan.butterflies ? particleCount('butterflies', tier) : 0,
      bees: plan.bees ? particleCount('bees', tier) : 0,
      blossoms: particleCount('blossoms', tier),
      drips: particleCount('drips', tier),
    }),
    [plan.butterflies, plan.bees, tier],
  );
  const { butterflies, bees } = counts;

  let n = 0;
  return (
    <div className="relative aspect-[1000/440] w-full">
      <svg viewBox="0 0 1000 440" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
        {/* main limb, tapering to the tip */}
        <path
          d="M-40 26C150 16 330 42 500 74C640 100 760 110 912 114L912 120C760 121 640 115 500 95C330 68 150 54-40 66Z"
          style={{ fill: 'var(--branch)' }}
        />
        <path d="M-40 30C150 22 330 46 500 77C640 102 760 111 905 116" style={{ stroke: 'var(--branch-dark)' }} strokeWidth="3" fill="none" opacity="0.5" />
        {/* twigs */}
        <g style={{ stroke: 'var(--branch)' }} fill="none" strokeLinecap="round">
          <path d="M250 50C252 82 240 112 238 150" strokeWidth="6" />
          <path d="M520 86C531 130 550 170 548 214" strokeWidth="5" />
          <path d="M735 111C732 140 724 158 720 176" strokeWidth="4" />
          <path d="M400 64C410 40 420 24 436 8" strokeWidth="5" />
          <path d="M905 117C930 112 948 108 970 98" strokeWidth="3" />
          <path d="M150 40C160 30 165 30 170 36" strokeWidth="4" />
        </g>
        {plan.blossoms && (
          <Suspense fallback={null}>
            <Blossoms count={counts.blossoms} />
          </Suspense>
        )}
        {/* leaves */}
        {WHORLS.map(([x, y, s, angles]) =>
          angles.map((a) => {
            const dark = n++ % 3 === 0;
            return (
              <g key={`${x}-${a}`} transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`}>
                <path d={LEAF} style={{ fill: dark ? 'var(--leaf-dark)' : 'var(--leaf)' }} />
                <path d={LEAF_SHADE} style={{ fill: 'var(--leaf-dark)' }} opacity="0.55" />
                <path d={LEAF_VEIN} style={{ stroke: 'var(--leaf-vein)' }} strokeWidth="1.4" fill="none" opacity="0.7" />
              </g>
            );
          }),
        )}
      </svg>

      {plan.rain && (
        <Suspense fallback={null}>
          <Drips count={counts.drips} />
        </Suspense>
      )}

      {MANGOES.map((m) => (
        <SwingingMango
          key={m.left}
          {...m}
          wet={plan.wetMangoes}
          paused={paused}
          claimFall={claimFall}
          releaseFall={releaseFall}
        />
      ))}

      <BranchLife key={`${butterflies}-${bees}`} butterflies={butterflies} bees={bees} />
    </div>
  );
}
