import { useRef, type PointerEvent, type ReactNode } from 'react';
import { motion, useMotionValue, useSpring, useTransform, type HTMLMotionProps } from 'motion/react';
import { cn } from '../../lib/cn';
import { usePointerMotion } from '../../lib/hooks';
import { SPRING } from '../../lib/motion';

const GLARE = 340; // diameter of the glare spot, px

type TiltCardProps = Omit<HTMLMotionProps<'div'>, 'children' | 'style'> & {
  children: ReactNode;
  /** Largest tilt in degrees. */
  max?: number;
  /** Corner radius class for the glare layer, matching the card inside. */
  radius?: string;
  /** Show the pointer-following glare. */
  glare?: boolean;
  className?: string;
};

/**
 * Tilts in 3D towards the pointer, with a soft glare that follows it.
 *
 * Only transforms and opacity change: the tilt is rotateX/rotateY on this
 * wrapper, and the glare is a pre-drawn radial spot that is *translated*
 * (not repainted) to the pointer. The card's size is read once on enter.
 * Mouse only; with reduced motion or on touch it is a plain wrapper.
 * Motion props (variants, initial…) pass through, so it can sit in a
 * staggered list.
 */
export function TiltCard({ children, max = 6, radius = 'rounded-[24px]', glare = true, className, ...rest }: TiltCardProps) {
  const enabled = usePointerMotion();
  const box = useRef<DOMRect | null>(null);

  // pointer position inside the card, px
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const hover = useMotionValue(0);

  const rotateY = useSpring(
    useTransform(px, (v) => (box.current ? (v / box.current.width - 0.5) * 2 * max : 0)),
    SPRING.tilt,
  );
  const rotateX = useSpring(
    useTransform(py, (v) => (box.current ? (0.5 - v / box.current.height) * 2 * max : 0)),
    SPRING.tilt,
  );
  const glareX = useSpring(useTransform(px, (v) => v - GLARE / 2), SPRING.soft);
  const glareY = useSpring(useTransform(py, (v) => v - GLARE / 2), SPRING.soft);
  const glareOpacity = useSpring(hover, { stiffness: 200, damping: 30 });

  if (!enabled) {
    return (
      <motion.div className={className} {...rest}>
        {children}
      </motion.div>
    );
  }

  const onEnter = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    box.current = e.currentTarget.getBoundingClientRect();
    // start the glare where the pointer came in, without sliding from 0,0
    const x = e.clientX - box.current.left;
    const y = e.clientY - box.current.top;
    px.jump(x);
    py.jump(y);
    glareX.jump(x - GLARE / 2);
    glareY.jump(y - GLARE / 2);
    hover.set(1);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const r = box.current;
    if (!r) return;
    px.set(e.clientX - r.left);
    py.set(e.clientY - r.top);
  };
  const onLeave = () => {
    const r = box.current;
    if (r) {
      // ease back to flat
      px.set(r.width / 2);
      py.set(r.height / 2);
    }
    hover.set(0);
  };

  return (
    <motion.div
      className={cn('relative isolate', className)}
      style={{ rotateX, rotateY, transformPerspective: 1000 }}
      onPointerEnter={onEnter}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      {...rest}
    >
      {/* a deeper shadow, cross-faded in on hover (never animate shadow size) */}
      <motion.span
        aria-hidden="true"
        className={cn('pointer-events-none absolute inset-0 -z-10', radius)}
        style={{
          opacity: glareOpacity,
          boxShadow: '0 30px 60px -28px rgba(138,106,31,.55), 0 14px 28px -18px rgba(42,26,10,.35)',
        }}
      />
      {children}
      {glare && (
        <span aria-hidden="true" className={cn('pointer-events-none absolute inset-0 z-20 overflow-hidden', radius)}>
          <motion.span
            className="absolute left-0 top-0 block rounded-full"
            style={{
              width: GLARE,
              height: GLARE,
              x: glareX,
              y: glareY,
              opacity: glareOpacity,
              // plain alpha (no blend mode), so the browser never has to read the backdrop
              background: 'radial-gradient(circle, rgba(255,255,255,.5) 0%, rgba(255,244,214,.2) 34%, transparent 68%)',
            }}
          />
        </span>
      )}
    </motion.div>
  );
}
