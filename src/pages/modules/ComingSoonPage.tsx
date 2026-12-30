import { motion } from 'motion/react';
import { useUser } from '../../auth/AuthContext';
import { EmptyState, PageHeader, Panel } from '../../components/ui/layout';
import { stagger } from '../../lib/motion';
import { moduleCrumbs } from './shared';
import type { ModuleProps } from './types';

/** Placeholder for modules that aren't built yet. */
export default function ComingSoonPage({ mod }: ModuleProps) {
  const user = useUser();

  return (
    <motion.div variants={stagger(0.08)} initial="hidden" animate="show">
      <PageHeader crumbs={moduleCrumbs(user.role, mod)} title={mod.label} />
      <Panel>
        <EmptyState title="Coming soon" />
      </Panel>
    </motion.div>
  );
}
