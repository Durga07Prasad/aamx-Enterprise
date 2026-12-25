import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import { animate, useReducedMotion } from 'motion/react';
import { detectTier, type DeviceTier } from './budget';

export { useReducedMotion };

/** True while the browser tab is visible. Used to pause background animation. */
export function usePageVisible() {
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || !document.hidden);
  useEffect(() => {
    const onChange = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);
  return visible;
}

export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() =>
    typeof window === 'undefined' ? false : window.matchMedia(query).matches,
  );
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

/**
 * True on devices with a precise, hovering pointer (a mouse or trackpad).
 * Pointer-driven effects (tilt, magnetism, parallax) are off on touch screens.
 */
export function useFinePointer() {
  return useMediaQuery('(hover: hover) and (pointer: fine)');
}

/**
 * The gate for pointer-driven motion: a mouse is present and the visitor has
 * not asked for reduced motion.
 */
export function usePointerMotion() {
  const fine = useFinePointer();
  const reduce = useReducedMotion() ?? false;
  return fine && !reduce;
}

/** Current time, refreshed every `intervalMs`. */
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** A unique id that is safe inside SVG url(#…) references. */
export function useSvgId(prefix = 'aw') {
  return `${prefix}${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

/** Animates a number from its previous value to `target` once `start` is true. */
/**
 * Same count-up as useCountUp, but it writes straight into an element's text
 * instead of setting state, so the card around it doesn't re-render on every
 * frame (cheaper on slow phones).
 */
export function useCountUpText(
  ref: RefObject<HTMLElement | null>,
  target: number,
  start: boolean,
  format: (n: number) => string,
  duration = 1.4,
) {
  const reduce = useReducedMotion();
  const last = useRef(0);
  const fmt = useRef(format);
  fmt.current = format;
  useEffect(() => {
    const el = ref.current;
    if (!el || !start) return;
    if (reduce) {
      last.current = target;
      el.textContent = fmt.current(target);
      return;
    }
    const controls = animate(last.current, target, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        el.textContent = fmt.current(v);
      },
      onComplete: () => {
        last.current = target;
      },
    });
    return () => {
      controls.stop();
      last.current = target;
      el.textContent = fmt.current(target);
    };
  }, [ref, target, start, reduce, duration]);
}

export function useCountUp(target: number, start: boolean, duration = 1.4) {
  const reduce = useReducedMotion();
  const [value, setValue] = useState(0);
  const last = useRef(0);
  useEffect(() => {
    if (!start) return;
    if (reduce) {
      last.current = target;
      setValue(target);
      return;
    }
    const controls = animate(last.current, target, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setValue(v),
      onComplete: () => {
        last.current = target;
      },
    });
    return () => {
      controls.stop();
      last.current = target;
    };
  }, [target, start, reduce, duration]);
  return value;
}

/** Locks page scroll while `locked` is true (modals, drawers). */
export function useLockBodyScroll(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    const { overflow, paddingRight } = document.body.style;
    const gap = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    if (gap > 0) document.body.style.paddingRight = `${gap}px`;
    return () => {
      document.body.style.overflow = overflow;
      document.body.style.paddingRight = paddingRight;
    };
  }, [locked]);
}

/** "full" on desktops, "lite" on phones / low-power devices (see lib/budget.ts). */
export function useDeviceTier(): DeviceTier {
  const [tier, setTier] = useState<DeviceTier>(() => detectTier());
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)');
    const onChange = () => setTier(detectTier());
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return tier;
}

/**
 * The single gate for ambient (decorative) motion: off when the visitor
 * prefers reduced motion or the tab is hidden. Every looping effect checks it.
 */
export function useAmbientMotion() {
  const reduce = useReducedMotion() ?? false;
  const visible = usePageVisible();
  return { enabled: !reduce && visible, reduce, visible };
}

/**
 * Runs `step(dtMs, nowMs)` on requestAnimationFrame while `active` is true
 * and the tab is visible. Return `false` from `step` to stop the loop.
 * dt is capped at 64ms so a stalled frame never teleports particles.
 */
export function useRafLoop(step: (dt: number, now: number) => void | boolean, active: boolean) {
  const stepRef = useRef(step);
  stepRef.current = step;
  const visible = usePageVisible();

  useEffect(() => {
    if (!active || !visible) return;
    let id = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      if (stepRef.current(dt, now) === false) return;
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [active, visible]);
}

/** Seeded pseudo-random generator, so decorative layouts stay stable between renders. */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
