import { useState } from 'react';
import { motion } from 'motion/react';
import { Plus } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { PageHeader } from '../../../components/ui/layout';
import { modulePath } from '../../../lib/modules';
import { stagger } from '../../../lib/motion';
import { moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';
import { SaleList } from './SaleList';
import { SALE_KINDS } from './saleKinds';

/** Every sale invoice: review, print, change and delete. */
export default function SalesManagementPage({ mod }: ModuleProps) {
  const user = useUser();
  const [viewingId, setViewingId] = useState<string | null>(null);

  return (
    <motion.div variants={stagger(0.07)} initial="hidden" animate="show">
      <PageHeader
        crumbs={moduleCrumbs(user.role, mod)}
        title={mod.label}
        aside={
          <AamwalaButton to={modulePath('new-invoice')} variant="primary" icon={<Plus className="size-[18px]" />}>
            New sale invoice
          </AamwalaButton>
        }
      />
      <SaleList kind={SALE_KINDS['new-invoice']!} viewingId={viewingId} onView={setViewingId} />
    </motion.div>
  );
}
