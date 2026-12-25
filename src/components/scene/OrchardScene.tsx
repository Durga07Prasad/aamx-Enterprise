import { lazy, Suspense, useEffect, useMemo, type CSSProperties, type ReactNode } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react';
import { SCENES, SCENE_FADE_SECONDS, type SceneName, type SceneTheme } from '../../lib/scenes';
import { seeded, usePageVisible } from '../../lib/hooks';
import { cn } from '../../lib/cn';
import { SEASONS } from '../../lib/seasons';
import { ambientPlan } from '../../lib/budget';
import { particleCount } from '../../lib/budget';
import { Branch } from './Branch';
import { DriftingLeaves } from './DriftingLeaves';
import { Fireflies } from './Fireflies';
import { FarOrchard, NearOrchard } from './Orchard';
import { Parrots } from './life/Parrots';
import { useScene } from './SceneContext';

// Seasonal layers: each is its own small chunk, loaded only while its season is on.
const Rain = lazy(() => import('./seasonal/Monsoon').then((m) => ({ default: m.Rain })));
const Garland = lazy(() => import('./seasonal/Diwali').then((m) => ({ default: m.Garland })));
const Diyas = lazy(() => import('./seasonal/Diwali').then((m) => ({ default: m.Diyas })));
const Toran = lazy(() => import('./seasonal/Ugadi').then((m) => ({ default: m.Toran })));
const Kites = lazy(() => import('./seasonal/Sankranti').then((m) => ({ default: m.Kites })));

/*
 * The animated mango orchard behind the login page.
 *
 *  sky (cross-fades between scenes) → kites → far trees → near trees
 *  → diyas → fireflies → branch (mangoes, blossoms, butterflies, bees,
 *  drips) → parrots → drifting leaves or rain → garland / toran → vignette
 *
 * Which of those run is decided by ambientPlan() in lib/budget.ts, from the
 * time of day and the season (lib/seasons.ts), so no more than ~3 things
 * move at once.
 *
 * Colours for silhouettes come from CSS variables set here, so they glide
 * over ~2s when the time of day changes. Layers shift slightly with the
 * mouse on desktop (parallax). Everything pauses when the tab is hidden.
 *
 * Lazy-loaded by the login page (default export) so the sign-in form
 * paints first and the orchard fades in behind it.
 */

function sceneVars(t: SceneTheme): CSSProperties {
  return {
    '--hill-far': t.hillFar,
    '--hill-near': t.hillNear,
    '--ground': t.ground,
    '--branch': t.branch,
    '--branch-dark': t.branchDark,
    '--leaf': t.leaf,
    '--leaf-dark': t.leafDark,
    '--leaf-vein': t.leafVein,
    '--mango-light': t.mango.light,
    '--mango-mid': t.mango.mid,
    '--mango-dark': t.mango.dark,
    '--mango-blush': t.mango.blush,
    '--mango-shine': t.mango.shine,
    '--mango-shadow': t.mangoShadow,
    transitionDuration: `${SCENE_FADE_SECONDS}s`,
  } as CSSProperties;
}

