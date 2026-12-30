import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRightLeft, BadgeCheck, Eye, Pencil, Printer, Search, Trash, X } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { canDeleteRecords, canEditRecords } from '../../../auth/roles';
import { authService } from '../../../auth/authService';
import { describeSaveError, useCollection } from '../../../data/db';
import { convertToProforma, rejectCredit } from '../../../data/conversions';
import { proformasRepo, receiptsRepo } from '../../../data/repos';
import type { Invoice } from '../../../data/types';
import { DetailList, EmptyState, Panel, StatusPill } from '../../../components/ui/layout';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { Sheet } from '../../../components/ui/Sheet';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { usePrint } from '../../../components/ui/Print';
import { useToast } from '../../../components/ui/Toast';
import { RowMenu, type MenuItem } from '../../../components/ui/RowMenu';
import { formatDate, formatINR, formatNumber } from '../../../lib/format';
import { lineAmount } from '../../../lib/invoice';
import { ease, fadeUp } from '../../../lib/motion';
import { cn } from '../../../lib/cn';
import { ConvertSheet, type SaleMode } from './ConvertSheet';
import { SaleDocument } from './SaleDocument';
import { SaleForm } from './SaleForm';
import { capitalise, type SaleKind } from './saleKinds';

interface Props {
  kind: SaleKind;
  /** Show who made each one in the list. */
  showCreator?: boolean;
  /** The one opened on the right, by number. */
  viewingId: string | null;
  onView: (id: string | null) => void;
}

