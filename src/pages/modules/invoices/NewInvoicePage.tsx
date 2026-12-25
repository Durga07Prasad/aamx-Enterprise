import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, BookUser, FileText, Package, Percent, Plus, Printer, RotateCcw, Save, Trash, UserRound, X } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { authService } from '../../../auth/authService';
import { StorageFullError, useCollection } from '../../../data/db';
import { customersRepo, invoicesRepo } from '../../../data/repos';
import { GST_RATES, type GstRate, type Invoice, type InvoiceItem } from '../../../data/types';
import { Field, FieldError, ReadonlyValue, SelectInput, TextArea, TextInput } from '../../../components/ui/form';
import { EmptyState, IdChip, PageHeader, Panel } from '../../../components/ui/layout';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { Sheet } from '../../../components/ui/Sheet';
import { useToast } from '../../../components/ui/Toast';
import { usePrint } from '../../../components/ui/Print';
import { amountInWords, formatDate, formatINR, formatNumber, todayISODate } from '../../../lib/format';
import { invoiceTotals, supplyTypeFor } from '../../../lib/invoice';
import { customerLedger } from '../../../lib/ledger';
import { MODULES_BY_SLUG, canOpenModule, modulePath } from '../../../lib/modules';
import { ease, fadeUp, stagger } from '../../../lib/motion';
import { focusFirstError, type Errors } from '../../../lib/validate';
import { cn } from '../../../lib/cn';
import { FormActionBar, FormSection, moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';
import { ProductLineSheet } from '../purchases/ProductLineSheet';
import { InvoiceDocument } from './InvoiceDocument';

interface Draft {
  customerId: string;
  date: string;
  items: InvoiceItem[];
  gstRate: string; // '' until chosen
  notes: string;
}
const blank = (): Draft => ({ customerId: '', date: todayISODate(), items: [], gstRate: '', notes: '' });
const ORDER: Array<keyof Draft> = ['customerId', 'date', 'items', 'gstRate', 'notes'];
const PREFIX = 'invoice';

export default function NewInvoicePage({ mod }: ModuleProps) {
  const user = useUser();
  const toast = useToast();
  const { print, portal } = usePrint();
  const customers = useCollection(customersRepo);
  const invoices = useCollection(invoicesRepo);
  const nextId = invoicesRepo.peekNextId();
  const staff = useMemo(() => authService.listStaff(), []);
  const nameOf = (employeeId: string) => staff.find((s) => s.employeeId === employeeId)?.name ?? employeeId;

  const [draft, setDraft] = useState<Draft>(blank);
  const [errors, setErrors] = useState<Errors<Draft>>({});
  const [sheetOpen, setSheetOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<Invoice | null>(null);
  const ledgerModule = MODULES_BY_SLUG['customer-ledger'];
  const canSeeLedger = !!ledgerModule && canOpenModule(user.role, ledgerModule);

  const active = useMemo(() => customers.filter((c) => c.active).sort((a, b) => a.companyName.localeCompare(b.companyName)), [customers]);
  const customer = active.find((c) => c.id === draft.customerId);
  const ledger = customer ? customerLedger(customer, invoices) : null;
  const supplyType = supplyTypeFor(customer?.gstNumber ?? '');
  const rate = (draft.gstRate === '' ? 0 : Number(draft.gstRate)) as GstRate;
  const t = invoiceTotals(draft.items, rate, supplyType);
  const overLimit = customer && ledger && draft.items.length ? Math.round((ledger.outstanding + t.total - customer.creditLimit) * 100) / 100 : 0;

  const recent = useMemo(() => [...invoices].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8), [invoices]);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const reset = () => {
    setDraft(blank());
    setErrors({});
  };

  const validate = (): Errors<Draft> => {
    const e: Errors<Draft> = {};
    if (!customer) e.customerId = 'Choose the customer to bill.';
    if (!draft.date) e.date = 'Choose the invoice date.';
    else if (draft.date > todayISODate()) e.date = 'The invoice date can’t be in the future.';
    if (!draft.items.length) e.items = 'Add at least one product to this invoice.';
    if (draft.gstRate === '') e.gstRate = 'Choose the GST rate.';
    if (draft.notes.length > 300) e.notes = 'Keep notes under 300 characters.';
    return e;
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) {
      if (ORDER.find((k) => found[k]) === 'items') document.getElementById(`${PREFIX}-add-product`)?.focus();
      else focusFirstError(PREFIX, found, ORDER);
      return;
    }
    const c = customer!;
    setSaving(true);
    try {
      const inv = invoicesRepo.create({
        date: draft.date,
        customerId: c.id,
        billTo: {
          companyName: c.companyName,
          name: c.name,
          mobile: c.mobile,
          billingAddress: c.billingAddress,
          gstNumber: c.gstNumber,
        },
        items: draft.items,
        gstRate: rate,
        supplyType,
        subtotal: t.subtotal,
        taxAmount: t.taxAmount,
        roundOff: t.roundOff,
        total: t.total,
        notes: draft.notes.trim() || undefined,
        createdBy: user.employeeId,
      });
      toast({ title: `Invoice ${inv.id} saved`, description: `${inv.billTo.companyName} · ${formatINR(inv.total)} · added to the customer ledger` });
      reset();
      setSaved(inv);
    } catch (err) {
      toast({ tone: 'error', title: 'Could not save', description: err instanceof StorageFullError ? err.message : 'Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const printInvoice = (inv: Invoice) => print(<InvoiceDocument invoice={inv} preparedBy={nameOf(inv.createdBy)} />);

  return (
    <motion.div variants={stagger(0.07)} initial="hidden" animate="show">
      <PageHeader
        crumbs={moduleCrumbs(user.role, mod)}
        title="New Invoice"
        description="Bill a customer: choose the customer, add each product and the GST rate. The invoice is numbered for you, added to the customer ledger and ready to print."
        aside={
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div key={nextId} initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
              <IdChip label="Next invoice number" value={nextId} />
            </motion.div>
          </AnimatePresence>
        }
      />

      <form onSubmit={onSubmit} noValidate>
        <FormSection title="Customer" icon={UserRound} description="Who is being billed, and when">
          <Field id={`${PREFIX}-customerId`} label="Bill to" error={errors.customerId} hint={active.length ? 'Active customers from the customer database.' : undefined}>
            {active.length ? (
              <SelectInput
                id={`${PREFIX}-customerId`}
                value={draft.customerId}
                invalid={!!errors.customerId}
                placeholder="Choose a customer"
                options={active.map((c) => ({ value: c.id, label: `${c.companyName} (${c.id})` }))}
                onChange={(e) => set('customerId', e.target.value)}
              />
            ) : (
              <div className="rounded-xl border border-dashed border-gold/60 bg-cream/70 p-3 text-[13.5px] font-semibold text-ink-soft">
                No active customers yet.{' '}
                <Link to={modulePath('new-customer')} className="font-bold text-gold-deep underline underline-offset-4">
                  Add a customer first
                </Link>
                .
              </div>
            )}
          </Field>
          <Field id={`${PREFIX}-date`} label="Invoice date" error={errors.date}>
            <TextInput id={`${PREFIX}-date`} type="date" value={draft.date} max={todayISODate()} invalid={!!errors.date} onChange={(e) => set('date', e.target.value)} />
          </Field>
          <Field id={`${PREFIX}-number`} label="Invoice number" hint="Numbered in order automatically.">
            <ReadonlyValue id={`${PREFIX}-number`} value={nextId} emphasis />
          </Field>
          <Field id={`${PREFIX}-gstin`} label="Customer GSTIN">
            <ReadonlyValue
              id={`${PREFIX}-gstin`}
              value={customer ? customer.gstNumber || <span className="text-ink-soft/80">Unregistered (no GSTIN)</span> : <span className="text-ink-soft/70">Fills in from “Bill to”</span>}
            />
          </Field>
          <AnimatePresence initial={false}>
            {customer && ledger && (
              <motion.div key={customer.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="md:col-span-2 sm:col-span-2">
                <div className="grid gap-3 rounded-2xl border border-gold/30 bg-white/55 p-4 sm:grid-cols-3">
                  <div className="sm:col-span-3">
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-ink-soft">Billing address</p>
                    <p className="mt-0.5 whitespace-pre-line text-[14px] font-semibold text-ink">{customer.billingAddress}</p>
                  </div>
                  <div>
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-ink-soft">Credit limit</p>
                    <p className="font-bold tabular text-ink">{formatINR(customer.creditLimit)}</p>
                  </div>
                  <div>
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-ink-soft">Outstanding now</p>
                    <p className={cn('font-bold tabular', ledger.outstanding > 0 ? 'text-ember' : 'text-ink')}>{formatINR(ledger.outstanding)}</p>
                  </div>
                  <div>
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-ink-soft">Available credit</p>
                    <p className="font-bold tabular text-leaf">{formatINR(ledger.available)}</p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </FormSection>

        <FormSection title="Products" icon={Package} description="Add each product being billed">
          <div className="md:col-span-2 sm:col-span-2">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13.5px] font-semibold text-ink-soft">
                {draft.items.length ? `${draft.items.length} ${draft.items.length === 1 ? 'product' : 'products'} on this invoice` : 'No products added yet'}
              </p>
              <AamwalaButton id={`${PREFIX}-add-product`} variant="gold" icon={<Plus className="size-[18px]" />} onClick={() => setSheetOpen(true)}>
                Add product
              </AamwalaButton>
            </div>

            {draft.items.length === 0 ? (
              <div className={cn('rounded-2xl border border-dashed', errors.items ? 'border-flame/60 bg-[#FFF6F0]' : 'border-gold/50 bg-cream/50')}>
                <EmptyState title="Add the first product" body="Use “Add product” to add a product with its quantity, unit and rate." />
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-gold/30 bg-white/60">
                <table className="w-full min-w-[620px] text-left text-[14px]">
                  <thead>
                    <tr className="border-b border-gold/25 text-[11.5px] font-extrabold uppercase tracking-[0.12em] text-ink-soft">
                      <th scope="col" className="px-4 py-3">Product</th>
                      <th scope="col" className="px-4 py-3 text-right">Qty</th>
                      <th scope="col" className="px-4 py-3">Unit</th>
                      <th scope="col" className="px-4 py-3 text-right">Rate</th>
                      <th scope="col" className="px-4 py-3 text-right">Amount</th>
                      <th scope="col" className="px-2 py-3"><span className="sr-only">Remove</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    <AnimatePresence initial={false}>
                      {draft.items.map((i) => (
                        <motion.tr
                          key={i.key}
                          layout
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, x: -20 }}
                          transition={{ duration: 0.35, ease }}
                          className="border-b border-gold/15 last:border-0"
                        >
                          <td className="px-4 py-3 font-bold text-ink">{i.productName}</td>
                          <td className="px-4 py-3 text-right font-semibold tabular">{formatNumber(i.qty)}</td>
                          <td className="px-4 py-3 font-semibold text-ink-soft">{i.unit}</td>
                          <td className="px-4 py-3 text-right font-semibold tabular">{formatINR(i.rate)}</td>
                          <td className="px-4 py-3 text-right font-bold tabular text-ink">{formatINR(i.total)}</td>
                          <td className="px-2 py-2 text-right">
                            <AamwalaButton size="icon" variant="danger" aria-label={`Remove ${i.productName}`} onClick={() => set('items', draft.items.filter((x) => x.key !== i.key))}>
                              <Trash className="size-4" />
                            </AamwalaButton>
                          </td>
                        </motion.tr>
                      ))}
                    </AnimatePresence>
                  </tbody>
                  <tfoot>
                    <tr className="bg-cream/70">
                      <td colSpan={4} className="px-4 py-3.5 text-right text-[12px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">
                        Taxable value
                      </td>
                      <td className="px-4 py-3.5 text-right font-display text-[20px] font-semibold tabular text-leaf">{formatINR(t.subtotal)}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
            <FieldError id={`${PREFIX}-items-error`} message={errors.items} />
          </div>
        </FormSection>

        <FormSection title="Tax & total" icon={Percent} description="GST and the amount payable">
          <Field id={`${PREFIX}-gstRate`} label="GST rate" error={errors.gstRate}>
            <SelectInput
              id={`${PREFIX}-gstRate`}
              value={draft.gstRate}
              invalid={!!errors.gstRate}
              placeholder="Choose GST rate"
              options={GST_RATES.map((r) => ({ value: String(r), label: r === 0 ? '0% (exempt / nil-rated)' : `${r}%` }))}
              onChange={(e) => set('gstRate', e.target.value)}
            />
          </Field>
          <Field
            id={`${PREFIX}-supply`}
            label="Tax type"
            hint={customer ? 'Set from the customer’s GSTIN state code.' : 'Choose a customer first.'}
          >
            <ReadonlyValue
              id={`${PREFIX}-supply`}
              value={customer ? (supplyType === 'intra' ? 'Within state: CGST + SGST' : 'Inter-state: IGST') : <span className="text-ink-soft/70">—</span>}
            />
          </Field>

          <div className="md:col-span-2 sm:col-span-2">
            <dl className="divide-y divide-gold/20 rounded-2xl border border-gold/30 bg-white/60 text-[14px]">
              <div className="flex justify-between px-5 py-3">
                <dt className="font-semibold text-ink-soft">Taxable value</dt>
                <dd className="font-bold tabular text-ink">{formatINR(t.subtotal)}</dd>
              </div>
              {supplyType === 'intra' ? (
                <>
                  <div className="flex justify-between px-5 py-3">
                    <dt className="font-semibold text-ink-soft">CGST @ {rate / 2}%</dt>
                    <dd className="font-bold tabular text-ink">{formatINR(t.cgst)}</dd>
                  </div>
                  <div className="flex justify-between px-5 py-3">
                    <dt className="font-semibold text-ink-soft">SGST @ {rate / 2}%</dt>
                    <dd className="font-bold tabular text-ink">{formatINR(t.sgst)}</dd>
                  </div>
                </>
              ) : (
                <div className="flex justify-between px-5 py-3">
                  <dt className="font-semibold text-ink-soft">IGST @ {rate}%</dt>
                  <dd className="font-bold tabular text-ink">{formatINR(t.igst)}</dd>
                </div>
              )}
              {t.roundOff !== 0 && (
                <div className="flex justify-between px-5 py-3">
                  <dt className="font-semibold text-ink-soft">Round off</dt>
                  <dd className="font-bold tabular text-ink">{formatINR(t.roundOff)}</dd>
                </div>
              )}
              <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-b-2xl bg-[linear-gradient(135deg,#FFF3D6,#FFE2A3)] px-5 py-4">
                <dt className="text-[12px] font-extrabold uppercase tracking-[0.16em] text-gold-deep">Amount payable</dt>
                <dd className="font-display text-[28px] font-semibold leading-none tabular text-ink">{formatINR(t.total)}</dd>
                {t.total > 0 && <dd className="w-full text-[12.5px] font-semibold italic text-ink-soft">{amountInWords(t.total)}</dd>}
              </div>
            </dl>
          </div>

          <AnimatePresence initial={false}>
            {overLimit > 0 && (
              <motion.div key="over" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="md:col-span-2 sm:col-span-2">
                <p role="status" className="flex items-start gap-2.5 rounded-2xl border border-saffron/50 bg-saffron/10 px-4 py-3 text-[13.5px] font-semibold text-[#7A4B00]">
                  <AlertTriangle aria-hidden="true" className="mt-px size-4 shrink-0" />
                  This invoice takes {customer!.companyName} {formatINR(overLimit)} over their credit limit. You can still save it.
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          <Field id={`${PREFIX}-notes`} label="Notes" optional error={errors.notes} className="md:col-span-2 sm:col-span-2" hint="Printed on the invoice, e.g. payment terms or delivery details.">
            <TextArea id={`${PREFIX}-notes`} value={draft.notes} invalid={!!errors.notes} maxLength={300} onChange={(e) => set('notes', e.target.value)} placeholder="e.g. Payment due within 15 days" />
          </Field>
        </FormSection>

        <FormActionBar
          note={
            <span>
              Amount payable <strong className="font-display text-[18px] text-ink">{formatINR(t.total)}</strong>
            </span>
          }
        >
          <AamwalaButton variant="ghost" icon={<RotateCcw className="size-4" />} onClick={reset}>
            Clear
          </AamwalaButton>
          <AamwalaButton type="submit" variant="primary" loading={saving} icon={<Save className="size-[18px]" />}>
            Save invoice
          </AamwalaButton>
        </FormActionBar>
      </form>

      <Panel title="Recent invoices" icon={FileText} description="The latest invoices, newest first. Print any of them again." className="mt-8">
        {recent.length === 0 ? (
          <EmptyState title="No invoices yet" body="Invoices you save appear here and in the customer ledger." />
        ) : (
          <ul className="-mx-2">
            {recent.map((inv) => (
              <motion.li
                key={inv.id}
                variants={fadeUp}
                className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 rounded-2xl px-2 py-3 hover:bg-white/60 md:grid-cols-[130px_110px_minmax(0,1fr)_130px_auto]"
              >
                <span className="font-display text-[16px] font-semibold tabular text-leaf">{inv.id}</span>
                <span className="text-right text-[13px] font-semibold text-ink-soft md:text-left">{formatDate(inv.date)}</span>
                <span className="col-span-2 min-w-0 truncate text-[14.5px] font-bold text-ink md:col-span-1">{inv.billTo.companyName}</span>
                <span className="font-display text-[17px] font-semibold tabular text-ink md:text-right">{formatINR(inv.total)}</span>
                <div className="flex justify-end">
                  <AamwalaButton size="sm" variant="ghost" icon={<Printer className="size-4" />} onClick={() => printInvoice(inv)}>
                    Print
                  </AamwalaButton>
                </div>
              </motion.li>
            ))}
          </ul>
        )}
      </Panel>

      <ProductLineSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        totalLabel="Line amount"
        onAdd={(item) => {
          setDraft((d) => ({ ...d, items: [...d.items, item] }));
          setErrors((e) => ({ ...e, items: undefined }));
        }}
      />

      <Sheet
        open={!!saved}
        onClose={() => setSaved(null)}
        title={saved ? `Invoice ${saved.id} saved` : ''}
        subtitle={saved && `${saved.billTo.companyName} · ${formatDate(saved.date)}`}
        footer={
          saved && (
            <>
              <AamwalaButton variant="ghost" icon={<X className="size-4" />} onClick={() => setSaved(null)}>
                New invoice
              </AamwalaButton>
              <AamwalaButton variant="primary" icon={<Printer className="size-[18px]" />} onClick={() => printInvoice(saved)}>
                Print / PDF
              </AamwalaButton>
            </>
          )
        }
      >
        {saved && (
          <div className="space-y-5">
            <div className="rounded-[22px] border border-gold/50 bg-[linear-gradient(135deg,#FFF3D6,#FFE2A3)] p-5">
              <p className="text-[11.5px] font-extrabold uppercase tracking-[0.18em] text-gold-deep">Amount payable</p>
              <p className="mt-1 font-display text-[34px] font-semibold leading-none tabular text-ink">{formatINR(saved.total)}</p>
              <p className="mt-2 text-[13px] font-semibold italic text-ink-soft">{amountInWords(saved.total)}</p>
            </div>
            <p className="flex items-start gap-2.5 rounded-2xl border border-leaf/20 bg-leaf/[0.07] px-4 py-3 text-[13.5px] font-semibold text-leaf">
              <BookUser aria-hidden="true" className="mt-px size-4 shrink-0" />
              Added to {saved.billTo.companyName}’s customer ledger.
            </p>
            {canSeeLedger && (
              <AamwalaButton to={modulePath('customer-ledger')} variant="gold" icon={<BookUser className="size-[18px]" />}>
                Open customer ledger
              </AamwalaButton>
            )}
          </div>
        )}
      </Sheet>

      {portal}
    </motion.div>
  );
}
