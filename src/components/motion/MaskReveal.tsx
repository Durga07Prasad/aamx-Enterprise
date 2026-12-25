import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { fadeIn, maskReveal } from '../../lib/motion';

const CAP = 56; // height of the curved top edge, px
const BLEED = 24; // room for shadows below the content, px

/**
 * Reveals its content with a soft curved edge sweeping upward, like a leaf
 * unfolding. Transform-only (no clip-path animation). Plays once when it
 * scrolls into view; with reduced motion it simply fades in.
 */
export function MaskReveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const reduce = useReducedMotion();
  const viewport = { once: true, margin: '0px 0px -12% 0px' };

  if (reduce) {
    return (
      <motion.div className={className} variants={fadeIn} initial="hidden" whileInView="show" viewport={viewport}>
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div className={className} initial="hidden" whileInView="show" viewport={viewport}>
      {/* the clipping window: wider than the content, with an elliptical top */}
      <motion.div
        custom={delay}
        variants={maskReveal.outer}
        className="pointer-events-none overflow-hidden"
        style={{
          margin: `-${CAP}px -10% -${BLEED}px`,
          borderTopLeftRadius: `50% ${CAP}px`,
          borderTopRightRadius: `50% ${CAP}px`,
        }}
      >
        {/* moves the opposite way by the same amount, so the content stays still */}
        <motion.div custom={delay} variants={maskReveal.inner} style={{ padding: `${CAP}px 8.3333% ${BLEED}px` }}>
          <div className="pointer-events-auto">{children}</div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}
