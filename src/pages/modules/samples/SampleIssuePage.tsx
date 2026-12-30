import { useState } from 'react';
import { motion } from 'motion/react';
import { ClipboardList, PackageOpen, Pencil, Trash } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { canDeleteRecords, canEditRecords } from '../../../auth/roles';
import { describeSaveError, useCollection } from '../../../data/db';
import { samplesRepo } from '../../../data/repos';
import type { SampleIssue } from '../../../data/types';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { EmptyState, PageHeader, Panel } from '../../../components/ui/layout';
import { Sheet } from '../../../components/ui/Sheet';
import { useToast } from '../../../components/ui/Toast';
import { formatDate, formatNumber } from '../../../lib/format';
import { stagger } from '../../../lib/motion';
import { moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';
import { SampleForm } from './SampleForm';

export default function SampleIssuePage({ mod }: ModuleProps) {
  const user = useUser();
  const toast = useToast();
  const samples = useCollection(samplesRepo);
  const [editing, setEditing] = useState<SampleIssue | null>(null);
  const [deleting, setDeleting] = useState<SampleIssue | null>(null);
  const [removing, setRemoving] = useState(false);
  // Only the Super Admin changes or removes records; the database enforces it.
  const mayEdit = canEditRecords(user.role);
  const mayDelete = canDeleteRecords(user.role);
  const rows = [...samples].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  const remove = async () => {
    if (!deleting) return;
    setRemoving(true);
    try {
      await samplesRepo.remove(deleting.id);
      toast({ title: `Sample issue ${deleting.id} deleted`, tone: 'info' });
    } catch (err) {
      toast({ tone: 'error', title: 'Could not delete', description: describeSaveError(err) });
    } finally {
      setRemoving(false);
      setDeleting(null);
    }
  };

  return (
    <motion.div variants={stagger(0.07)} initial="hidden" animate="show">
      <PageHeader crumbs={moduleCrumbs(user.role, mod)} title={mod.label} />

      <Panel title="Sample issue" icon={PackageOpen} className="mb-6">
        <SampleForm />
      </Panel>

      <Panel title="Samples issued" icon={ClipboardList} bodyClassName="p-2 sm:p-3">
        {rows.length === 0 ? (
          <EmptyState title="No samples issued yet" />
        ) : (
          <ul>
            {rows.map((s) => (
              <li
                key={s.id}
                className="grid grid-cols-[1fr_auto] items-start gap-x-4 gap-y-2 rounded-2xl px-4 py-3 hover:bg-white/60 md:grid-cols-[110px_100px_minmax(0,1fr)_minmax(0,1.6fr)_96px]"
              >
                <span className="truncate font-display text-[15px] font-semibold tabular text-leaf">{s.id}</span>
                <span className="text-right text-[13px] font-semibold text-ink-soft md:text-left">{formatDate(s.date)}</span>
                <span className="col-span-2 min-w-0 md:col-span-1">
                  <span className="block truncate text-[14.5px] font-bold text-ink">{s.customerName}</span>
                  <span className="block truncate text-[12.5px] font-semibold text-ink-soft">Issued by {s.issuedBy}</span>
                </span>
                <span className="col-span-2 min-w-0 md:col-span-1">
                  {s.items.map((i) => (
                    <span key={i.key} className="block truncate text-[13px] font-semibold text-ink">
                      {i.productName} · {formatNumber(i.qty)} {i.unit}
                      <span className="tabular text-ink-soft"> · {i.stockId}</span>
                    </span>
                  ))}
                </span>
                <span className="col-span-2 flex justify-end gap-2 md:col-span-1">
                  {mayEdit && (
                    <>
                      <AamwalaButton size="icon" variant="ghost" aria-label={`Edit sample issue ${s.id}`} title="Edit" onClick={() => setEditing(s)}>
                        <Pencil className="size-4" />
                      </AamwalaButton>
                      {mayDelete && (
                        <AamwalaButton size="icon" variant="danger" aria-label={`Delete sample issue ${s.id}`} title="Delete" onClick={() => setDeleting(s)}>
                          <Trash className="size-4" />
                        </AamwalaButton>
                      )}
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Sheet open={!!editing} onClose={() => setEditing(null)} size="lg" keepOpen title={editing ? `Edit sample issue ${editing.id}` : ''}>
        {editing && <SampleForm key={editing.id} initial={editing} onCancel={() => setEditing(null)} onSaved={() => setEditing(null)} />}
      </Sheet>

      <ConfirmDialog
        open={!!deleting}
        title={`Delete sample issue ${deleting?.id ?? ''}?`}
        body="It will be removed for good, and its quantities go back into stock."
        busy={removing}
        onCancel={() => setDeleting(null)}
        onConfirm={remove}
      />
    </motion.div>
  );
}
