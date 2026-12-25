import { motion } from 'motion/react';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { ROLE_HOME } from '../auth/roles';
import { AamwalaButton } from '../components/ui/AamwalaButton';
import { MangoArt } from '../components/scene/Mango';
import { fadeUp, stagger } from '../lib/motion';
import { SCENES } from '../lib/scenes';
import type { CSSProperties } from 'react';

const day = SCENES.day;
const vars = {
  '--mango-light': day.mango.light,
  '--mango-mid': day.mango.mid,
  '--mango-dark': day.mango.dark,
  '--mango-blush': day.mango.blush,
  '--mango-shine': day.mango.shine,
  '--leaf': day.leaf,
  '--leaf-dark': day.leafDark,
  '--leaf-vein': day.leafVein,
  '--branch': day.branch,
  '--branch-dark': day.branchDark,
  '--mango-shadow': '4px 12px 14px rgba(90,50,0,.25)',
} as CSSProperties;

export default function NotFoundPage() {
  const { user } = useAuth();
  const home = user ? ROLE_HOME[user.role] : '/login';
  return (
    <main className="paper grid min-h-dvh place-items-center px-4 py-10">
      <motion.div variants={stagger(0.1)} initial="hidden" animate="show" className="flex max-w-md flex-col items-center text-center" style={vars}>
        <motion.div variants={fadeUp} className="w-32">
          <motion.div
            animate={{ rotate: [0, -6, 4, -2, 0] }}
            transition={{ duration: 2.4, repeat: Infinity, repeatDelay: 1.5 }}
            style={{ transformOrigin: '50% 0%' }}
          >
            <MangoArt variant="blush" />
          </motion.div>
        </motion.div>
        <motion.p variants={fadeUp} className="mt-6 text-[12px] font-extrabold uppercase tracking-[0.3em] text-gold-deep">
          Error 404
        </motion.p>
        <motion.h1 variants={fadeUp} className="mt-2 font-display text-[38px] font-semibold leading-tight text-ink">
          This mango fell far from the tree.
        </motion.h1>
        <motion.p variants={fadeUp} className="mt-3 text-[15px] font-medium text-ink-soft">
          The page you were looking for doesn’t exist or has moved.
        </motion.p>
        <motion.div variants={fadeUp} className="mt-7">
          <AamwalaButton to={home} variant="primary" icon={<ArrowLeft className="size-[18px]" />}>
            {user ? 'Back to dashboard' : 'Go to sign in'}
          </AamwalaButton>
        </motion.div>
      </motion.div>
    </main>
  );
}
