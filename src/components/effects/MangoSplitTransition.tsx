import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { MangoMark } from '../brand/MangoMark';
import { MANGO_BODY } from '../scene/Mango';
import { useSvgId } from '../../lib/hooks';
import { ease } from '../../lib/motion';
import { MangoBurst } from './MangoBurst';

/*
 * After a successful sign-in: a mango pops up, splits open, and a wave of
 * juice wipes across the screen. While the screen is covered we switch
 * routes (onCovered), then the juice wipes away to reveal the dashboard.
 * With reduced motion this becomes a plain cream fade.
 */

interface PlayOptions {
  /** First name shown on the welcome card. */
  name?: string;
  onCovered: () => void;
}

type Phase = 'pop' | 'split' | 'wipe' | 'covered' | 'reveal';

const PlayContext = createContext<(o: PlayOptions) => void>(() => {});

export function SplitTransitionProvider({ children }: { children: ReactNode }) {
  const [run, setRun] = useState<(PlayOptions & { id: number }) | null>(null);
  // the celebration burst outlives the overlay, so it has its own state
  const [burst, setBurst] = useState<number | null>(null);
  const play = useCallback((o: PlayOptions) => setRun({ ...o, id: Date.now() }), []);
  const done = useCallback(() => setRun(null), []);
  const celebrate = useCallback(() => setBurst(Date.now()), []);
  const burstDone = useCallback(() => setBurst(null), []);
  return (
    <PlayContext.Provider value={play}>
      {children}
      {run && <SplitOverlay key={run.id} name={run.name} onCovered={run.onCovered} onReveal={celebrate} onDone={done} />}
      {burst !== null && <MangoBurst key={burst} onDone={burstDone} />}
    </PlayContext.Provider>
  );
}

export const useSplitTransition = () => useContext(PlayContext);

const EDGE = 170;

function JuiceWave({ phase, tone, delay }: { phase: Phase; tone: 'light' | 'deep'; delay: number }) {
  const [w] = useState(() => window.innerWidth);
  const gid = useSvgId('juice');
  const total = w + EDGE * 2;
  const x = phase === 'pop' || phase === 'split' ? -total : phase === 'reveal' ? total : 0;
  const colors =
    tone === 'light' ? ['#FFF0C4', '#FFDB8A', '#FFC85A'] : ['#FFC94D', '#F4A300', '#FF8C1A'];
  const fill = `linear-gradient(180deg, ${colors[0]} 0%, ${colors[1]} 50%, ${colors[2]} 100%)`;

  return (
    <motion.div
      className="absolute inset-y-0 flex"
      style={{ left: -EDGE, width: total }}
      initial={{ x: -total }}
      animate={{ x }}
      transition={{ duration: phase === 'reveal' ? 0.85 : 0.7, delay, ease: [0.65, 0, 0.35, 1] }}
    >
      <svg width={EDGE} height="100%" viewBox="0 0 170 1000" preserveAspectRatio="none" className="h-full shrink-0">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={colors[0]} />
            <stop offset="0.5" stopColor={colors[1]} />
            <stop offset="1" stopColor={colors[2]} />
          </linearGradient>
        </defs>
        <path
          d="M170 0H96C44 80 138 160 74 250 22 330 126 420 62 500 10 580 116 670 74 750 32 830 126 910 94 1000H170Z"
          fill={`url(#${gid})`}
        />
      </svg>
      <div className="h-full flex-1" style={{ background: fill }} />
      <svg width={EDGE} height="100%" viewBox="0 0 170 1000" preserveAspectRatio="none" className="h-full shrink-0">
        <path
          d="M0 0H74C126 80 32 160 96 250 148 330 44 420 108 500 160 580 54 670 96 750 138 830 44 910 76 1000H0Z"
          fill={`url(#${gid})`}
        />
        {/* a few juice beads riding the leading edge */}
        <circle cx="128" cy="180" r="9" fill={colors[1]} />
        <circle cx="146" cy="430" r="6" fill={colors[1]} />
        <circle cx="132" cy="700" r="8" fill={colors[2]} />
      </svg>
    </motion.div>
  );
}

const SKIN = { light: '#FFE38F', mid: '#F4A300', dark: '#E0661A', blush: '#E8481C' };
const DROPS = Array.from({ length: 10 }, (_, i) => {
  const a = (-160 + i * 36) * (Math.PI / 180);
  return { i, x: Math.cos(a) * (90 + (i % 3) * 30), y: Math.sin(a) * (80 + (i % 2) * 40) + 30, s: 0.7 + (i % 3) * 0.25 };
});

