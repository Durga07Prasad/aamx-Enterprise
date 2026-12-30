import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Eye, Factory, FileSpreadsheet, Pencil, Plus, Search, Trash } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { canDeleteRecords, canEditRecords } from '../../../auth/roles';
import { describeSaveError, useCollection } from '../../../data/db';
import { agentsRepo } from '../../../data/repos';
import type { Agent } from '../../../data/types';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { DetailList, EmptyState, PageHeader, Panel } from '../../../components/ui/layout';
import { Sheet } from '../../../components/ui/Sheet';
import { useToast } from '../../../components/ui/Toast';
import { downloadExcel } from '../../../lib/excel';
import { formatDate, todayISODate } from '../../../lib/format';
import { modulePath } from '../../../lib/modules';
import { ease, fadeUp, stagger } from '../../../lib/motion';
import { agentTable } from '../../../lib/reports';
import { moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';
import { AgentForm } from './AgentForm';

export default function AgentDatabasePage({ mod }: ModuleProps) {
  const user = useUser();
  const toast = useToast();
  const agents = useCollection(agentsRepo);
  const [query, setQuery] = useState('');
  const [viewing, setViewing] = useState<Agent | null>(null);
  const [editing, setEditing] = useState<Agent | null>(null);
  const [deleting, setDeleting] = useState<Agent | null>(null);
  const [removing, setRemoving] = useState(false);
  const mayEdit = canEditRecords(user.role);
  const mayDelete = canDeleteRecords(user.role);

  const q = query.trim().toLowerCase();
  const rows = [...agents]
    .sort((a, b) => a.id.localeCompare(b.id))
    .filter((a) => !q || [a.id, a.factoryName, a.name, a.mobile].some((v) => v.toLowerCase().includes(q)));

  const remove = async () => {
    if (!deleting) return;
    setRemoving(true);
    try {
      await agentsRepo.remove(deleting.id);
      toast({ title: `Agent ${deleting.id} deleted`, tone: 'info' });
    } catch (err) {
      toast({ tone: 'error', title: 'Could not delete', description: describeSaveError(err) });
    } finally {
      setRemoving(false);
      setDeleting(null);
    }
  };

  return (
    <motion.div variants={stagger(0.07)} initial="hidden" animate="show">
      <PageHeader
        crumbs={moduleCrumbs(user.role, mod)}
        title={mod.label}
        aside={
          <div className="flex flex-wrap gap-3">
            <AamwalaButton
              variant="gold"
              icon={<FileSpreadsheet className="size-[18px]" />}
              disabled={!agents.length}
              onClick={() => downloadExcel(`AamX-Agents-${todayISODate()}`, 'Agents', agentTable(agents))}
            >
              Export to Excel
            </AamwalaButton>
            <AamwalaButton to={modulePath('new-agent')} variant="primary" icon={<Plus className="size-[18px]" />}>
              New agent
            </AamwalaButton>
          </div>
        }
      />

      <motion.div variants={fadeUp} className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-gold-deep" />
          <label htmlFor="agent-search" className="sr-only">
            Search agents
          </label>
          <input
            id="agent-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by ID, factory or name"
            className="h-12 w-full rounded-full border border-[#E6D6B4] bg-white/80 pl-11 pr-4 text-[15px] font-medium text-ink outline-none transition placeholder:text-ink-soft/60 hover:border-gold/70 focus:border-gold focus:shadow-[0_0_0_4px_rgba(201,162,75,.26)]"
          />
        </div>
        <p className="text-[13px] font-semibold text-ink-soft">
          {rows.length} of {agents.length} agents
        </p>
      </motion.div>

      <Panel bodyClassName="p-2 sm:p-3">
        <div className="hidden grid-cols-[130px_1fr_150px] gap-4 px-4 pb-2 pt-2 text-[11.5px] font-extrabold uppercase tracking-[0.14em] text-ink-soft md:grid">
          <span>Agent ID</span>
          <span>Factory</span>
          <span className="text-right">Actions</span>
        </div>
        {rows.length === 0 ? (
          <EmptyState title={q ? 'No matching agents' : 'No agents yet'} />
        ) : (
          <ul>
            <AnimatePresence initial={false}>
              {rows.map((a) => (
                <motion.li
                  key={a.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -24 }}
                  transition={{ duration: 0.4, ease }}
                  className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 rounded-2xl border border-transparent px-4 py-3.5 transition-colors hover:border-gold/25 hover:bg-white/60 md:grid-cols-[130px_1fr_150px]"
                >
                  <span className="font-display text-[16px] font-semibold tabular text-leaf">{a.id}</span>
                  <div className="order-3 col-span-2 min-w-0 md:order-none md:col-span-1">
                    <p className="truncate text-[15px] font-bold text-ink">{a.factoryName}</p>
                    <p className="truncate text-[12.5px] font-semibold text-ink-soft">
                      {a.name} · {a.mobile}
                    </p>
                  </div>
                  <div className="flex justify-end gap-2">
                    <AamwalaButton size="icon" variant="ghost" aria-label={`View ${a.factoryName}`} title="View" onClick={() => setViewing(a)}>
                      <Eye className="size-[18px]" />
                    </AamwalaButton>
                    {mayEdit && (
                      <AamwalaButton size="icon" variant="ghost" aria-label={`Edit ${a.factoryName}`} title="Edit" onClick={() => setEditing(a)}>
                        <Pencil className="size-[17px]" />
                      </AamwalaButton>
                    )}
                    {mayDelete && (
                      <AamwalaButton size="icon" variant="danger" aria-label={`Delete ${a.factoryName}`} title="Delete" onClick={() => setDeleting(a)}>
                        <Trash className="size-[17px]" />
                      </AamwalaButton>
                    )}
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </Panel>

      <Sheet
        open={!!viewing}
        onClose={() => setViewing(null)}
        title={viewing?.factoryName ?? ''}
        subtitle={viewing && <span className="font-semibold">{viewing.id}</span>}
        footer={
          viewing && (
            <>
              <AamwalaButton variant="ghost" onClick={() => setViewing(null)}>
                Close
              </AamwalaButton>
              {mayEdit && (
                <AamwalaButton
                  variant="primary"
                  icon={<Pencil className="size-4" />}
                  onClick={() => {
                    setEditing(viewing);
                    setViewing(null);
                  }}
                >
                  Edit
                </AamwalaButton>
              )}
            </>
          )
        }
      >
        {viewing && (
          <DetailList
            items={[
              { label: 'Agent ID', value: viewing.id },
              { label: 'Factory name', value: viewing.factoryName },
              { label: 'Contact name', value: viewing.name },
              { label: 'Mobile number', value: viewing.mobile },
              { label: 'Email address', value: viewing.email },
              { label: 'GST number', value: viewing.gstNumber },
              { label: 'Factory address', value: viewing.factoryAddress, wide: true },
              { label: 'Bank details', value: <span className="whitespace-pre-line">{viewing.bankDetails}</span>, wide: true },
              { label: 'Added on', value: formatDate(viewing.createdAt) },
              { label: 'Last updated', value: viewing.updatedAt ? formatDate(viewing.updatedAt) : 'Never' },
            ]}
          />
        )}
      </Sheet>

      <Sheet
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing ? `Edit ${editing.factoryName}` : ''}
        subtitle={
          editing && (
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Factory className="size-4" /> {editing.id}
            </span>
          )
        }
        size="lg"
      >
        {editing && <AgentForm key={editing.id} initial={editing} plain onCancel={() => setEditing(null)} onSaved={() => setEditing(null)} />}
      </Sheet>

      <ConfirmDialog
        open={!!deleting}
        title={`Delete ${deleting?.id ?? ''}?`}
        body={
          <>
            <strong className="text-ink">{deleting?.factoryName}</strong> will be removed from the agent database everywhere. This can’t be undone.
          </>
        }
        busy={removing}
        onCancel={() => setDeleting(null)}
        onConfirm={remove}
      />
    </motion.div>
  );
}
