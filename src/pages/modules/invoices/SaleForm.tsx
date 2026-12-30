import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, Package, Pencil, Percent, Plus, RotateCcw, Save, Trash, UserRound } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { describeSaveError, financialYear, useCollection } from '../../../data/db';
import { customersRepo, invoicesRepo, proformasRepo, receiptsRepo } from '../../../data/repos';
import type { Invoice, InvoiceItem } from '../../../data/types';
import { Field, FieldError, ReadonlyValue, SelectInput, TextArea, TextInput } from '../../../components/ui/form';
import { EmptyState } from '../../../components/ui/layout';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { useToast } from '../../../components/ui/Toast';
import { amountInWords, formatINR, formatNumber, todayISODate } from '../../../lib/format';
import { commonRate, invoiceTotals, lineAmount, supplyTypeFor, taxLines } from '../../../lib/invoice';
import { customerLedger } from '../../../lib/ledger';
import { modulePath } from '../../../lib/modules';
import { ease } from '../../../lib/motion';
import { focusFirstError, type Errors } from '../../../lib/validate';
import { cn } from '../../../lib/cn';
import { FormActionBar, FormSection } from '../shared';
import { ProductLineSheet } from '../purchases/ProductLineSheet';
import { DeliverySection, ShippingSection } from './DispatchSections';
import { DISPATCH_ORDER, dispatchDraft, dispatchErrors, toDispatch, type DispatchDraft, type DispatchErrors } from './dispatch';
import { capitalise, nextNumber, type SaleKind } from './saleKinds';

interface Draft {
  customerId: string;
  date: string;
  items: InvoiceItem[];
  notes: string;
  /** Sale invoices: the proforma invoice given as the reference. */
  proforma: string;
}
const blank = (): Draft => ({ customerId: '', date: todayISODate(), items: [], notes: '', proforma: '' });
const ORDER: Array<keyof Draft> = ['customerId', 'date', 'items', 'notes'];

const toDraft = (d: Invoice): Draft => ({
  customerId: d.customerId,
  date: d.date,
  // lines saved before GST was typed per line take the document's rate
  items: d.items.map((i) => ({ ...i, gstRate: i.gstRate ?? d.gstRate ?? 0 })),
  notes: d.notes ?? '',
  proforma: d.dispatch?.proforma ?? '',
});

interface Props {
  kind: SaleKind;
  /** Change this document; omit to make a new one. */
  initial?: Invoice;
  /** Inside a sheet the sections are rendered without panels. */
  plain?: boolean;
  onSaved?: (saved: Invoice) => void;
  onCancel?: () => void;
}

