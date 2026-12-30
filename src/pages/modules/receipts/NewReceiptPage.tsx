import { motion } from 'motion/react';
import { Wallet } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { PageHeader, Panel } from '../../../components/ui/layout';
import { stagger } from '../../../lib/motion';
import { moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';
import { ReceiptForm } from './ReceiptForm';

/** Entry only; saved receipts are listed in Receipts Management. */
export default function NewReceiptPage({ mod }: ModuleProps) {
  const user = useUser();

  return (
    <motion.div variants={stagger(0.07)} initial="hidden" animate="show">
      <PageHeader crumbs={moduleCrumbs(user.role, mod)} title={mod.label} />
      <Panel title="Receipt" icon={Wallet}>
        <ReceiptForm />
      </Panel>
    </motion.div>
  );
}
