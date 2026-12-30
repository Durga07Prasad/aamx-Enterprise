import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CircleEllipsis, Eye, FileText, Layers, Pencil, Plus, Printer, Search, Trash, X } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { authService } from '../../../auth/authService';
import { canDeleteRecords, canEditRecords } from '../../../auth/roles';
import { describeSaveError, useCollection } from '../../../data/db';
import { receiptsRepo } from '../../../data/repos';
import { BILL_RECEIPT, type Receipt } from '../../../data/types';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { DetailList, EmptyState, PageHeader, Panel, StatusPill } from '../../../components/ui/layout';
import { MoneyStrip } from '../../../components/ui/MoneyStrip';
import { usePrint } from '../../../components/ui/Print';
import { Sheet } from '../../../components/ui/Sheet';
import { SummaryBox } from '../../../components/ui/SummaryBox';
import { useToast } from '../../../components/ui/Toast';
import { amountInWords, formatDate, formatINR } from '../../../lib/format';
import { modulePath } from '../../../lib/modules';
import { ease, fadeUp, stagger } from '../../../lib/motion';
import { moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';
import { ReceiptDocument } from './ReceiptDocument';
import { REFERENCE_LABEL, ReceiptForm } from './ReceiptForm';

/** A sale paid at the time of invoicing is a payment from a bill too. */
const fromBill = (r: Receipt) => r.type === BILL_RECEIPT || !!r.invoiceId;
const sum = (list: Receipt[]) => list.reduce((s, r) => s + r.amount, 0);

export default function ReceiptsManagementPage({ mod }: ModuleProps) {
  const user = useUser();
  const toast = useToast();
  const receipts = useCollection(receiptsRepo);
  const { print, portal } = usePrint();
  const staff = useMemo(() => authService.listStaff(), []);

  const [query, setQuery] = useState('');
  const [viewing, setViewing] = useState<Receipt | null>(null);
  const [editing, setEditing] = useState<Receipt | null>(null);
  const [deleting, setDeleting] = useState<Receipt | null>(null);
  const [removing, setRemoving] = useState(false);
  const mayEdit = canEditRecords(user.role);
  const mayDelete = canDeleteRecords(user.role);

  const bills = receipts.filter(fromBill);
  const others = receipts.filter((r) => !fromBill(r));
  const q = query.trim().toLowerCase();
  const rows = [...receipts]
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .filter((r) => !q || [r.id, r.receivedFrom, r.type].some((v) => v.toLowerCase().includes(q)));

  const nameOf = (employeeId: string) => staff.find((s) => s.employeeId === employeeId)?.name ?? employeeId;
  const printOne = (r: Receipt) => print(<ReceiptDocument receipt={r} preparedBy={nameOf(r.createdBy)} />, `Receipt ${r.id}`);

  const remove = async () => {
    if (!deleting) return;
    setRemoving(true);
    try {
      await receiptsRepo.remove(deleting.id);
      toast({ title: `Receipt ${deleting.id} deleted`, tone: 'info' });
    } catch (err) {
      toast({ tone: 'error', title: 'Could not delete', description: describeSaveError(err) });
    } finally {
      setRemoving(false);
      setDeleting(null);
    }
  };

  return (
    <motion.div variants={stagger(0.06)} initial="hidden" animate="show">
      <PageHeader
        crumbs={moduleCrumbs(user.role, mod)}
        title={mod.label}
        aside={
          <AamwalaButton to={modulePath('new-receipt')} variant="primary" icon={<Plus className="size-[18px]" />}>
            New receipt
          </AamwalaButton>
        }
      />

      <MoneyStrip />

      <motion.section variants={stagger(0.05)} aria-label="Totals by receipt type" className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SummaryBox label="All receipts" amount={sum(receipts)} count={receipts.length} noun="receipt" icon={Layers} accent="#F4A300" highlight />
        <SummaryBox label={BILL_RECEIPT} amount={sum(bills)} count={bills.length} noun="receipt" icon={FileText} accent="#1F4D2B" />
        <SummaryBox label="Others" amount={sum(others)} count={others.length} noun="receipt" icon={CircleEllipsis} accent="#C9A24B" />
      </motion.section>

      <motion.div variants={fadeUp} className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-gold-deep" />
          <label htmlFor="receipt-search" className="sr-only">
            Find a receipt
          </label>
          <input
            id="receipt-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find by number, payer or type"
            className="h-12 w-full rounded-full border border-[#E6D6B4] bg-white/80 pl-11 pr-4 text-[15px] font-medium text-ink outline-none transition placeholder:text-ink-soft/60 hover:border-gold/70 focus:border-gold focus:shadow-[0_0_0_4px_rgba(201,162,75,.26)]"
          />
        </div>
        <p className="text-[13px] font-semibold text-ink-soft">
          {rows.length} of {receipts.length} receipts
        </p>
      </motion.div>

      <Panel bodyClassName="p-2 sm:p-3">
        <div className="hidden grid-cols-[170px_110px_minmax(0,1fr)_140px_150px] gap-4 px-4 pb-2 pt-2 text-[11.5px] font-extrabold uppercase tracking-[0.14em] text-ink-soft lg:grid">
          <span>Receipt no.</span>
          <span>Date</span>
          <span>Received from</span>
          <span className="text-right">Credited</span>
          <span className="text-right">Actions</span>
        </div>
        {rows.length === 0 ? (
          <EmptyState title={q ? 'No matching receipts' : 'No receipts yet'} />
        ) : (
          <ul>
            <AnimatePresence initial={false}>
              {rows.map((r) => (
                <motion.li
                  key={r.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -24 }}
                  transition={{ duration: 0.4, ease }}
                  className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 rounded-2xl border border-transparent px-4 py-3.5 transition-colors hover:border-gold/25 hover:bg-white/60 lg:grid-cols-[170px_110px_minmax(0,1fr)_140px_150px]"
                >
                  <span className="truncate font-display text-[16px] font-semibold tabular text-leaf">{r.id}</span>
                  <span className="text-right text-[13px] font-semibold text-ink-soft lg:text-left">{formatDate(r.date)}</span>
                  <div className="col-span-2 min-w-0 lg:col-span-1">
                    <p className="truncate text-[14.5px] font-bold text-ink">{r.receivedFrom}</p>
                    <p className="truncate text-[12.5px] font-semibold text-ink-soft">
                      {r.type} · {r.mode} · {REFERENCE_LABEL[r.mode]}: {r.reference}
                    </p>
                  </div>
                  <span className="font-display text-[17px] font-semibold tabular text-leaf lg:text-right">+ {formatINR(r.amount)}</span>
                  <div className="flex justify-end gap-2">
                    <AamwalaButton size="icon" variant="ghost" aria-label={`View receipt ${r.id}`} title="View" onClick={() => setViewing(r)}>
                      <Eye className="size-[18px]" />
                    </AamwalaButton>
                    {mayEdit && (
                      <AamwalaButton size="icon" variant="ghost" aria-label={`Edit receipt ${r.id}`} title="Edit" onClick={() => setEditing(r)}>
                        <Pencil className="size-[17px]" />
                      </AamwalaButton>
                    )}
                    {mayDelete && (
                      <AamwalaButton size="icon" variant="danger" aria-label={`Delete receipt ${r.id}`} title="Delete" onClick={() => setDeleting(r)}>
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
        title={viewing ? `Receipt ${viewing.id}` : ''}
        subtitle={viewing && <span className="font-semibold">{viewing.receivedFrom}</span>}
        footer={
          viewing && (
            <>
              <AamwalaButton variant="ghost" icon={<X className="size-4" />} onClick={() => setViewing(null)}>
                Close
              </AamwalaButton>
              <AamwalaButton variant="primary" icon={<Printer className="size-[18px]" />} onClick={() => printOne(viewing)}>
                Print / PDF
              </AamwalaButton>
            </>
          )
        }
      >
        {viewing && (
          <>
            <div className="mb-5 rounded-[22px] border border-gold/50 bg-[linear-gradient(135deg,#FFF3D6,#FFE2A3)] p-5">
              <p className="text-[11.5px] font-extrabold uppercase tracking-[0.18em] text-gold-deep">Amount credited</p>
              <p className="mt-1 font-display text-[34px] font-semibold leading-none tabular text-ink">{formatINR(viewing.amount)}</p>
              <p className="mt-2 text-[13px] font-semibold italic text-ink-soft">{amountInWords(viewing.amount)}</p>
            </div>
            <DetailList
              items={[
                { label: 'Receipt number', value: viewing.id },
                { label: 'Transaction date', value: formatDate(viewing.date) },
                { label: 'Receipt type', value: viewing.type },
                { label: 'Payment mode', value: <StatusPill tone="green">{viewing.mode}</StatusPill> },
                { label: 'Received from', value: viewing.receivedFrom, wide: true },
                { label: REFERENCE_LABEL[viewing.mode], value: viewing.reference },
                { label: 'Customer ledger', value: viewing.customerId ?? 'Not a saved customer' },
                ...(viewing.invoiceId ? [{ label: 'Against invoice', value: viewing.invoiceId }] : []),
                { label: 'Recorded by', value: `${nameOf(viewing.createdBy)} (${viewing.createdBy})` },
                { label: 'Recorded on', value: formatDate(viewing.createdAt) },
                ...(viewing.updatedAt ? [{ label: 'Last edited', value: formatDate(viewing.updatedAt) }] : []),
              ]}
            />
          </>
        )}
      </Sheet>

      <Sheet open={!!editing} onClose={() => setEditing(null)} size="lg" title={editing ? `Edit receipt ${editing.id}` : ''}>
        {editing && <ReceiptForm key={editing.id} initial={editing} onCancel={() => setEditing(null)} onSaved={() => setEditing(null)} />}
      </Sheet>

      <ConfirmDialog
        open={!!deleting}
        title={`Delete receipt ${deleting?.id ?? ''}?`}
        body="It will be removed for good, including from the customer’s ledger."
        busy={removing}
        onCancel={() => setDeleting(null)}
        onConfirm={remove}
      />

      {portal}
    </motion.div>
  );
}