/** The form behind a sale invoice, estimate or proforma, new or being changed. */
export function SaleForm({ kind, initial, plain, onSaved, onCancel }: Props) {
  const user = useUser();
  const toast = useToast();
  const customers = useCollection(customersRepo);
  const invoices = useCollection(invoicesRepo); // the ledger is made from these
  const receipts = useCollection(receiptsRepo);
  const records = useCollection(kind.repo);
  const proformas = useCollection(proformasRepo);
  const PREFIX = initial ? `${kind.formId}-edit` : kind.formId;

  const [draft, setDraft] = useState<Draft>(() => (initial ? toDraft(initial) : blank()));
  const [errors, setErrors] = useState<Errors<Draft>>({});
  const [ship, setShip] = useState<DispatchDraft>(() => dispatchDraft(initial?.dispatch));
  const [shipErrors, setShipErrors] = useState<DispatchErrors>({});
  const [sheetOpen, setSheetOpen] = useState(false);
  /** The line being changed; null while adding one. */
  const [line, setLine] = useState<InvoiceItem | null>(null);
  const [saving, setSaving] = useState(false);

  // the proforma already tied to the invoice being changed
  const linked = kind.ledger && initial ? proformas.find((p) => p.invoiceId === initial.id) : undefined;
  // made with "Convert to sales invoice", so the reference stays as it is
  const lockedRef = linked?.saleType ? linked.id : '';
  const reference = lockedRef || draft.proforma || (initial ? (linked?.id ?? '') : '');
  // proformas that are not invoiced yet and have no credit request, plus this one
  const available = proformas
    .filter((p) => p.id === reference || (!p.invoiceId && !p.creditStatus))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

  // Active customers, plus the one already chosen.
  const options = useMemo(
    () =>
      customers
        .filter((c) => c.active || c.id === initial?.customerId || c.id === draft.customerId)
        .sort((a, b) => a.companyName.localeCompare(b.companyName)),
    [customers, initial, draft.customerId],
  );
  const customer = options.find((c) => c.id === draft.customerId);
  // estimates and proformas are numbered in the financial year of their date
  const nextId = nextNumber(kind, draft.date || todayISODate(), records.map((r) => r.id));
  // while changing an invoice, leave its old amount out of what is owed
  const ledger = customer && kind.ledger ? customerLedger(customer, invoices.filter((i) => i.id !== initial?.id), receipts) : null;
  const supplyType = supplyTypeFor(customer?.gstNumber ?? '');
  const t = invoiceTotals(draft.items, supplyType);
  const overLimit = customer && ledger && draft.items.length ? Math.round((ledger.outstanding + t.total - customer.creditLimit) * 100) / 100 : 0;

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const setShipField = <K extends keyof DispatchDraft>(key: K, value: DispatchDraft[K]) => {
    setShip((d) => ({ ...d, [key]: value }));
    if (shipErrors[key]) setShipErrors((e) => ({ ...e, [key]: undefined }));
  };

  /** Choosing a proforma brings its customer, products and description across. */
  const chooseProforma = (id: string) => {
    const p = proformas.find((x) => x.id === id);
    if (!p) {
      set('proforma', '');
      return;
    }
    setDraft((d) => ({
      ...d,
      proforma: p.id,
      customerId: p.customerId,
      items: p.items.map((i) => ({ ...i, gstRate: i.gstRate ?? p.gstRate ?? 0 })),
      notes: p.notes ?? d.notes,
    }));
    setErrors({});
  };

  const openLine = (item: InvoiceItem | null) => {
    setLine(item);
    setSheetOpen(true);
  };

  const reset = () => {
    setDraft(blank());
    setErrors({});
    setShip(dispatchDraft());
    setShipErrors({});
  };

  const validate = (): Errors<Draft> => {
    const e: Errors<Draft> = {};
    if (!customer) e.customerId = 'Choose the customer to bill.';
    if (!draft.date) e.date = `Choose the ${kind.noun} date.`;
    else if (draft.date > todayISODate()) e.date = `The ${kind.noun} date can’t be in the future.`;
    // the number names its financial year, so the date has to stay in it
    else if (initial && initial.id.startsWith('AMX/') && financialYear(draft.date) !== financialYear(initial.date))
      e.date = `This ${kind.noun} is numbered for ${financialYear(initial.date)}. Choose a date in that year.`;
    if (!draft.items.length) e.items = `Add at least one product to this ${kind.noun}.`;
    if (draft.notes.length > 300) e.notes = 'Keep notes under 300 characters.';
    return e;
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const found = validate();
    setErrors(found);
    const foundShip = kind.ledger ? dispatchErrors(ship) : {};
    setShipErrors(foundShip);
    if (Object.keys(found).length) {
      if (ORDER.find((k) => found[k]) === 'items') document.getElementById(`${PREFIX}-add-product`)?.focus();
      else focusFirstError(PREFIX, found, ORDER);
      return;
    }
    if (Object.keys(foundShip).length) {
      focusFirstError(PREFIX, foundShip, DISPATCH_ORDER);
      return;
    }
    // a converted invoice keeps its tie to the proforma without saying so again
    const dispatch = kind.ledger ? toDispatch(ship, lockedRef ? '' : reference) : {};
    // sent only when there is something to write or to clear
    const sendDispatch = Object.keys(dispatch).length > 0 || Object.keys(initial?.dispatch ?? {}).length > 0;
    const c = customer!;
    const data = {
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
      gstRate: commonRate(draft.items),
      supplyType,
      subtotal: t.subtotal,
      taxAmount: t.taxAmount,
      roundOff: t.roundOff,
      total: t.total,
      notes: draft.notes.trim() || undefined,
      ...(sendDispatch ? { dispatch } : {}),
    };
    setSaving(true);
    try {
      const saved = initial ? await kind.repo.update(initial.id, data) : await kind.repo.create({ ...data, createdBy: user.employeeId });
      toast({
        title: `${capitalise(kind.noun)} ${saved.id} ${initial ? 'updated' : 'saved'}`,
        description: `${saved.billTo.companyName} · ${formatINR(saved.total)}${kind.ledger && !initial ? ' · added to the customer ledger' : ''}`,
      });
      // the database marks the reference proforma as invoiced
      if (dispatch.proforma || initial?.dispatch?.proforma) void proformasRepo.load().catch(() => undefined);
      if (!initial) reset();
      onSaved?.(saved);
    } catch (err) {
      toast({ tone: 'error', title: 'Could not save', description: describeSaveError(err) });
    } finally {
      setSaving(false);
    }
  };

  const actions = (
    <>
      {onCancel ? (
        <AamwalaButton variant="ghost" onClick={onCancel}>
          Cancel
        </AamwalaButton>
      ) : (
        <AamwalaButton variant="ghost" icon={<RotateCcw className="size-4" />} onClick={reset}>
          Clear
        </AamwalaButton>
      )}
      <AamwalaButton type="submit" variant="primary" loading={saving} icon={<Save className="size-[18px]" />}>
        {initial ? 'Save changes' : `Save ${kind.noun}`}
      </AamwalaButton>
    </>
  );

  return (
    <>
      <form onSubmit={onSubmit} noValidate>
        <FormSection title="Customer" icon={UserRound} plain={plain}>
          {kind.ledger && (
            <Field
              id={`${PREFIX}-proforma`}
              label="Reference no. (proforma invoice)"
              optional
              className="md:col-span-2 sm:col-span-2"
              hint={lockedRef ? 'This invoice was made from that proforma.' : 'Choosing one fills in its customer and products.'}
            >
              {lockedRef ? (
                <ReadonlyValue id={`${PREFIX}-proforma`} value={lockedRef} />
              ) : (
                <SelectInput
                  id={`${PREFIX}-proforma`}
                  value={reference}
                  options={[
                    { value: '', label: 'No proforma invoice' },
                    ...available.map((p) => ({ value: p.id, label: `${p.id} · ${p.billTo.companyName} · ${formatINR(p.total)}` })),
                    // kept selectable if the proforma was deleted since
                    ...(reference && !available.some((p) => p.id === reference) ? [{ value: reference, label: reference }] : []),
                  ]}
                  onChange={(e) => chooseProforma(e.target.value)}
                />
              )}
            </Field>
          )}
          <Field id={`${PREFIX}-customerId`} label={kind.ledger ? 'Buyer (bill to)' : 'Bill to'} error={errors.customerId}>
            {options.length ? (
              <SelectInput
                id={`${PREFIX}-customerId`}
                value={draft.customerId}
                invalid={!!errors.customerId}
                placeholder="Choose a customer"
                options={options.map((c) => ({ value: c.id, label: `${c.companyName} (${c.id})` }))}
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
          <Field id={`${PREFIX}-date`} label={`${capitalise(kind.noun)} date`} error={errors.date}>
            <TextInput id={`${PREFIX}-date`} type="date" value={draft.date} max={todayISODate()} invalid={!!errors.date} onChange={(e) => set('date', e.target.value)} />
          </Field>
          <Field id={`${PREFIX}-number`} label={`${capitalise(kind.noun)} number`}>
            <ReadonlyValue id={`${PREFIX}-number`} value={initial?.id ?? nextId} emphasis />
          </Field>
          <Field id={`${PREFIX}-gstin`} label="Customer GSTIN">
            <ReadonlyValue
              id={`${PREFIX}-gstin`}
              value={customer ? customer.gstNumber || <span className="text-ink-soft/80">Unregistered (no GSTIN)</span> : <span className="text-ink-soft/70">Fills in from “Bill to”</span>}
            />
          </Field>
          <AnimatePresence initial={false}>
            {customer && (
              <motion.div key={customer.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="md:col-span-2 sm:col-span-2">
                <div className="grid gap-3 rounded-2xl border border-gold/30 bg-white/55 p-4 sm:grid-cols-3">
                  <div className="sm:col-span-3">
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-ink-soft">Billing address</p>
                    <p className="mt-0.5 whitespace-pre-line text-[14px] font-semibold text-ink">{customer.billingAddress}</p>
                  </div>
                  {ledger && (
                  <>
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
                  </>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </FormSection>

        {kind.ledger && <ShippingSection prefix={PREFIX} value={ship} errors={shipErrors} onChange={setShipField} plain={plain} />}

        <FormSection title="Products" icon={Package} plain={plain}>
          <div className="md:col-span-2 sm:col-span-2">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13.5px] font-semibold text-ink-soft">
                {draft.items.length ? `${draft.items.length} ${draft.items.length === 1 ? 'product' : 'products'} on this ${kind.noun}` : 'No products added yet'}
              </p>
              <AamwalaButton id={`${PREFIX}-add-product`} variant="gold" icon={<Plus className="size-[18px]" />} onClick={() => openLine(null)}>
                Add product
              </AamwalaButton>
            </div>

            {draft.items.length === 0 ? (
              <div className={cn('rounded-2xl border border-dashed', errors.items ? 'border-flame/60 bg-[#FFF6F0]' : 'border-gold/50 bg-cream/50')}>
                <EmptyState title="Add the first product" />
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
                      <th scope="col" className="px-4 py-3 text-right">GST %</th>
                      <th scope="col" className="px-4 py-3 text-right">Amount with GST</th>
                      <th scope="col" className="px-2 py-3"><span className="sr-only">Change or remove</span></th>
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
                          <td className="px-4 py-3 text-right font-semibold tabular">{i.gstRate ?? 0}%</td>
                          <td className="px-4 py-3 text-right font-bold tabular text-ink">{formatINR(lineAmount(i))}</td>
                          <td className="whitespace-nowrap px-2 py-2 text-right">
                            <AamwalaButton size="icon" variant="ghost" className="mr-2" aria-label={`Change ${i.productName}`} onClick={() => openLine(i)}>
                              <Pencil className="size-4" />
                            </AamwalaButton>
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
                      <td colSpan={5} className="px-4 py-3.5 text-right text-[12px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">
                        Total with GST
                      </td>
                      <td className="px-4 py-3.5 text-right font-display text-[20px] font-semibold tabular text-leaf">{formatINR(t.subtotal + t.taxAmount)}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
            <FieldError id={`${PREFIX}-items-error`} message={errors.items} />
          </div>
        </FormSection>

        {kind.ledger && <DeliverySection prefix={PREFIX} value={ship} errors={shipErrors} onChange={setShipField} plain={plain} />}

        <FormSection title="Tax & total" icon={Percent} plain={plain}>
          <div className="md:col-span-2 sm:col-span-2">
            <dl className="divide-y divide-gold/20 rounded-2xl border border-gold/30 bg-white/60 text-[14px]">
              <div className="flex justify-between px-5 py-3">
                <dt className="font-semibold text-ink-soft">Taxable value</dt>
                <dd className="font-bold tabular text-ink">{formatINR(t.subtotal)}</dd>
              </div>
              {taxLines(t.rows, supplyType).map(([name, value]) => (
                <div key={name} className="flex justify-between px-5 py-3">
                  <dt className="font-semibold text-ink-soft">{name}</dt>
                  <dd className="font-bold tabular text-ink">{formatINR(value)}</dd>
                </div>
              ))}
              {t.roundOff !== 0 && (
                <div className="flex justify-between px-5 py-3">
                  <dt className="font-semibold text-ink-soft">Round off</dt>
                  <dd className="font-bold tabular text-ink">{formatINR(t.roundOff)}</dd>
                </div>
              )}
              <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-b-2xl bg-[linear-gradient(135deg,#FFF3D6,#FFE2A3)] px-5 py-4">
                <dt className="text-[12px] font-extrabold uppercase tracking-[0.16em] text-gold-deep">{kind.amountLabel}</dt>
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

          <Field id={`${PREFIX}-notes`} label={kind.ledger ? 'Notes' : 'Description'} optional error={errors.notes} className="md:col-span-2 sm:col-span-2">
            <TextArea id={`${PREFIX}-notes`} value={draft.notes} invalid={!!errors.notes} maxLength={300} onChange={(e) => set('notes', e.target.value)} placeholder={kind.ledger ? 'e.g. Payment due within 15 days' : 'e.g. Delivery charges will be calculated separately based on the applicable weight.'} />
          </Field>
        </FormSection>

        {plain ? (
          <div className="flex flex-wrap justify-end gap-3 border-t border-gold/25 pt-5">{actions}</div>
        ) : (
          <FormActionBar
            note={
              <span>
                {kind.amountLabel} <strong className="font-display text-[18px] text-ink">{formatINR(t.total)}</strong>
              </span>
            }
          >
            {actions}
          </FormActionBar>
        )}
      </form>

      {/* outside the form, so its own submit never saves the document */}
      <ProductLineSheet
        open={sheetOpen}
        initial={line}
        onClose={() => setSheetOpen(false)}
        onAdd={(item) => {
          setDraft((d) => ({
            ...d,
            items: d.items.some((x) => x.key === item.key) ? d.items.map((x) => (x.key === item.key ? item : x)) : [...d.items, item],
          }));
          setErrors((e) => ({ ...e, items: undefined }));
        }}
      />
    </>
  );
}
