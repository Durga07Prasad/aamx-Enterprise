import { motion, useScroll, useSpring, useTransform } from 'motion/react';
import { SPRING } from '../../lib/motion';

/**
 * A gold hairline across the top of the window that fills as the page is
 * read. Scroll-linked, spring-smoothed, scaleX only. It fades away on pages
 * too short to scroll.
 */
export function ScrollProgress() {
  const { scrollYProgress, scrollY } = useScroll();
  const scaleX = useSpring(scrollYProgress, SPRING.progress);
  // hidden at the very top, so short pages show nothing
  const opacity = useTransform(scrollY, [0, 24], [0, 1]);

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-[2px] origin-left"
      style={{
        scaleX,
        opacity,
        background: 'linear-gradient(90deg, #8A6A1F 0%, #C9A24B 35%, #F4A300 70%, #FF8C1A 100%)',
        boxShadow: '0 0 12px rgba(244,163,0,.55)',
      }}
    />
  );
}
