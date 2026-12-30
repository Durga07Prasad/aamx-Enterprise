import { motion } from 'motion/react';
import { useUser } from '../../../auth/AuthContext';
import { PageHeader } from '../../../components/ui/layout';
import { stagger } from '../../../lib/motion';
import { moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';
import { VoucherForm } from './VoucherForm';

export default function NewVoucherPage({ mod }: ModuleProps) {
  const user = useUser();

  return (
    <motion.div variants={stagger(0.07)} initial="hidden" animate="show">
      <PageHeader
        crumbs={moduleCrumbs(user.role, mod)}
        title="New Voucher Entry"
      />
      <VoucherForm />
    </motion.div>
  );
}
