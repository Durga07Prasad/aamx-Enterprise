import { useRef, type PointerEvent, type ReactNode } from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';
import { cn } from '../../lib/cn';
import { usePointerMotion } from '../../lib/hooks';
import { SPRING } from '../../lib/motion';

/**
 * Pulls its child towards the pointer with spring physics, then lets it
 * settle back when the pointer leaves. Transform-only. The element's box is
 * measured once on enter (never inside pointermove), so it costs no layout.
 * Mouse only; off with reduced motion.
 */
export function Magnetic({
  children,
  strength = 0.32,
  className,
}: {
  children: ReactNode;
  /** Share of the pointer's offset from centre the child follows (0–1). */
  strength?: number;
  className?: string;
}) {
  const enabled = usePointerMotion();
  const box = useRef<DOMRect | null>(null);
  const x = useSpring(useMotionValue(0), SPRING.magnetic);
  const y = useSpring(useMotionValue(0), SPRING.magnetic);

  if (!enabled) return <span className={cn('inline-flex', className)}>{children}</span>;

  const onEnter = (e: PointerEvent<HTMLSpanElement>) => {
    box.current = e.currentTarget.getBoundingClientRect();
  };
  const onMove = (e: PointerEvent<HTMLSpanElement>) => {
    const r = box.current;
    if (!r || e.pointerType !== 'mouse') return;
    x.set((e.clientX - (r.left + r.width / 2)) * strength);
    y.set((e.clientY - (r.top + r.height / 2)) * strength);
  };
  const onLeave = () => {
    box.current = null;
    x.set(0);
    y.set(0);
  };

  return (
    <motion.span
      className={cn('inline-flex', className)}
      style={{ x, y }}
      onPointerEnter={onEnter}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      {children}
    </motion.span>
  );
}
