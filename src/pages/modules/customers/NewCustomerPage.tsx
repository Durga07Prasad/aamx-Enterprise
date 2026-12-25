import { AnimatePresence, motion } from 'motion/react';
import { useUser } from '../../../auth/AuthContext';
import { useCollection } from '../../../data/db';
import { customersRepo } from '../../../data/repos';
import { IdChip, PageHeader } from '../../../components/ui/layout';
import { stagger } from '../../../lib/motion';
import { moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';
import { CustomerForm } from './CustomerForm';

export default function NewCustomerPage({ mod }: ModuleProps) {
  const user = useUser();
  useCollection(customersRepo); // re-render when a customer is added, so the next ID updates
  const nextId = customersRepo.peekNextId();

  return (
    <motion.div variants={stagger(0.07)} initial="hidden" animate="show">
      <PageHeader
        crumbs={moduleCrumbs(user.role, mod)}
        title="New Customer"
        description="Add a buyer with their contact details, credit limit and guarantor. The customer ID is created for you."
        aside={
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={nextId}
              initial={{ opacity: 0, scale: 0.85, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: -6 }}
              transition={{ type: 'spring', stiffness: 320, damping: 22 }}
            >
              <IdChip label="Next customer ID" value={nextId} />
            </motion.div>
          </AnimatePresence>
        }
      />
      <CustomerForm />
    </motion.div>
  );
}
