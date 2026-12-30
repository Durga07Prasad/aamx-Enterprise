import { useState } from 'react';
import { motion } from 'motion/react';
import { UserCheck } from 'lucide-react';
import { authService } from '../../../auth/authService';
import { useCollection } from '../../../data/db';
import { proformasRepo } from '../../../data/repos';
import type { Invoice } from '../../../data/types';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { Panel } from '../../../components/ui/layout';
import { formatINR } from '../../../lib/format';
import { fadeUp } from '../../../lib/motion';
import { ConvertSheet } from './ConvertSheet';

/** For the Super Admin: credit sales that wait for a yes or no. */
export function CreditApprovals() {
  const waiting = useCollection(proformasRepo).filter((p) => p.creditStatus === 'pending' && !p.invoiceId);
  const [open, setOpen] = useState<Invoice | null>(null);
  const nameOf = (employeeId = '') => authService.listStaff().find((s) => s.employeeId === employeeId)?.name ?? employeeId;

  return (
    <>
      {waiting.length > 0 && (
        <motion.div variants={fadeUp} initial="hidden" animate="show" className="mb-6">
          <Panel bodyClassName="p-2 sm:p-3">
            <h2 className="px-4 pb-1 pt-2 font-display text-[18px] font-semibold text-ink">Credit sales waiting for approval · {waiting.length}</h2>
            <ul>
              {waiting.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-bold text-ink">
                      {p.billTo.companyName} · {formatINR(p.total)}
                    </p>
                    <p className="truncate text-[12.5px] font-semibold text-ink-soft">
                      <span className="tabular text-leaf">{p.id}</span> · asked by {nameOf(p.creditRequestedBy)}
                    </p>
                  </div>
                  <AamwalaButton size="sm" variant="primary" icon={<UserCheck className="size-4" />} onClick={() => setOpen(p)}>
                    Review
                  </AamwalaButton>
                </li>
              ))}
            </ul>
          </Panel>
        </motion.div>
      )}
      <ConvertSheet record={open} start="credit" onClose={() => setOpen(null)} />
    </>
  );
}
