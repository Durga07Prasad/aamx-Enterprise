import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, useInView, useReducedMotion } from 'motion/react';
import { useDeviceTier, useMediaQuery } from '../../lib/hooks';
import { EASE } from '../../lib/motion';

// three.js lives in its own chunk, fetched only when this decides to use it.
const loadOrb = () => import('./MangoOrb');
const MangoOrb = lazy(loadOrb);

/** If the 3D chunk fails to load or throws, keep the SVG and carry on. */
class Quiet3DBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const hasWebGL2 = () => typeof window !== 'undefined' && 'WebGL2RenderingContext' in window;

/**
 * The hero's mango: a lazy-loaded 3D mango on capable desktops, the SVG
 * mango everywhere else. The SVG shows first and cross-fades out once the
 * first 3D frame is drawn, so there is never an empty corner.
 *
 * 3D only when: "full" device tier (desktop, > 4 cores, no data-saver), a
 * viewport ≥ 1024px, WebGL 2, no reduced-motion preference, and the hero is near the viewport
 * — then it waits for an idle moment before fetching three.js.
 */
export function HeroMango({ fallback, className }: { fallback: ReactNode; className?: string }) {
  const tier = useDeviceTier();
  const reduce = useReducedMotion() ?? false;
  // laptops and up: below this the hero text needs the room
  const wide = useMediaQuery('(min-width: 1024px)');
  const ref = useRef<HTMLDivElement>(null);
  const near = useInView(ref, { once: true, margin: '200px' });
  const [idle, setIdle] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const allowed = tier === 'full' && wide && !reduce && hasWebGL2() && !failed;

  useEffect(() => {
    if (!allowed || !near) return;
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(() => setIdle(true), { timeout: 1800 });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = window.setTimeout(() => setIdle(true), 500);
    return () => window.clearTimeout(t);
  }, [allowed, near]);

  const show3D = allowed && ready;

  return (
    <div ref={ref} aria-hidden="true" className={className}>
      <motion.div
        className="absolute inset-0"
        initial={false}
        animate={{ opacity: show3D ? 0 : 1, scale: show3D ? 0.92 : 1 }}
        transition={{ duration: 0.8, ease: EASE.out }}
      >
        {fallback}
      </motion.div>

      {allowed && idle && (
        <Quiet3DBoundary onError={() => setFailed(true)}>
          <Suspense fallback={null}>
            <motion.div
              className="absolute inset-0"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={ready ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.9 }}
              transition={{ duration: 1.1, ease: EASE.expo }}
            >
              {/* warm glow behind the fruit, and a soft contact shadow under it */}
              <span className="absolute left-1/2 top-[46%] size-[72%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,196,77,.38),rgba(244,163,0,.12)_45%,transparent_70%)]" />
              <span className="absolute bottom-[7%] left-1/2 h-[7%] w-[42%] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgba(8,24,14,.55),transparent)]" />
              <MangoOrb onReady={() => setReady(true)} onError={() => setFailed(true)} />
            </motion.div>
          </Suspense>
        </Quiet3DBoundary>
      )}
    </div>
  );
}
