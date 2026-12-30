import { useState } from 'react';
import { motion } from 'motion/react';
import { Package, PackagePlus, Pencil, Trash } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { canDeleteRecords, canEditRecords } from '../../../auth/roles';
import { describeSaveError, useCollection } from '../../../data/db';
import { productsRepo } from '../../../data/repos';
import type { Product } from '../../../data/types';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { EmptyState, PageHeader, Panel } from '../../../components/ui/layout';
import { Sheet } from '../../../components/ui/Sheet';
import { useToast } from '../../../components/ui/Toast';
import { stagger } from '../../../lib/motion';
import { moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';
import { ItemForm } from './ItemForm';

export default function NewProductPage({ mod }: ModuleProps) {
  const user = useUser();
  const toast = useToast();
  const products = useCollection(productsRepo);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);
  const [removing, setRemoving] = useState(false);
  const mayEdit = canEditRecords(user.role);
  const mayDelete = canDeleteRecords(user.role);
  const rows = [...products].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));

  const remove = async () => {
    if (!deleting) return;
    setRemoving(true);
    try {
      await productsRepo.remove(deleting.id);
      toast({ title: `${deleting.name} deleted`, tone: 'info' });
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

      {/* stacked above the list so the category drop-down is never covered */}
      <Panel title="Add item" icon={PackagePlus} className="z-20 mb-6">
        <ItemForm />
      </Panel>

      <Panel title="Items" icon={Package} bodyClassName="p-2 sm:p-3">
        {rows.length === 0 ? (
          <EmptyState title="No items yet" />
        ) : (
          <ul>
            {rows.map((p) => (
              <li
                key={p.id}
                className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 rounded-2xl px-4 py-3 hover:bg-white/60 md:grid-cols-[130px_minmax(0,1fr)_100px_minmax(0,1fr)_auto]"
              >
                <span className="font-display text-[15px] font-semibold tabular text-leaf">{p.id}</span>
                <span className="col-span-2 min-w-0 truncate text-[14.5px] font-bold text-ink md:col-span-1">{p.name}</span>
                <span className="text-[13px] font-semibold tabular text-ink-soft">{p.hsn ? `HSN ${p.hsn}` : '—'}</span>
                <span className="min-w-0 truncate text-[13px] font-semibold text-ink-soft">{p.categories?.join(', ') || '—'}</span>
                <span className="flex justify-end gap-2">
                  {mayEdit && (
                    <>
                      <AamwalaButton size="icon" variant="ghost" aria-label={`Edit ${p.name}`} onClick={() => setEditing(p)}>
                        <Pencil className="size-4" />
                      </AamwalaButton>
                      {mayDelete && (
                        <AamwalaButton size="icon" variant="danger" aria-label={`Delete ${p.name}`} onClick={() => setDeleting(p)}>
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

      <Sheet open={!!editing} onClose={() => setEditing(null)} size="lg" title={editing ? `Edit ${editing.name}` : ''}>
        {editing && <ItemForm key={editing.id} initial={editing} onCancel={() => setEditing(null)} onSaved={() => setEditing(null)} />}
      </Sheet>

      <ConfirmDialog
        open={!!deleting}
        title={`Delete ${deleting?.name ?? ''}?`}
        body="It will be removed from the item list. Purchases and invoices already saved keep its name."
        busy={removing}
        onCancel={() => setDeleting(null)}
        onConfirm={remove}
      />
    </motion.div>
  );
}
