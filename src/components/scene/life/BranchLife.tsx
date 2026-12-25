import { useEffect, useRef } from 'react';
import { useAmbientMotion, useRafLoop } from '../../../lib/hooks';
import { BLOSSOM_SITES, VIEW_H, VIEW_W, blossomTip } from '../branchGeometry';
import { BeeArt, ButterflyArt } from './art';

/*
 * Butterflies wandering around the branch and bees circling the blossoms.
 * One requestAnimationFrame loop drives all of them; each frame only writes
 * a transform (no React re-render). Stops when the tab is hidden; not
 * rendered at all with reduced motion.
 */

interface Butterfly {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  speed: number;
  phase: number;
  face: number;
}

interface Bee {
  site: number;
  ax: number;
  ay: number;
  w: number;
  phase: number;
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);

export function BranchLife({ butterflies, bees }: { butterflies: number; bees: number }) {
  const { enabled, reduce } = useAmbientMotion();
  const boxRef = useRef<HTMLDivElement>(null);
  const size = useRef({ w: 0, h: 0 });
  const flyEls = useRef<Array<HTMLDivElement | null>>([]);
  const beeEls = useRef<Array<HTMLDivElement | null>>([]);
  const flies = useRef<Butterfly[]>([]);
  const beeState = useRef<Bee[]>([]);

  // Wander area: the middle of the branch box, away from the clipped edges.
  const pickTarget = (f: Butterfly) => {
    const { w, h } = size.current;
    f.tx = rand(0.22, 0.86) * w;
    f.ty = rand(0.12, 0.92) * h;
  };

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      const first = size.current.w === 0;
      size.current = { w: width, h: height };
      if (first) {
        flies.current = Array.from({ length: butterflies }, (_, i) => {
          const f: Butterfly = {
            x: rand(0.25, 0.8) * width,
            y: rand(0.2, 0.85) * height,
            vx: 0,
            vy: 0,
            tx: 0,
            ty: 0,
            speed: rand(38, 56),
            phase: i * 2.1,
            face: 1,
          };
          pickTarget(f);
          return f;
        });
        beeState.current = Array.from({ length: bees }, (_, i) => ({
          site: i % BLOSSOM_SITES.length,
          ax: rand(34, 62),
          ay: rand(14, 26),
          w: rand(0.55, 0.85),
          phase: rand(0, Math.PI * 2),
        }));
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
    // counts are fixed for the life of this component
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useRafLoop((dt, now) => {
    const { w, h } = size.current;
    if (!w) return;
    const s = dt / 1000;
    const t = now / 1000;
    const k = 1 - Math.exp(-s * 1.7);

    flies.current.forEach((f, i) => {
      const dx = f.tx - f.x;
      const dy = f.ty - f.y;
      const d = Math.hypot(dx, dy);
      if (d < 26) pickTarget(f);
      f.vx += ((dx / (d || 1)) * f.speed - f.vx) * k;
      f.vy += ((dy / (d || 1)) * f.speed - f.vy) * k;
      f.x += f.vx * s;
      f.y += f.vy * s;
      if (Math.abs(f.vx) > 8) f.face = f.vx < 0 ? -1 : 1;
      const bob = Math.sin(t * 6.5 + f.phase) * 3.2;
      const tilt = Math.max(-16, Math.min(16, f.vy * 0.28));
      const el = flyEls.current[i];
      if (el) el.style.transform = `translate3d(${f.x.toFixed(1)}px, ${(f.y + bob).toFixed(1)}px, 0) scaleX(${f.face}) rotate(${tilt.toFixed(1)}deg)`;
    });

    beeState.current.forEach((b, i) => {
      const tip = blossomTip(BLOSSOM_SITES[b.site]!);
      const cx = (tip.x / VIEW_W) * w;
      const cy = (tip.y / VIEW_H) * h;
      const a = t * b.w + b.phase;
      // figure-of-eight loop with a little jitter, like a bee working flowers
      const x = cx + Math.sin(a) * b.ax + Math.sin(t * 11 + b.phase) * 1.4;
      const y = cy + Math.sin(2 * a) * b.ay + Math.cos(t * 13 + b.phase) * 1.2;
      const face = Math.cos(a) >= 0 ? 1 : -1;
      const el = beeEls.current[i];
      if (el) el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scaleX(${face})`;
    });
  }, enabled && butterflies + bees > 0);

  if (reduce || butterflies + bees === 0) return null;

  return (
    <div ref={boxRef} aria-hidden="true" className="pointer-events-none absolute inset-0">
      {Array.from({ length: butterflies }, (_, i) => (
        <div
          key={`b${i}`}
          ref={(el) => {
            flyEls.current[i] = el;
          }}
          className="absolute left-0 top-0 -ml-[18px] -mt-[15px] will-change-transform"
          style={{ transform: 'translate3d(-200px,-200px,0)' }}
        >
          <ButterflyArt palette={i} />
        </div>
      ))}
      {Array.from({ length: bees }, (_, i) => (
        <div
          key={`e${i}`}
          ref={(el) => {
            beeEls.current[i] = el;
          }}
          className="absolute left-0 top-0 -ml-[11px] -mt-[9px] will-change-transform"
          style={{ transform: 'translate3d(-200px,-200px,0)' }}
        >
          <BeeArt />
        </div>
      ))}
    </div>
  );
}
