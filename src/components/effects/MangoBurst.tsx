import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useReducedMotion } from 'motion/react';
import { useScene } from '../scene/SceneContext';
import { particleCount } from '../../lib/budget';
import { useRafLoop } from '../../lib/hooks';

/*
 * A 1.5s burst of little mangoes, leaves and gold flecks, played once right
 * after a successful sign-in as the dashboard is revealed.
 *  - Never blocks anything: pointer-events none, hidden from screen readers.
 *  - One requestAnimationFrame loop writes transform + opacity only.
 *  - Particle count comes from the performance budget (fewer on phones).
 *  - Reduced motion: nothing is drawn.
 */

const DURATION = 1.5; // seconds
const GRAVITY = 1500; // px/s²
const FADE = 0.5; // seconds of fade-out at the end

type Kind = 'mango' | 'leaf' | 'fleck';

interface Particle {
  kind: Kind;
  size: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  delay: number;
  alt: boolean;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

const LOOK: Record<Kind, (size: number, alt: boolean) => CSSProperties> = {
  mango: (s) => ({
    width: s,
    height: s * 1.22,
    borderRadius: '58% 42% 55% 45% / 62% 60% 40% 38%',
    background: 'radial-gradient(70% 70% at 34% 30%, #FFE38F, #F4A300 55%, #E0661A)',
  }),
  leaf: (s) => ({
    width: s,
    height: s * 0.55,
    borderRadius: '0 100% 0 100%',
    background: 'linear-gradient(135deg, #5E9E3E, #2F6B3A)',
  }),
  fleck: (s, alt) => ({
    width: s,
    height: s,
    borderRadius: 1.5,
    background: alt ? '#FFE38F' : '#F4C542',
  }),
};

function makeParticles(count: number): Particle[] {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const k = Math.max(0.62, Math.min(1.1, Math.min(w, h * 1.1) / 900)); // smaller screens, gentler burst
  return Array.from({ length: count }, (_, i) => {
    const kind: Kind = i % 5 < 2 ? 'fleck' : i % 5 < 4 ? 'mango' : 'leaf';
    const angle = rand(-162, -18) * (Math.PI / 180); // mostly upward, fanning out
    const speed = rand(520, 980) * k;
    return {
      kind,
      size: kind === 'mango' ? rand(12, 19) : kind === 'leaf' ? rand(14, 20) : rand(5, 8),
      x: w / 2 + rand(-24, 24),
      y: h * 0.44 + rand(-14, 14),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      rot: rand(0, 360),
      spin: rand(-540, 540) * (kind === 'mango' ? 0.4 : 1),
      delay: rand(0, 0.12),
      alt: Math.random() < 0.5,
    };
  });
}

export function MangoBurst({ onDone }: { onDone: () => void }) {
  const reduce = useReducedMotion();
  const { tier } = useScene();
  const [parts] = useState(() => (reduce ? [] : makeParticles(particleCount('celebration', tier))));
  const els = useRef<(HTMLSpanElement | null)[]>([]);
  const start = useRef<number | null>(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    if (reduce) doneRef.current();
  }, [reduce]);

  useRafLoop((dt, now) => {
    if (start.current === null) start.current = now;
    const t = (now - start.current) / 1000;
    if (t >= DURATION) {
      doneRef.current();
      return false;
    }
    const s = dt / 1000;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      const el = els.current[i];
      const local = t - p.delay;
      if (!el || local < 0) continue;
      // air drag per 60fps frame, scaled to this frame's length
      const drag = Math.pow(p.kind === 'fleck' ? 0.985 : p.kind === 'leaf' ? 0.975 : 0.992, dt / 16.67);
      p.vx *= drag;
      p.vy = p.vy * drag + GRAVITY * (p.kind === 'leaf' ? 0.55 : 1) * s;
      p.x += p.vx * s;
      p.y += p.vy * s;
      p.rot += p.spin * s;
      const grow = Math.min(1, 0.35 + local / 0.18);
      const alpha = Math.min(1, local / 0.06, (DURATION - t) / FADE);
      el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) rotate(${p.rot.toFixed(1)}deg) scale(${grow.toFixed(3)})`;
      el.style.opacity = alpha.toFixed(3);
    }
  }, !reduce && parts.length > 0);

  if (reduce || parts.length === 0) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[101] overflow-hidden">
      {parts.map((p, i) => (
        <span
          key={i}
          ref={(el) => {
            els.current[i] = el;
          }}
          className="absolute left-0 top-0 block"
          style={{
            ...LOOK[p.kind](p.size, p.alt),
            marginLeft: -p.size / 2,
            marginTop: -p.size / 2,
            opacity: 0,
            transform: `translate3d(${p.x}px, ${p.y}px, 0)`,
            // own compositor layer: moving it never repaints
            willChange: 'transform, opacity',
          }}
        />
      ))}
    </div>
  );
}