/** Every saved document of one kind: open, print, change and delete. */
export function SaleList({ kind, showCreator, viewingId, onView }: Props) {
  const user = useUser();
  const toast = useToast();
  const { print, portal } = usePrint();
  const records = useCollection(kind.repo);
  const staff = useMemo(() => authService.listStaff(), []);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Invoice | null>(null);
  const [deleting, setDeleting] = useState<Invoice | null>(null);
  const [removing, setRemoving] = useState(false);
  /** A quotation about to become a proforma. */
  const [moving, setMoving] = useState<Invoice | null>(null);
  const [converting, setConverting] = useState(false);
  /** A proforma about to be sold. */
  const [selling, setSelling] = useState<{ record: Invoice; mode: SaleMode } | null>(null);
  const proformas = useCollection(proformasRepo);
  const receipts = useCollection(receiptsRepo);
  const viewing = records.find((r) => r.id === viewingId) ?? null;
  const Noun = capitalise(kind.noun);

  // Credit approval is the Super Admin's alone.
  const isOwner = user.role === 'super_admin';
  const mayEdit = canEditRecords(user.role);
  const mayDelete = canDeleteRecords(user.role);

  const nameOf = (employeeId: string) => staff.find((s) => s.employeeId === employeeId)?.name ?? employeeId;
  const q = query.trim().toLowerCase();
  const rows = [...records]
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .filter((r) => !q || [r.id, r.billTo.companyName, r.billTo.name, r.customerId, nameOf(r.createdBy)].some((v) => v.toLowerCase().includes(q)));
  const totalValue = records.reduce((s, r) => s + r.total, 0);

  // the name is what "Save as PDF" suggests for the file
  const printOne = (r: Invoice) =>
    print(<SaleDocument invoice={r} kind={kind} />, `${kind.heading} ${r.id.replaceAll('/', '-')}`);

  const remove = async () => {
    if (!deleting) return;
    setRemoving(true);
    try {
      await kind.repo.remove(deleting.id);
      toast({ title: `${Noun} ${deleting.id} deleted`, tone: 'info' });
    } catch (err) {
      toast({ tone: 'error', title: 'Could not delete', description: describeSaveError(err) });
    } finally {
      setRemoving(false);
      setDeleting(null);
    }
  };

  const move = async () => {
    if (!moving) return;
    setConverting(true);
    try {
      const id = await convertToProforma(moving.id);
      toast({ title: `Now proforma invoice ${id}`, description: `Quotation ${moving.id} has moved to Proforma Invoice.` });
    } catch (err) {
      toast({ tone: 'error', title: 'Could not convert', description: describeSaveError(err) });
    } finally {
      setConverting(false);
      setMoving(null);
    }
  };

  const reject = async (r: Invoice) => {
    try {
      await rejectCredit(r.id);
      toast({ title: `Credit request for ${r.id} rejected`, tone: 'info' });
    } catch (err) {
      toast({ tone: 'error', title: 'Could not reject', description: describeSaveError(err) });
    }
  };

  const menuFor = (r: Invoice): MenuItem[] => {
    if (kind.converts === 'proforma') {
      return [{ label: 'Convert to proforma invoice', icon: <ArrowRightLeft className="size-4" />, onSelect: () => setMoving(r) }];
    }
    if (r.invoiceId) return [{ label: `Converted to ${r.invoiceId}`, icon: <BadgeCheck className="size-4" /> }];
    return [
      { label: 'Convert to sales invoice', icon: <ArrowRightLeft className="size-4" />, onSelect: () => setSelling({ record: r, mode: 'payment' }) },
      ...(isOwner && r.creditStatus === 'pending'
        ? [
            { label: 'Approve credit sale', icon: <BadgeCheck className="size-4" />, onSelect: () => setSelling({ record: r, mode: 'credit' as const }) },
            { label: 'Reject credit request', icon: <X className="size-4" />, onSelect: () => void reject(r) },
          ]
        : []),
    ];
  };

  /** Where a proforma stands. */
  const statusOf = (r: Invoice) => {
    if (kind.converts !== 'sale') return null;
    if (r.invoiceId) return { text: `Invoiced · ${r.invoiceId}`, tone: 'text-leaf' };
    if (r.creditStatus === 'pending') return { text: 'Credit awaiting approval', tone: 'text-[#A64B00]' };
    if (r.creditStatus === 'rejected') return { text: 'Credit rejected', tone: 'text-ember' };
    return null;
  };
  // a sold proforma follows its sales invoice, which is edited in Sales Management
  const canEdit = (r: Invoice) => mayEdit && !(kind.converts === 'sale' && r.invoiceId);

  /** How an invoice or proforma was paid for, for the details panel. */
  const extras = (r: Invoice) => {
    const items: { label: string; value: string }[] = [];
    if (r.sourceQuotation) items.push({ label: 'From quotation', value: r.sourceQuotation });
    if (kind.converts === 'sale') {
      if (r.invoiceId) {
        items.push({ label: 'Sales invoice', value: r.invoiceId });
        // a proforma referred to on the New Sale Invoice form has no sale type
        if (r.saleType) items.push({ label: 'Sold on', value: r.saleType === 'payment' ? `Payment · UTR ${r.utr}` : 'Credit' });
      } else if (statusOf(r)) items.push({ label: 'Credit request', value: r.creditStatus === 'pending' ? 'Waiting for the Super Admin' : 'Rejected' });
    }
    if (kind.ledger) {
      const from = proformas.find((p) => p.invoiceId === r.id);
      const paid = receipts.find((x) => x.invoiceId === r.id);
      if (from) items.push({ label: 'From proforma', value: from.id });
      if (paid) items.push({ label: 'Paid', value: `UTR ${paid.reference}` });
      else if (from?.saleType === 'credit') items.push({ label: 'Sold on', value: 'Credit' });
      const d = r.dispatch ?? {};
      for (const [label, value] of [
        ['e-Way bill', d.ewayBillNo],
        ['Terms of payment', d.paymentTerms],
        ['Dispatched through', d.dispatchedThrough],
        ['Destination', d.destination],
        ['Vehicle', d.vehicleNo],
        ['Ship to', d.consignee?.name],
      ] as const)
        if (value) items.push({ label, value });
    }
    return items;
  };

  // full class names, so Tailwind sees them
  const layout = showCreator
    ? { row: 'xl:grid-cols-[180px_95px_minmax(0,1fr)_120px_115px_232px]', head: 'xl:grid', one: 'xl:col-span-1', left: 'xl:text-left', only: 'xl:hidden' }
    : { row: 'lg:grid-cols-[160px_100px_minmax(0,1fr)_130px_200px]', head: 'lg:grid', one: 'lg:col-span-1', left: 'lg:text-left', only: 'lg:hidden' };

  return (
    <>
      <motion.div variants={fadeUp} className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-gold-deep" />
          <label htmlFor="sale-search" className="sr-only">
            Search {kind.noun}s
          </label>
          <input
            id="sale-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by number or customer"
            className="h-12 w-full rounded-full border border-[#E6D6B4] bg-white/80 pl-11 pr-4 text-[15px] font-medium text-ink outline-none transition placeholder:text-ink-soft/60 hover:border-gold/70 focus:border-gold focus:shadow-[0_0_0_4px_rgba(201,162,75,.26)]"
          />
        </div>
        <StatusPill tone="green">
          {records.length} {records.length === 1 ? kind.noun : `${kind.noun}s`} · {formatINR(totalValue)}
        </StatusPill>
      </motion.div>

      <Panel bodyClassName="p-2 sm:p-3">
        <div className={cn('hidden gap-4 px-4 pb-2 pt-2 text-[11.5px] font-extrabold uppercase tracking-[0.14em] text-ink-soft', layout.head, layout.row)}>
          <span>{kind.numberLabel}</span>
          <span>Date</span>
          <span>Customer</span>
          {showCreator && <span>Created by</span>}
          <span className="text-right">Total</span>
          <span className="text-right">Actions</span>
        </div>
        {rows.length === 0 ? (
          <EmptyState title={q ? `No matching ${kind.noun}s` : `No ${kind.noun}s yet`} />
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
                  onClick={() => onView(r.id)}
                  className={cn(
                    'grid cursor-pointer grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 rounded-2xl border border-transparent px-4 py-3.5 transition-colors hover:border-gold/25 hover:bg-white/60',
                    layout.row,
                  )}
                >
                  <span className="truncate font-display text-[15px] font-semibold tabular text-leaf">{r.id}</span>
                  <span className={cn('text-right text-[13px] font-semibold text-ink-soft', layout.left)}>{formatDate(r.date)}</span>
                  <div className="min-w-0">
                    <p className="truncate text-[14.5px] font-bold text-ink">{r.billTo.companyName}</p>
                    <p className="truncate text-[12.5px] font-semibold text-ink-soft">
                      {r.items.length} {r.items.length === 1 ? 'item' : 'items'}
                      {statusOf(r) && <span className={cn('ml-1.5 font-bold', statusOf(r)!.tone)}>· {statusOf(r)!.text}</span>}
                    </p>
                  </div>
                  {showCreator && (
                    <span className={cn('truncate text-right text-[13px] font-semibold text-ink-soft', layout.left)}>
                      <span className={layout.only}>By </span>
                      {nameOf(r.createdBy)}
                    </span>
                  )}
                  <span className="justify-self-end font-display text-[17px] font-semibold tabular text-ink">{formatINR(r.total)}</span>
                  {/* the buttons act on their own, without opening the row */}
                  <div className={cn('col-span-2 flex justify-end gap-2', layout.one)} onClick={(e) => e.stopPropagation()}>
                    <AamwalaButton size="icon" variant="ghost" aria-label={`View ${kind.noun} ${r.id}`} title="View" onClick={() => onView(r.id)}>
                      <Eye className="size-[18px]" />
                    </AamwalaButton>
                    <AamwalaButton size="icon" variant="ghost" aria-label={`Print ${kind.noun} ${r.id}`} title="Print" onClick={() => printOne(r)}>
                      <Printer className="size-[17px]" />
                    </AamwalaButton>
                    {canEdit(r) && (
                      <AamwalaButton size="icon" variant="ghost" aria-label={`Edit ${kind.noun} ${r.id}`} title="Edit" onClick={() => setEditing(r)}>
                        <Pencil className="size-[17px]" />
                      </AamwalaButton>
                    )}
                    {mayDelete && (
                      <AamwalaButton size="icon" variant="danger" aria-label={`Delete ${kind.noun} ${r.id}`} title="Delete" onClick={() => setDeleting(r)}>
                        <Trash className="size-[17px]" />
                      </AamwalaButton>
                    )}
                    {kind.converts && <RowMenu label={`More for ${kind.noun} ${r.id}`} items={menuFor(r)} />}
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </Panel>

      {/* opens from the right */}
      <Sheet
        open={!!viewing}
        onClose={() => onView(null)}
        size="lg"
        title={viewing ? `${Noun} ${viewing.id}` : ''}
        subtitle={viewing && <span className="font-semibold">{viewing.billTo.companyName}</span>}
        footer={
          viewing && (
            <>
              <AamwalaButton variant="ghost" onClick={() => onView(null)}>
                Close
              </AamwalaButton>
              {mayDelete && (
                <AamwalaButton
                  variant="danger"
                  icon={<Trash className="size-4" />}
                  onClick={() => {
                    setDeleting(viewing);
                    onView(null);
                  }}
                >
                  Delete
                </AamwalaButton>
              )}
              {canEdit(viewing) && (
                <AamwalaButton
                  variant="gold"
                  icon={<Pencil className="size-4" />}
                  onClick={() => {
                    setEditing(viewing);
                    onView(null);
                  }}
                >
                  Edit
                </AamwalaButton>
              )}
              <AamwalaButton variant="primary" icon={<Printer className="size-[18px]" />} onClick={() => printOne(viewing)}>
                Print / PDF
              </AamwalaButton>
            </>
          )
        }
      >
        {viewing && (
          <>
            <DetailList
              items={[
                { label: `${Noun} number`, value: viewing.id },
                { label: `${Noun} date`, value: formatDate(viewing.date) },
                { label: 'Customer', value: `${viewing.billTo.companyName} (${viewing.customerId})` },
                { label: 'Customer GSTIN', value: viewing.billTo.gstNumber },
                { label: 'Taxable value', value: formatINR(viewing.subtotal) },
                { label: 'GST', value: formatINR(viewing.taxAmount) },
                { label: 'Total', value: formatINR(viewing.total) },
                { label: 'Created by', value: `${nameOf(viewing.createdBy)} (${viewing.createdBy})` },
                ...extras(viewing),
                ...(viewing.notes ? [{ label: kind.ledger ? 'Notes' : 'Description', value: viewing.notes, wide: true }] : []),
              ]}
            />

            <div className="mt-6 overflow-x-auto rounded-2xl border border-gold/30 bg-white/60">
              <table className="w-full min-w-[520px] text-left text-[13.5px]">
                <thead>
                  <tr className="border-b border-gold/25 text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink-soft">
                    <th scope="col" className="px-4 py-2.5">Product</th>
                    <th scope="col" className="px-4 py-2.5 text-right">Qty</th>
                    <th scope="col" className="px-4 py-2.5 text-right">Rate</th>
                    <th scope="col" className="px-4 py-2.5 text-right">GST %</th>
                    <th scope="col" className="px-4 py-2.5 text-right">Total with GST</th>
                  </tr>
                </thead>
                <tbody>
                  {viewing.items.map((line) => (
                    <tr key={line.key} className="border-b border-gold/15 last:border-0">
                      <td className="px-4 py-3 font-bold text-ink">{line.productName}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right tabular text-ink">
                        {formatNumber(line.qty)} {line.unit}
                      </td>
                      <td className="px-4 py-3 text-right tabular text-ink">{formatINR(line.rate)}</td>
                      <td className="px-4 py-3 text-right tabular text-ink">{line.gstRate ?? viewing.gstRate ?? 0}%</td>
                      <td className="px-4 py-3 text-right font-bold tabular text-ink">{formatINR(lineAmount(line, viewing.gstRate ?? 0))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Sheet>

      {/* Edit (Super Admin). The ledger and stock are worked out from invoices, so they follow. */}
      <Sheet open={!!editing} onClose={() => setEditing(null)} size="lg" keepOpen title={editing ? `Edit ${kind.noun} ${editing.id}` : ''}>
        {editing && <SaleForm key={editing.id} kind={kind} initial={editing} plain onCancel={() => setEditing(null)} onSaved={() => setEditing(null)} />}
      </Sheet>

      <ConfirmDialog
        open={!!deleting}
        title={`Delete ${kind.noun} ${deleting?.id ?? ''}?`}
        body={
          <>
            {deleting && (
              <>
                <strong className="text-ink">{formatINR(deleting.total)}</strong> · {deleting.billTo.companyName}
                <br />
              </>
            )}
            It will be removed from the database{kind.ledger ? ', the customer’s ledger and the stock figures' : ''}. Its number is not used
            again. This can’t be undone.
            {kind.ledger && deleting && receipts.some((x) => x.invoiceId === deleting.id) && ' The payment recorded with it is removed too.'}
            {kind.converts === 'sale' && deleting?.invoiceId && ` Sales invoice ${deleting.invoiceId} stays.`}
          </>
        }
        busy={removing}
        onCancel={() => setDeleting(null)}
        onConfirm={remove}
      />

      <ConfirmDialog
        open={!!moving}
        title="Convert to proforma invoice?"
        body={
          <>
            <strong className="text-ink">{moving?.id}</strong> for {moving?.billTo.companyName} moves to Proforma Invoice with a new number, and
            is removed from quotations.
          </>
        }
        icon={<ArrowRightLeft className="size-5" />}
        confirmLabel="Convert"
        cancelLabel="Cancel"
        busy={converting}
        onCancel={() => setMoving(null)}
        onConfirm={move}
      />

      {kind.converts === 'sale' && (
        <ConvertSheet
          record={selling ? (records.find((r) => r.id === selling.record.id) ?? null) : null}
          start={selling?.mode}
          onClose={() => setSelling(null)}
        />
      )}

      {portal}
    </>
  );
}