/** Pointer position in [-1, 1], spring-smoothed. Desktop + fine pointer only. */
function useParallax(enabled: boolean) {
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 45, damping: 18, mass: 0.9 });
  const y = useSpring(my, { stiffness: 45, damping: 18, mass: 0.9 });

  useEffect(() => {
    if (!enabled) {
      mx.set(0);
      my.set(0);
      return;
    }
    const mq = window.matchMedia('(pointer: fine) and (min-width: 1024px)');
    const onMove = (e: PointerEvent) => {
      if (!mq.matches) return;
      mx.set((e.clientX / window.innerWidth) * 2 - 1);
      my.set((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [enabled, mx, my]);

  return { x, y };
}

function ParallaxLayer({
  px,
  py,
  depth,
  className,
  children,
}: {
  px: MotionValue<number>;
  py: MotionValue<number>;
  depth: number;
  className?: string;
  children: ReactNode;
}) {
  const x = useTransform(px, (v) => v * -depth);
  const y = useTransform(py, (v) => v * -depth * 0.6);
  // Layers never catch the pointer themselves (a full-screen layer would block
  // the mangoes underneath); children opt in with pointer-events-auto.
  return (
    <motion.div className={cn('pointer-events-none will-change-transform', className)} style={{ x, y }}>
      {children}
    </motion.div>
  );
}

function Stars({ count }: { count: number }) {
  const stars = useMemo(() => {
    const r = seeded(42);
    return Array.from({ length: count }, (_, i) => ({
      i,
      left: r() * 100,
      top: r() * 58,
      size: 1 + r() * 1.8,
      tw: 2.5 + r() * 4,
      delay: -r() * 6,
      twinkle: r() > 0.45,
    }));
  }, [count]);
  return (
    <div className="absolute inset-0">
      {stars.map((s) => (
        <span
          key={s.i}
          className={cn('absolute rounded-full bg-[#FFF8E1]', s.twinkle && 'twinkle')}
          style={
            {
              left: `${s.left}%`,
              top: `${s.top}%`,
              width: s.size,
              height: s.size,
              opacity: 0.75,
              '--tw': `${s.tw}s`,
              '--delay': `${s.delay}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

function SkyLayer({ theme, starCount }: { theme: SceneTheme; starCount: number }) {
  const { sky, orb } = theme;
  const isMoon = orb.kind === 'moon';
  return (
    <motion.div
      className="absolute inset-0"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: SCENE_FADE_SECONDS, ease: 'easeInOut' }}
    >
      {/* slow "sunrise" gradient drifting behind everything */}
      <div
        className="sky-sweep absolute inset-x-0 top-0 h-[118%]"
        style={{ background: `linear-gradient(180deg, ${sky[0]} 0%, ${sky[1]} 46%, ${sky[2]} 84%)` }}
      />
      {theme.stars && <Stars count={starCount} />}
      {/* sun / moon with its glow */}
      <div className="absolute size-0" style={{ left: orb.x, top: orb.y }}>
        <div
          className="sun-drift absolute rounded-full"
          style={{
            width: orb.glowSize,
            height: orb.glowSize,
            left: `calc(${orb.glowSize} / -2)`,
            top: `calc(${orb.glowSize} / -2)`,
            background: `radial-gradient(circle, ${orb.glow} 0%, transparent 62%)`,
          }}
        />
        <div
          className="sun-drift absolute overflow-hidden rounded-full"
          style={{
            width: orb.size,
            height: orb.size,
            left: `calc(${orb.size} / -2)`,
            top: `calc(${orb.size} / -2)`,
            background: `radial-gradient(circle at 40% 38%, ${orb.core} 0%, ${orb.core} ${isMoon ? '55%' : '42%'}, ${orb.rim} 100%)`,
            boxShadow: `0 0 70px 14px ${orb.glow}`,
          }}
        >
          {isMoon && (
            <>
              <span className="absolute left-[22%] top-[30%] size-[22%] rounded-full bg-[#BFC7CF]/35" />
              <span className="absolute left-[56%] top-[52%] size-[15%] rounded-full bg-[#BFC7CF]/30" />
              <span className="absolute left-[40%] top-[68%] size-[10%] rounded-full bg-[#BFC7CF]/30" />
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export function OrchardScene({ scene }: { scene: SceneName }) {
  const theme = SCENES[scene];
  const { season, tier } = useScene();
  const reduce = useReducedMotion();
  const visible = usePageVisible();
  const { x, y } = useParallax(!reduce);
  const plan = useMemo(() => ambientPlan(scene, SEASONS[season].ornaments), [scene, season]);
  const counts = useMemo(
    () => ({
      rain: particleCount('raindrops', tier),
      kites: particleCount('kites', tier),
      stars: particleCount('stars', tier),
    }),
    [tier],
  );

  return (
    <div
      aria-hidden="true"
      className="scene-tint fixed inset-0 overflow-hidden"
      style={sceneVars(theme)}
    >
      <AnimatePresence initial={false}>
        <SkyLayer key={scene} theme={theme} starCount={counts.stars} />
      </AnimatePresence>

      {plan.kites && (
        <ParallaxLayer px={x} py={y} depth={4} className="absolute inset-0">
          <Suspense fallback={null}>
            <Kites count={counts.kites} />
          </Suspense>
        </ParallaxLayer>
      )}

      <ParallaxLayer px={x} py={y} depth={7} className="absolute inset-x-[-4%] bottom-0 h-[46%]">
        <FarOrchard />
      </ParallaxLayer>
      <ParallaxLayer px={x} py={y} depth={15} className="absolute inset-x-[-6%] bottom-[-2%] h-[30%]">
        <NearOrchard />
      </ParallaxLayer>

      {plan.diyas && (
        <ParallaxLayer px={x} py={y} depth={15} className="absolute inset-0">
          <Suspense fallback={null}>
            <Diyas tier={tier} />
          </Suspense>
        </ParallaxLayer>
      )}

      <AnimatePresence>
        {plan.fireflies && (
          <motion.div
            key="fireflies"
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: SCENE_FADE_SECONDS }}
          >
            <Fireflies />
          </motion.div>
        )}
      </AnimatePresence>

      <ParallaxLayer
        px={x}
        py={y}
        depth={22}
        className="pointer-events-none absolute -left-[22%] -top-[2%] w-[150%] sm:-left-[8%] sm:w-[110%] lg:-left-[3%] lg:w-[min(64%,95vh)]"
      >
        <Branch paused={!visible} plan={plan} tier={tier} />
      </ParallaxLayer>

      {/* parrots cross the open sky below the foliage, in front of the branch */}
      {plan.parrots && <Parrots />}

      {plan.leaves && (
        <ParallaxLayer px={x} py={y} depth={32} className="absolute inset-0">
          <DriftingLeaves />
        </ParallaxLayer>
      )}
      {plan.rain && (
        <Suspense fallback={null}>
          <Rain key={tier} count={counts.rain} />
        </Suspense>
      )}

      {(plan.garland || plan.toran) && (
        <Suspense fallback={null}>
          {plan.garland ? <Garland /> : <Toran />}
        </Suspense>
      )}

      <AnimatePresence initial={false}>
        <motion.div
          key={scene}
          className="pointer-events-none absolute inset-0"
          style={{ background: theme.vignette }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: SCENE_FADE_SECONDS, ease: 'easeInOut' }}
        />
      </AnimatePresence>
    </div>
  );
}

export default OrchardScene;
