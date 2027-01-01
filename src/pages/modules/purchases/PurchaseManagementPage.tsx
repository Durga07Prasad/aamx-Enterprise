import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Eye, Pencil, Plus, Search, Trash } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { canDeleteRecords, canEditRecords } from '../../../auth/roles';
import { authService } from '../../../auth/authService';
import { describeSaveError, useCollection } from '../../../data/db';
import { billPhotoUrl, removeBillPhoto } from '../../../data/bills';
import { purchasesRepo } from '../../../data/repos';
import type { Purchase } from '../../../data/types';
import { DetailList, EmptyState, PageHeader, Panel, StatusPill } from '../../../components/ui/layout';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { Segmented } from '../../../components/ui/form';
import { Sheet } from '../../../components/ui/Sheet';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { useToast } from '../../../components/ui/Toast';
import { formatDate, formatINR, formatNumber } from '../../../lib/format';
import { lineAmount } from '../../../lib/invoice';
import { modulePath } from '../../../lib/modules';
import { ease, fadeUp, stagger } from '../../../lib/motion';
import { moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';
import { PurchaseForm } from './PurchaseForm';
import { StockPanel } from './StockPanel';

const STATUS_TONE = { Paid: 'green', Partial: 'amber', Credit: 'red' } as const;

/** The supplier's bill, fetched through a short-lived link from private storage. */
function BillPhoto({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setUrl(null);
    setFailed(false);
    billPhotoUrl(path).then(
      (u) => alive && setUrl(u),
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
    };
  }, [path]);

  if (failed) return <p className="text-[13.5px] font-semibold text-ember">The bill photo couldn’t be loaded.</p>;
  if (!url) return <p className="text-[13.5px] font-semibold text-ink-soft">Loading bill photo…</p>;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="focus-ring block overflow-hidden rounded-2xl border border-gold/40">
      <img src={url} alt="Supplier bill" className="w-full" />
    </a>
  );
}

