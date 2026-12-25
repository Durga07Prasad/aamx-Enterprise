import { motion } from 'motion/react';
import { useSvgId } from '../../lib/hooks';
import { EASE } from '../../lib/motion';

/*
 * A thin gold wave that separates sections. It wipes in from the left the
 * first time it scrolls into view (a window slides one way while the art
 * slides the other, so only transforms animate), then a small mango settles
 * in the middle. Decorative only. Reduced motion: Motion skips the slide and
 * keeps the fade.
 */

const wipe = (duration: number) => ({
  window: { hidden: { x: '-100%', opacity: 0 }, show: { x: '0%', opacity: 1, transition: { duration, ease: EASE.inOut } } },
  art: { hidden: { x: '100%' }, show: { x: '0%', transition: { duration, ease: EASE.inOut } } },
});

const W = wipe(1.1);

export function GoldWaveDivider({ className }: { className?: string }) {
  const id = useSvgId('gwave');
  return (
    <motion.div
      aria-hidden="true"
      className={`pointer-events-none relative ${className ?? ''}`}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '0px 0px -8% 0px' }}
    >
      <motion.div variants={W.window} className="overflow-hidden">
        <motion.div variants={W.art}>
          <svg viewBox="0 0 1200 28" preserveAspectRatio="none" className="block h-7 w-full">
            <defs>
              <linearGradient id={id} x1="0" x2="1" y1="0" y2="0">
                <stop offset="0" stopColor="#C9A24B" stopOpacity="0" />
                <stop offset=".18" stopColor="#C9A24B" stopOpacity=".85" />
                <stop offset=".5" stopColor="#F4A300" />
                <stop offset=".82" stopColor="#C9A24B" stopOpacity=".85" />
                <stop offset="1" stopColor="#C9A24B" stopOpacity="0" />
              </linearGradient>
            </defs>
            {/* soft under-wave for depth, then the crisp gold line */}
            <path
              d="M0 15C100 5 200 5 300 15S500 25 600 15 800 5 900 15 1100 25 1200 15"
              fill="none"
              stroke={`url(#${id})`}
              strokeOpacity=".28"
              strokeWidth="6"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d="M0 14C100 4 200 4 300 14S500 24 600 14 800 4 900 14 1100 24 1200 14"
              fill="none"
              stroke={`url(#${id})`}
              strokeWidth="1.6"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </motion.div>
      </motion.div>

      {/* the small mango that settles in the middle once the wave has drawn */}
      <motion.span
        className="absolute left-1/2 top-1/2 -ml-[9px] -mt-[12px] block"
        variants={{
          hidden: { opacity: 0, scale: 0.4, y: -10 },
          show: { opacity: 1, scale: 1, y: 0, transition: { delay: 0.75, type: 'spring', stiffness: 320, damping: 15 } },
        }}
      >
        <svg viewBox="0 0 18 24" className="h-6 w-[18px] drop-shadow-[0_2px_3px_rgba(150,90,0,.35)]">
          <path d="M9 1.5c.3 1.6 0 2.7.3 4" stroke="#5B3A22" strokeWidth="1.3" fill="none" strokeLinecap="round" />
          <path d="M9.4 3.2c2-2 5.4-2.4 8-1-2 2.2-5.4 2.5-8 1Z" fill="#2F6B3A" />
          <path d="M9.4 6.2c4.6-.4 7.6 3.3 7.4 8.2-.2 5-3.8 8.3-7.8 8.3-3.7 0-6.5-2.7-6.7-6.5-.2-4.2 1.9-6.7 3.4-8.2 1.3-1.2 2.3-1.8 3.7-1.8Z" fill="#F4A300" />
          <ellipse cx="6.6" cy="11.4" rx="1.4" ry="3" transform="rotate(-24 6.6 11.4)" fill="#fff" opacity=".45" />
        </svg>
      </motion.span>
    </motion.div>
  );
}
