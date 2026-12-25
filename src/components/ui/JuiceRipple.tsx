import { useCallback, useState, type PointerEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

interface Ripple {
  id: number;
  x: number;
  y: number;
  size: number;
}

const DROPS = [-150, -110, -70, -30, 10];

/**
 * Juice-drop ripple: a soft circle of juice spreads from the press point and a
 * few drops splash outward. Returns a pointer handler and the layer to render.
 */
export function useJuiceRipple(tone: 'juice' | 'light' = 'juice') {
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const reduce = useReducedMotion();

  const onPointerDown = useCallback((e: PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const size = Math.hypot(Math.max(x, rect.width - x), Math.max(y, rect.height - y)) * 2;
    setRipples((r) => [...r.slice(-3), { id: performance.now() + Math.random(), x, y, size }]);
  }, []);

  const remove = (id: number) => setRipples((r) => r.filter((i) => i.id !== id));

  const wash =
    tone === 'light'
      ? 'radial-gradient(circle, rgba(255,255,255,.55) 0%, rgba(255,245,220,.35) 45%, rgba(255,245,220,0) 70%)'
      : 'radial-gradient(circle, rgba(255,196,74,.6) 0%, rgba(255,140,26,.32) 45%, rgba(255,140,26,0) 70%)';
  const drop = tone === 'light' ? '#FFF6DA' : '#FF9F1C';

  const layer = (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[inherit]">
      <AnimatePresence>
        {ripples.map((r) => (
          <span key={r.id} className="absolute" style={{ left: r.x, top: r.y }}>
            <motion.span
              className="absolute block rounded-full"
              style={{ width: r.size, height: r.size, left: -r.size / 2, top: -r.size / 2, background: wash }}
              initial={{ scale: 0, opacity: 1 }}
              animate={{ scale: 1, opacity: 0 }}
              transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
              onAnimationComplete={() => remove(r.id)}
            />
            {!reduce &&
              DROPS.map((deg, i) => {
                const rad = (deg * Math.PI) / 180;
                const dist = 22 + (i % 2) * 12;
                return (
                  <motion.svg
                    key={deg}
                    viewBox="0 0 10 14"
                    className="absolute -left-1 -top-1.5 block h-3 w-2.5"
                    initial={{ x: 0, y: 0, opacity: 0.95, scale: 0.5, rotate: deg + 90 }}
                    animate={{ x: Math.cos(rad) * dist, y: Math.sin(rad) * dist + 10, opacity: 0, scale: 1 }}
                    transition={{ duration: 0.6, ease: [0.2, 0.7, 0.3, 1] }}
                  >
                    <path d="M5 0C7.6 3.6 10 6.4 10 9a5 5 0 0 1-10 0C0 6.4 2.4 3.6 5 0z" fill={drop} />
                  </motion.svg>
                );
              })}
          </span>
        ))}
      </AnimatePresence>
    </span>
  );

  return { onPointerDown, layer };
}