export default function PurchaseManagementPage({ mod }: ModuleProps) {
  const user = useUser();
  const toast = useToast();
  const purchases = useCollection(purchasesRepo);
  const staff = useMemo(() => authService.listStaff(), []);
  const [view, setView] = useState<'purchases' | 'stock'>('purchases');
  const [query, setQuery] = useState('');
  const [viewing, setViewing] = useState<Purchase | null>(null);
  const [editing, setEditing] = useState<Purchase | null>(null);
  const [deleting, setDeleting] = useState<Purchase | null>(null);
  const [removing, setRemoving] = useState(false);

  // Only the Super Admin changes or removes records; the database enforces it.
  const mayEdit = canEditRecords(user.role);
  const mayDelete = canDeleteRecords(user.role);

  const q = query.trim().toLowerCase();
  const rows = [...purchases]
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .filter((p) => !q || [p.id, p.factoryName, p.batchCode].some((v) => v.toLowerCase().includes(q)));
  const totalValue = purchases.reduce((s, p) => s + p.totalAmount, 0);
  const payable = purchases.reduce((s, p) => s + p.balancePayable, 0);

  const nameOf = (employeeId: string) => staff.find((s) => s.employeeId === employeeId)?.name ?? employeeId;

  return (
    <motion.div variants={stagger(0.07)} initial="hidden" animate="show">
      <PageHeader
        crumbs={moduleCrumbs(user.role, mod)}
        title="Purchase Management"
        aside={
          <AamwalaButton to={modulePath('new-purchase')} variant="primary" icon={<Plus className="size-[18px]" />}>
            New purchase
          </AamwalaButton>
        }
      />

      <motion.div variants={fadeUp} className="mb-4">
        <Segmented
          id="purchase-view"
          label="Show"
          value={view}
          onChange={(v) => {
            setView(v);
            setQuery('');
          }}
          options={[
            { value: 'purchases', label: 'Purchases' },
            { value: 'stock', label: 'Inventory & stock' },
          ]}
        />
      </motion.div>

      <motion.div variants={fadeUp} className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-gold-deep" />
          <label htmlFor="purchase-search" className="sr-only">
            {view === 'stock' ? 'Search items' : 'Search purchases'}
          </label>
          <input
            id="purchase-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={view === 'stock' ? 'Search by item, ID or category' : 'Search by stock ID, factory or batch'}
            className="h-12 w-full rounded-full border border-[#E6D6B4] bg-white/80 pl-11 pr-4 text-[15px] font-medium text-ink outline-none transition placeholder:text-ink-soft/60 hover:border-gold/70 focus:border-gold focus:shadow-[0_0_0_4px_rgba(201,162,75,.26)]"
          />
        </div>
        {view === 'purchases' && (
        <div className="flex flex-wrap gap-2">
          <StatusPill tone="green">
            {purchases.length} {purchases.length === 1 ? 'purchase' : 'purchases'} · {formatINR(totalValue)}
          </StatusPill>
          <StatusPill tone={payable > 0 ? 'red' : 'grey'}>{formatINR(payable)} payable</StatusPill>
        </div>
        )}
      </motion.div>

      {view === 'stock' ? (
        <StockPanel query={query} />
      ) : (
      <Panel bodyClassName="p-2 sm:p-3">
        <div className="hidden grid-cols-[140px_100px_minmax(0,1fr)_130px_100px_150px] gap-4 px-4 pb-2 pt-2 text-[11.5px] font-extrabold uppercase tracking-[0.14em] text-ink-soft lg:grid">
          <span>Stock ID</span>
          <span>Date</span>
          <span>Factory</span>
          <span className="text-right">Total</span>
          <span>Payment</span>
          <span className="text-right">Actions</span>
        </div>
        {rows.length === 0 ? (
          <EmptyState title={q ? 'No matching purchases' : 'No purchases yet'} />
        ) : (
          <ul>
            <AnimatePresence initial={false}>
              {rows.map((p) => (
                <motion.li
                  key={p.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -24 }}
                  transition={{ duration: 0.4, ease }}
                  className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 rounded-2xl border border-transparent px-4 py-3.5 transition-colors hover:border-gold/25 hover:bg-white/60 lg:grid-cols-[170px_100px_minmax(0,1fr)_130px_100px_150px]"
                >
                  <span className="truncate font-display text-[16px] font-semibold tabular text-leaf">{p.id}</span>
                  <span className="text-right text-[13px] font-semibold text-ink-soft lg:text-left">{formatDate(p.date)}</span>
                  <div className="col-span-2 min-w-0 lg:col-span-1">
                    <p className="truncate text-[14.5px] font-bold text-ink">{p.factoryName}</p>
                    <p className="truncate text-[12.5px] font-semibold text-ink-soft">
                      Batch {p.batchCode} · {p.items.length} {p.items.length === 1 ? 'item' : 'items'}
                    </p>
                  </div>
                  <span className="font-display text-[17px] font-semibold tabular text-ink lg:text-right">{formatINR(p.totalAmount)}</span>
                  <span className="justify-self-end lg:justify-self-start">
                    <StatusPill tone={STATUS_TONE[p.paymentStatus]}>{p.paymentStatus}</StatusPill>
                  </span>
                  <div className="col-span-2 flex justify-end gap-2 lg:col-span-1">
                    <AamwalaButton size="icon" variant="ghost" aria-label={`View purchase ${p.id}`} title="View" onClick={() => setViewing(p)}>
                      <Eye className="size-[18px]" />
                    </AamwalaButton>
                    {mayEdit && (
                      <>
                        <AamwalaButton size="icon" variant="ghost" aria-label={`Edit purchase ${p.id}`} title="Edit" onClick={() => setEditing(p)}>
                          <Pencil className="size-[17px]" />
                        </AamwalaButton>
                        {mayDelete && (
                          <AamwalaButton size="icon" variant="danger" aria-label={`Delete purchase ${p.id}`} title="Delete" onClick={() => setDeleting(p)}>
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
      )}

      {/* View */}

      <Sheet
        open={!!viewing}
        onClose={() => setViewing(null)}
        size="lg"
        title={viewing ? `Purchase ${viewing.id}` : ''}
        subtitle={viewing && <span className="font-semibold">{viewing.factoryName}</span>}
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
            <DetailList
              items={[
                { label: 'Stock ID (purchase number)', value: viewing.id },
                { label: 'Purchase date', value: formatDate(viewing.date) },
                { label: 'Factory', value: viewing.factoryName },
                { label: 'GST / tax', value: viewing.gst },
                { label: 'Payment status', value: <StatusPill tone={STATUS_TONE[viewing.paymentStatus]}>{viewing.paymentStatus}</StatusPill> },
                { label: 'Total', value: formatINR(viewing.totalAmount) },
                { label: 'Amount paid', value: formatINR(viewing.amountPaid) },
                { label: 'Balance payable', value: formatINR(viewing.balancePayable) },
                { label: 'Recorded by', value: `${nameOf(viewing.createdBy)} (${viewing.createdBy})` },
              ]}
            />

            <div className="mt-6 overflow-x-auto rounded-2xl border border-gold/30 bg-white/60">
              <table className="w-full min-w-[480px] text-left text-[13.5px]">
                <thead>
                  <tr className="border-b border-gold/25 text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink-soft">
                    <th scope="col" className="px-4 py-2.5">Product</th>
                    <th scope="col" className="px-4 py-2.5">Batch</th>
                    <th scope="col" className="px-4 py-2.5 text-right">Qty</th>
                    <th scope="col" className="px-4 py-2.5 text-right">Rate</th>
                    <th scope="col" className="px-4 py-2.5 text-right">GST %</th>
                    <th scope="col" className="px-4 py-2.5 text-right">Total with GST</th>
                  </tr>
                </thead>
                <tbody>
                  {viewing.items.map((i) => (
                    <tr key={i.key} className="border-b border-gold/15 last:border-0">
                      <td className="px-4 py-3 font-bold text-ink">{i.productName}</td>
                      <td className="px-4 py-3 tabular text-ink">{i.batchCode || viewing.batchCode || '—'}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right tabular text-ink">
                        {formatNumber(i.qty)} {i.unit}
                      </td>
                      <td className="px-4 py-3 text-right tabular text-ink">{formatINR(i.rate)}</td>
                      <td className="px-4 py-3 text-right tabular text-ink">{i.gstRate ?? 0}%</td>
                      <td className="px-4 py-3 text-right font-bold tabular text-ink">{formatINR(lineAmount(i))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {viewing.invoiceImage && (
              <div className="mt-6">
                <BillPhoto path={viewing.invoiceImage} />
              </div>
            )}
          </>
        )}
      </Sheet>

      {/* Edit (Super Admin) */}
      <Sheet open={!!editing} onClose={() => setEditing(null)} size="lg" title={editing ? `Edit purchase ${editing.id}` : ''}>
        {editing && (
          <PurchaseForm key={editing.id} initial={editing} plain onCancel={() => setEditing(null)} onSaved={() => setEditing(null)} />
        )}
      </Sheet>

      <ConfirmDialog
        open={!!deleting}
        title={`Delete purchase ${deleting?.id ?? ''}?`}
        body={
          <>
            {deleting && (
              <>
                <strong className="text-ink">{formatINR(deleting.totalAmount)}</strong> · {deleting.factoryName}
                <br />
              </>
            )}
            It will be removed from the entire database. This can’t be undone.
          </>
        }
        busy={removing}
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          setRemoving(true);
          try {
            await purchasesRepo.remove(deleting.id);
            if (deleting.invoiceImage) void removeBillPhoto(deleting.invoiceImage);
            toast({ title: `Purchase ${deleting.id} deleted`, tone: 'info' });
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