function SplitMango({ split }: { split: boolean }) {
  const id = useSvgId('split');
  const half = (side: 'l' | 'r') => (
    <motion.svg
      viewBox="0 0 100 140"
      className="absolute inset-0 size-full overflow-visible"
      initial={false}
      animate={split ? { x: side === 'l' ? -44 : 44, rotate: side === 'l' ? -15 : 15, y: 10 } : { x: 0, rotate: 0, y: 0 }}
      transition={{ duration: 0.6, ease }}
      style={{ originX: 0.5, originY: 0.85 }}
    >
      <defs>
        <radialGradient id={`${id}-${side}-g`} cx="34%" cy="34%" r="78%">
          <stop offset="0" stopColor={SKIN.light} />
          <stop offset="0.55" stopColor={SKIN.mid} />
          <stop offset="1" stopColor={SKIN.dark} />
        </radialGradient>
        <radialGradient id={`${id}-${side}-b`} cx="82%" cy="26%" r="62%">
          <stop offset="0" stopColor={SKIN.blush} stopOpacity="0.6" />
          <stop offset="1" stopColor={SKIN.blush} stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${id}-${side}-c`}>
          <rect x={side === 'l' ? -20 : 50} y="-10" width="70" height="160" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}-${side}-c)`}>
        <path d={MANGO_BODY} fill={`url(#${id}-${side}-g)`} />
        <path d={MANGO_BODY} fill={`url(#${id}-${side}-b)`} />
        <ellipse cx="35" cy="58" rx="8" ry="19" transform="rotate(-22 35 58)" fill="#fff" opacity="0.35" />
        {/* the juicy cut face */}
        <motion.ellipse
          cx="50"
          cy="80"
          rx="9"
          ry="55"
          fill="#FFC53D"
          initial={false}
          animate={{ opacity: split ? 1 : 0 }}
          transition={{ duration: 0.25 }}
        />
      </g>
      {side === 'l' && (
        <>
          <path d="M50 0C50.5 8 49 14 50.5 24" stroke="#5B3A22" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M51 9C60-1 80-4 97 4 85 16 64 18 51 9Z" fill="#2F6B3A" />
        </>
      )}
    </motion.svg>
  );

  return (
    <div className="relative aspect-[100/140] w-full">
      {/* seed */}
      <motion.div
        className="absolute left-1/2 top-[30%] h-[50%] w-[22%] -translate-x-1/2 rounded-[50%] border-2 border-[#E9C46A] bg-[#FFF3D1]"
        initial={{ opacity: 0, scale: 0.6 }}
        animate={split ? { opacity: [0, 1, 1, 0], scale: [0.6, 1, 1, 0.9] } : { opacity: 0 }}
        transition={{ duration: 0.9, times: [0, 0.25, 0.7, 1] }}
      />
      {half('l')}
      {half('r')}
      {split &&
        DROPS.map((d) => (
          <motion.svg
            key={d.i}
            viewBox="0 0 10 14"
            className="absolute left-1/2 top-1/2 h-5 w-4"
            initial={{ x: 0, y: 0, opacity: 1, scale: 0.4 }}
            animate={{ x: d.x, y: d.y, opacity: 0, scale: d.s }}
            transition={{ duration: 0.75, ease: [0.2, 0.7, 0.3, 1] }}
          >
            <path d="M5 0C7.6 3.6 10 6.4 10 9a5 5 0 0 1-10 0C0 6.4 2.4 3.6 5 0z" fill={d.i % 2 ? '#FF9F1C' : '#FFC53D'} />
          </motion.svg>
        ))}
    </div>
  );
}

function SplitOverlay({ name, onCovered, onReveal, onDone }: PlayOptions & { onReveal: () => void; onDone: () => void }) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<Phase>('pop');
  const coveredRef = useRef(onCovered);
  const doneRef = useRef(onDone);
  const revealRef = useRef(onReveal);
  revealRef.current = onReveal;
  coveredRef.current = onCovered;
  doneRef.current = onDone;

  useEffect(() => {
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    if (reduce) {
      at(280, () => {
        setPhase('covered');
        coveredRef.current();
      });
      at(900, () => setPhase('reveal'));
      at(1400, () => doneRef.current());
    } else {
      at(430, () => setPhase('split'));
      at(650, () => setPhase('wipe'));
      at(1450, () => {
        setPhase('covered');
        coveredRef.current();
      });
      at(2150, () => setPhase('reveal'));
      // once per sign-in: the mango burst plays as the juice wipes away
      at(2300, () => revealRef.current());
      at(3050, () => doneRef.current());
    }
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [reduce]);

  if (reduce) {
    return (
      <motion.div
        aria-hidden="true"
        className="fixed inset-0 z-[100] grid place-items-center bg-cream"
        initial={{ opacity: 0 }}
        animate={{ opacity: phase === 'reveal' ? 0 : 1 }}
        transition={{ duration: 0.3 }}
      >
        <MangoMark className="size-16" />
      </motion.div>
    );
  }

  const covered = phase === 'covered' || phase === 'reveal';

  return (
    <div aria-hidden="true" className="fixed inset-0 z-[100] overflow-hidden">
      <motion.div
        className="absolute inset-0 bg-[#FFF8EC]"
        initial={{ opacity: 0 }}
        animate={{ opacity: phase === 'reveal' ? 0 : 0.6 }}
        transition={{ duration: phase === 'reveal' ? 0.1 : 0.35 }}
      />
      <motion.div
        className="absolute left-1/2 top-1/2 w-[min(40vw,230px)] -translate-x-1/2 -translate-y-1/2"
        initial={{ scale: 0.35, opacity: 0, rotate: -12 }}
        animate={covered ? { opacity: 0 } : { scale: 1, opacity: 1, rotate: 0 }}
        transition={covered ? { duration: 0.1 } : { type: 'spring', stiffness: 260, damping: 16 }}
      >
        <SplitMango split={phase !== 'pop'} />
      </motion.div>

      <JuiceWave phase={phase} tone="light" delay={0} />
      <JuiceWave phase={phase} tone="deep" delay={0.09} />

      <AnimatePresence>
        {phase === 'covered' && (
          <motion.div
            className="absolute inset-0 grid place-items-center px-6 text-center"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10, transition: { duration: 0.25 } }}
            transition={{ duration: 0.45, ease }}
          >
            <div>
              <MangoMark className="mx-auto mb-4 size-16 drop-shadow-lg" />
              <p className="font-display text-[34px] font-semibold leading-tight text-ink sm:text-[44px]">
                Welcome{name ? `, ${name}` : ''}
              </p>
              <p className="mt-2 text-[14px] font-bold uppercase tracking-[0.28em] text-ink/75">Opening your orchard</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
