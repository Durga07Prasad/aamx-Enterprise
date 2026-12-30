import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Eye, FileSpreadsheet, Pencil, Search, Trash, UserPlus, Users } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { canDeleteRecords, canEditRecords } from '../../../auth/roles';
import { describeSaveError, useCollection } from '../../../data/db';
import { customersRepo } from '../../../data/repos';
import type { Customer } from '../../../data/types';
import { DetailList, EmptyState, PageHeader, Panel, StatusPill } from '../../../components/ui/layout';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { Sheet } from '../../../components/ui/Sheet';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { useToast } from '../../../components/ui/Toast';
import { downloadExcel } from '../../../lib/excel';
import { formatDate, formatINR, todayISODate } from '../../../lib/format';
import { customerTable, guarantorText } from '../../../lib/reports';
import { modulePath } from '../../../lib/modules';
import { ease, fadeUp, stagger } from '../../../lib/motion';
import { moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';
import { CustomerForm } from './CustomerForm';

/** Active customers first, then inactive; each group in ID order. */
const byStatusThenId = (a: Customer, b: Customer) => Number(b.active) - Number(a.active) || a.id.localeCompare(b.id);

export default function CustomerDatabasePage({ mod }: ModuleProps) {
  const user = useUser();
  const toast = useToast();
  // Only the Super Admin changes or removes records; the database enforces it.
  const mayEdit = canEditRecords(user.role);
  const mayDelete = canDeleteRecords(user.role);
  const customers = useCollection(customersRepo);
  const [query, setQuery] = useState('');
  const [viewing, setViewing] = useState<Customer | null>(null);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [deleting, setDeleting] = useState<Customer | null>(null);
  const [removing, setRemoving] = useState(false);

  const sorted = useMemo(() => [...customers].sort(byStatusThenId), [customers]);
  const q = query.trim().toLowerCase();
  const rows = q
    ? sorted.filter((c) => [c.id, c.companyName, c.name, c.mobile].some((v) => v.toLowerCase().includes(q)))
    : sorted;
  const active = customers.filter((c) => c.active).length;

  return (
    <motion.div variants={stagger(0.07)} initial="hidden" animate="show">
      <PageHeader
        crumbs={moduleCrumbs(user.role, mod)}
        title="Customer Database"
        aside={
          <div className="flex flex-wrap gap-3">
            <AamwalaButton
              variant="gold"
              icon={<FileSpreadsheet className="size-[18px]" />}
              disabled={!customers.length}
              onClick={() => downloadExcel(`AamX-Customers-${todayISODate()}`, 'Customers', customerTable(customers))}
            >
              Export to Excel
            </AamwalaButton>
            <AamwalaButton to={modulePath('new-customer')} variant="primary" icon={<UserPlus className="size-[18px]" />}>
              New customer
            </AamwalaButton>
          </div>
        }
      />

      <motion.div variants={fadeUp} className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-gold-deep" />
          <label htmlFor="cust-search" className="sr-only">
            Search customers
          </label>
          <input
            id="cust-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by ID, company or name"
            className="h-12 w-full rounded-full border border-[#E6D6B4] bg-white/80 pl-11 pr-4 text-[15px] font-medium text-ink outline-none transition placeholder:text-ink-soft/60 hover:border-gold/70 focus:border-gold focus:shadow-[0_0_0_4px_rgba(201,162,75,.26)]"
          />
        </div>
        <div className="flex gap-2">
          <StatusPill tone="green">{active} active</StatusPill>
          <StatusPill tone="grey">{customers.length - active} inactive</StatusPill>
        </div>
      </motion.div>

      <Panel bodyClassName="p-2 sm:p-3">
        <div className="hidden grid-cols-[130px_1fr_130px_150px] gap-4 px-4 pb-2 pt-2 text-[11.5px] font-extrabold uppercase tracking-[0.14em] text-ink-soft md:grid">
          <span>Customer ID</span>
          <span>Company</span>
          <span>Status</span>
          <span className="text-right">Actions</span>
        </div>
        {rows.length === 0 ? (
          <EmptyState
            title={q ? 'No matching customers' : 'No customers yet'}
          />
        ) : (
          <ul>
            <AnimatePresence initial={false}>
              {rows.map((c) => (
                <motion.li
                  key={c.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -24 }}
                  transition={{ duration: 0.4, ease }}
                  className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 rounded-2xl border border-transparent px-4 py-3.5 transition-colors hover:border-gold/25 hover:bg-white/60 md:grid-cols-[130px_1fr_130px_150px]"
                >
                  <span className="order-1 font-display text-[16px] font-semibold tabular text-leaf md:order-none">{c.id}</span>
                  <div className="order-3 col-span-2 min-w-0 md:order-none md:col-span-1">
                    <p className={`truncate text-[15px] font-bold ${c.active ? 'text-ink' : 'text-ink-soft'}`}>{c.companyName}</p>
                    <p className="truncate text-[12.5px] font-semibold text-ink-soft">
                      {c.name} · {c.mobile}
                    </p>
                  </div>
                  <span className="order-2 justify-self-end md:order-none md:justify-self-start">
                    <StatusPill tone={c.active ? 'green' : 'grey'}>{c.active ? 'Active' : 'Inactive'}</StatusPill>
                  </span>
                  <div className="order-4 col-span-2 flex justify-end gap-2 md:order-none md:col-span-1">
                    <AamwalaButton size="icon" variant="ghost" aria-label={`View ${c.companyName}`} title="View" onClick={() => setViewing(c)}>
                      <Eye className="size-[18px]" />
                    </AamwalaButton>
                    {mayEdit && (
                      <>
                        <AamwalaButton size="icon" variant="ghost" aria-label={`Edit ${c.companyName}`} title="Edit" onClick={() => setEditing(c)}>
                          <Pencil className="size-[17px]" />
                        </AamwalaButton>
                        {mayDelete && (
                          <AamwalaButton size="icon" variant="danger" aria-label={`Delete ${c.companyName}`} title="Delete" onClick={() => setDeleting(c)}>
                            <Trash className="size-[17px]" />
                          </AamwalaButton>
                        )}
                      </>
                    )}
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </Panel>

      {/* View */}
      <Sheet
        open={!!viewing}
        onClose={() => setViewing(null)}
        title={viewing?.companyName ?? ''}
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
          <>
            <div className="mb-5">
              <StatusPill tone={viewing.active ? 'green' : 'grey'}>{viewing.active ? 'Active customer' : 'Inactive customer'}</StatusPill>
            </div>
            <DetailList
              items={[
                { label: 'Customer ID', value: viewing.id },
                { label: 'Company name', value: viewing.companyName },
                { label: 'Customer name', value: viewing.name },
                { label: 'Mobile number', value: viewing.mobile },
                { label: 'Email address', value: viewing.email },
                { label: 'GST number', value: viewing.gstNumber },
                { label: 'Billing address', value: viewing.billingAddress, wide: true },
                { label: 'Credit limit', value: formatINR(viewing.creditLimit) },
                { label: 'Guarantor', value: guarantorText(viewing, customers) },
                { label: 'Added on', value: formatDate(viewing.createdAt) },
                { label: 'Last updated', value: viewing.updatedAt ? formatDate(viewing.updatedAt) : 'Never' },
              ]}
            />
          </>
        )}
      </Sheet>

      {/* Edit */}
      <Sheet
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing ? `Edit ${editing.companyName}` : ''}
        subtitle={editing && <span className="inline-flex items-center gap-1.5 font-semibold"><Users className="size-4" /> {editing.id}</span>}
        size="lg"
      >
        {editing && (
          <CustomerForm
            key={editing.id}
            initial={editing}
            plain
            onCancel={() => setEditing(null)}
            onSaved={() => setEditing(null)}
          />
        )}
      </Sheet>

      <ConfirmDialog
        open={!!deleting}
        title={`Delete ${deleting?.id ?? ''}?`}
        body={
          <>
            <strong className="text-ink">{deleting?.companyName}</strong> will be removed from the customer database
            everywhere. This can’t be undone. To keep their history, mark them inactive instead.
          </>
        }
        busy={removing}
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          setRemoving(true);
          try {
            await customersRepo.remove(deleting.id);
            toast({ title: `Customer ${deleting.id} deleted`, tone: 'info' });
          } catch (err) {
            toast({ tone: 'error', title: 'Could not delete', description: describeSaveError(err) });
          } finally {
            setRemoving(false);
            setDeleting(null);
          }
        }}
      />
    </motion.div>
  );
}
