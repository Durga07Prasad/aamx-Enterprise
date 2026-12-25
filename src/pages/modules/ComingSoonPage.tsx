import { motion } from 'motion/react';
import { ArrowLeft, Check } from 'lucide-react';
import { useUser } from '../../auth/AuthContext';
import { ROLE_HOME } from '../../auth/roles';
import { PageHeader } from '../../components/ui/layout';
import { AamwalaButton } from '../../components/ui/AamwalaButton';
import { fadeUp, stagger } from '../../lib/motion';
import { moduleCrumbs } from './shared';
import type { ModuleProps } from './types';

/** Placeholder for modules whose details are still being specified. */
export default function ComingSoonPage({ mod }: ModuleProps) {
  const user = useUser();
  const Icon = mod.icon;

  return (
    <motion.div variants={stagger(0.08)} initial="hidden" animate="show">
      <PageHeader crumbs={moduleCrumbs(user.role, mod)} title={mod.label} description={mod.description} />

      <motion.section
        variants={fadeUp}
        className="glass relative grid overflow-hidden rounded-[30px] md:grid-cols-[1fr_320px]"
      >
        <div className="p-8 sm:p-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-saffron/50 bg-saffron/15 px-3 py-1 text-[12px] font-extrabold uppercase tracking-[0.16em] text-[#7A4B00]">
            <span className="size-1.5 rounded-full bg-saffron" /> Ripening
          </span>
          <h2 className="mt-4 font-display text-[30px] font-semibold leading-tight text-ink sm:text-[36px]">
            This module is still on the branch.
          </h2>
          <p className="mt-3 max-w-lg text-[15px] font-medium leading-relaxed text-ink-soft">
            {mod.label} will be built as soon as its fields and rules are confirmed. Here is what it is planned to do:
          </p>
          {mod.plan && (
            <ul className="mt-6 space-y-3">
              {mod.plan.map((p) => (
                <li key={p} className="flex items-start gap-3 text-[15px] font-semibold text-ink">
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-leaf text-cream">
                    <Check className="size-3.5" strokeWidth={3} />
                  </span>
                  {p}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-8">
            <AamwalaButton to={ROLE_HOME[user.role]} variant="gold" icon={<ArrowLeft className="size-[18px]" />}>
              Back to dashboard
            </AamwalaButton>
          </div>
        </div>

        {/* a young mango sapling, swaying */}
        <div
          aria-hidden="true"
          className="relative hidden items-end justify-center overflow-hidden md:flex"
          style={{ background: 'radial-gradient(80% 70% at 50% 30%, rgba(244,163,0,.22), transparent 70%), linear-gradient(180deg,#FFF3D6,#FBE3B0)' }}
        >
          <div className="absolute right-6 top-6 grid size-14 place-items-center rounded-2xl border border-gold/50 bg-ivory text-leaf shadow-[var(--shadow-soft)]">
            <Icon className="size-7" />
          </div>
          <svg viewBox="0 0 220 260" className="relative w-[78%]">
            <ellipse cx="110" cy="246" rx="70" ry="9" fill="#C9A24B" opacity=".25" />
            <path d="M80 246h60l-8-40H88z" fill="#B5652B" />
            <path d="M84 206h52v-8H84z" fill="#8E4B1E" />
            <g className="sway-soft" style={{ transformOrigin: '110px 200px' }}>
              <path d="M110 200C108 160 112 120 110 70" stroke="#5B3A22" strokeWidth="5" fill="none" strokeLinecap="round" />
              <path d="M110 150C96 140 80 138 62 142c14 12 32 15 48 8z" fill="#2F6B3A" />
              <path d="M110 128c14-12 32-16 52-12-13 14-32 18-52 12z" fill="#1F4D2B" />
              <path d="M110 104c-12-12-28-16-46-12 12 13 29 17 46 12z" fill="#2F6B3A" />
              <path d="M110 84c12-14 30-20 48-16-12 15-30 21-48 16z" fill="#24573A" />
              <path d="M110 72c-4-16 0-30 8-40 6 14 4 30-8 40z" fill="#2F6B3A" />
              <path d="M126 112c10-1 16 7 15 17-1 10-8 15-15 15-7 0-12-6-12-13 0-8 4-12 7-15 2-2 3-4 5-4z" fill="#9BC14A" />
            </g>
          </svg>
        </div>
      </motion.section>
    </motion.div>
  );
}
