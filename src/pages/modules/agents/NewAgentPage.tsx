import { AnimatePresence, motion } from 'motion/react';
import { useUser } from '../../../auth/AuthContext';
import { useCollection } from '../../../data/db';
import { agentsRepo } from '../../../data/repos';
import { IdChip, PageHeader } from '../../../components/ui/layout';
import { stagger } from '../../../lib/motion';
import { moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';
import { AgentForm } from './AgentForm';

export default function NewAgentPage({ mod }: ModuleProps) {
  const user = useUser();
  useCollection(agentsRepo);
  const nextId = agentsRepo.peekNextId();

  return (
    <motion.div variants={stagger(0.07)} initial="hidden" animate="show">
      <PageHeader
        crumbs={moduleCrumbs(user.role, mod)}
        title="New Agent"
        aside={
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div key={nextId} initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
              <IdChip label="Next agent ID" value={nextId} />
            </motion.div>
          </AnimatePresence>
        }
      />
      <AgentForm />
    </motion.div>
  );
}
