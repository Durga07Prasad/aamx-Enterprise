import { useState } from 'react';
import { motion } from 'motion/react';
import { Plus } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { PageHeader } from '../../../components/ui/layout';
import { Sheet } from '../../../components/ui/Sheet';
import { stagger } from '../../../lib/motion';
import { moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';
import { SaleForm } from './SaleForm';
import { SaleList } from './SaleList';
import { SALE_KINDS } from './saleKinds';

/** Quotations or proforma invoices made so far; a new one is created from the button at the top. */
export default function DocumentListPage({ mod }: ModuleProps) {
  const user = useUser();
  const kind = SALE_KINDS[mod.slug]!;
  const what = mod.label.toLowerCase();
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  return (
    <motion.div variants={stagger(0.07)} initial="hidden" animate="show">
      <PageHeader
        crumbs={moduleCrumbs(user.role, mod)}
        title={mod.label}
        aside={
          <AamwalaButton variant="primary" icon={<Plus className="size-[18px]" />} onClick={() => setCreating(true)}>
            Create new {what}
          </AamwalaButton>
        }
      />

      <SaleList kind={kind} showCreator viewingId={viewingId} onView={setViewingId} />

      <Sheet open={creating} onClose={() => setCreating(false)} size="lg" keepOpen title={`New ${what}`}>
        {creating && (
          <SaleForm
            kind={kind}
            plain
            onCancel={() => setCreating(false)}
            onSaved={(saved) => {
              setCreating(false);
              setViewingId(saved.id); // shows what was made, ready to print
            }}
          />
        )}
      </Sheet>
    </motion.div>
  );
}
