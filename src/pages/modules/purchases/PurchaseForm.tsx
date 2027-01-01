import { useRef, useState, type DragEvent, type FormEvent } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { FileImage, ImagePlus, Package, Pencil, Plus, RotateCcw, Save, Trash, Truck, Wallet, X } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { describeSaveError, financialYear, peekStockId, useCollection } from '../../../data/db';
import { removeBillPhoto, uploadBillPhoto } from '../../../data/bills';
import { agentsRepo, purchasesRepo } from '../../../data/repos';
import { PAYMENT_STATUSES, type PaymentStatus, type Purchase, type PurchaseItem } from '../../../data/types';
import { Field, FieldError, ReadonlyValue, SelectInput, TextInput } from '../../../components/ui/form';
import { EmptyState } from '../../../components/ui/layout';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { MangoLoader } from '../../../components/ui/MangoLoader';
import { useToast } from '../../../components/ui/Toast';
import { formatINR, formatNumber, parseAmount, todayISODate } from '../../../lib/format';
import { compressImage } from '../../../lib/image';
import { gstSummary, itemsAmount, lineAmount } from '../../../lib/invoice';
import { modulePath } from '../../../lib/modules';
import { ease } from '../../../lib/motion';
import { focusFirstError, type Errors } from '../../../lib/validate';
import { cn } from '../../../lib/cn';
import { FormActionBar, FormSection } from '../shared';
import { ProductLineSheet } from './ProductLineSheet';

interface Draft {
  /** yyyy-mm-dd */
  date: string;
  agentId: string;
  items: PurchaseItem[];
  paymentStatus: PaymentStatus | '';
  amountPaid: string;
  /** A newly chosen bill photo, not uploaded yet. */
  newImage?: string;
  newImageName?: string;
  /** Path of the bill photo already saved with this purchase. */
  savedImage?: string;
}

const blank = (): Draft => ({ date: todayISODate(), agentId: '', items: [], paymentStatus: '', amountPaid: '' });
const ORDER: Array<keyof Draft> = ['date', 'agentId', 'items', 'paymentStatus', 'amountPaid'];

const toDraft = (p: Purchase): Draft => ({
  date: todayISODate(new Date(p.date)),
  agentId: p.agentId,
  // older purchases kept one batch code for the whole purchase
  items: p.items.map((i) => ({ ...i, batchCode: i.batchCode ?? p.batchCode })),
  paymentStatus: p.paymentStatus,
  amountPaid: p.paymentStatus === 'Partial' ? String(p.amountPaid) : '',
  savedImage: p.invoiceImage,
});

interface PurchaseFormProps {
  /** Edit this purchase; omit to create a new one. */
  initial?: Purchase;
  /** Inside a sheet the sections are rendered without panels. */
  plain?: boolean;
  onSaved?: (p: Purchase) => void;
  onCancel?: () => void;
}

export function PurchaseForm({ initial, plain, onSaved, onCancel }: PurchaseFormProps) {
  const user = useUser();
  const toast = useToast();
  const agents = useCollection(agentsRepo);
  const purchases = useCollection(purchasesRepo);

  const [draft, setDraft] = useState<Draft>(() => (initial ? toDraft(initial) : blank()));
  const [errors, setErrors] = useState<Errors<Draft>>({});
  const [sheetOpen, setSheetOpen] = useState(false);
  /** The product line being changed. */
  const [line, setLine] = useState<PurchaseItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [reading, setReading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const prefix = initial ? 'pedit' : 'purchase';
  const id = (k: string) => `${prefix}-${k}`;

  const agent = agents.find((a) => a.id === draft.agentId);
  const total = itemsAmount(draft.items);
  const paid =
    draft.paymentStatus === 'Paid' ? total : draft.paymentStatus === 'Credit' ? 0 : parseAmount(draft.amountPaid) || 0;
  const balance = Math.max(0, Math.round((total - paid) * 100) / 100);
  const hasBill = Boolean(draft.newImage || draft.savedImage);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const validate = (): Errors<Draft> => {
    const e: Errors<Draft> = {};
    // the stock ID names the financial year, so an edit can't move out of it
    const year = initial && /\/(\d\d-\d\d)$/.exec(initial.id)?.[1];
    if (!draft.date) e.date = 'Choose the purchase date.';
    else if (draft.date > todayISODate()) e.date = 'The purchase date can’t be in the future.';
    else if (year && financialYear(draft.date).slice(2) !== year) e.date = `This stock ID belongs to ${year}, so keep the date in that financial year.`;
    if (!draft.agentId) e.agentId = 'Choose the factory you bought from.';
    if (!draft.items.length) e.items = 'Add at least one product to this purchase.';
    else if (draft.items.some((i) => !i.batchCode)) e.items = 'Every product needs a batch code. Use the pencil to add it.';
    if (!draft.paymentStatus) e.paymentStatus = 'Choose a payment status.';
    if (draft.paymentStatus === 'Partial') {
      const amt = parseAmount(draft.amountPaid);
      if (!Number.isFinite(amt) || amt <= 0 || amt >= total) {
        e.amountPaid = total
          ? `For a partial payment, enter more than ₹0 and less than the total (${formatINR(total)}).`
          : 'Add products first, then enter the amount paid.';
      }
    }
    return e;
  };

  const onFile = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast({ tone: 'error', title: 'Please choose an image', description: 'Upload a photo or scan of the bill (JPG, PNG, HEIC…).' });
      return;
    }
    setReading(true);
    try {
      const dataUrl = await compressImage(file);
      setDraft((d) => ({ ...d, newImage: dataUrl, newImageName: file.name }));
    } catch (err) {
      toast({ tone: 'error', title: 'Could not read that image', description: err instanceof Error ? err.message : undefined });
    } finally {
      setReading(false);
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    void onFile(e.dataTransfer.files[0]);
  };

  /** An unchanged date keeps its time; today takes the time now. */
  const savedDate = () => {
    if (initial && todayISODate(new Date(initial.date)) === draft.date) return initial.date;
    return (draft.date === todayISODate() ? new Date() : new Date(`${draft.date}T12:00:00`)).toISOString();
  };

  const reset = () => {
    setDraft(blank());
    setErrors({});
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) {
      if (ORDER.find((k) => found[k]) === 'items') document.getElementById(id('add-product'))?.focus();
      else focusFirstError(prefix, found, ORDER);
      return;
    }
    setSaving(true);
    let uploaded: string | undefined;
    try {
      // the bill photo goes to private storage; the purchase keeps its path
      uploaded = draft.newImage ? await uploadBillPhoto(draft.newImage) : undefined;
      const data = {
        date: savedDate(),
        agentId: draft.agentId,
        factoryName: agent!.factoryName,
        batchCode: [...new Set(draft.items.map((i) => i.batchCode))].join(', '),
        gst: gstSummary(draft.items),
        items: draft.items,
        totalAmount: total,
        amountPaid: paid,
        paymentStatus: draft.paymentStatus as PaymentStatus,
        balancePayable: draft.paymentStatus === 'Paid' ? 0 : balance,
        invoiceImage: uploaded ?? draft.savedImage,
      };
      const saved = initial
        ? await purchasesRepo.update(initial.id, data)
        : await purchasesRepo.create({ ...data, createdBy: user.employeeId });
      // a replaced or removed photo is no longer needed
      if (initial?.invoiceImage && initial.invoiceImage !== saved.invoiceImage) void removeBillPhoto(initial.invoiceImage);
      toast({
        title: `Purchase ${saved.id} ${initial ? 'updated' : 'saved'}`,
        description: `${saved.factoryName} · ${formatINR(saved.totalAmount)}`,
      });
      if (!initial) {
        reset();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      onSaved?.(saved);
    } catch (err) {
      if (uploaded) void removeBillPhoto(uploaded);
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
        {initial ? 'Save changes' : 'Save purchase'}
      </AamwalaButton>
    </>
  );

  return (
    <>
      <form onSubmit={onSubmit} noValidate>
        <FormSection title="Supplier" icon={Truck} plain={plain}>
          <Field id={id('number')} label="Purchase number (stock ID)">
            <ReadonlyValue id={id('number')} value={initial?.id ?? peekStockId(draft.date || todayISODate(), purchases.map((p) => p.id))} emphasis />
          </Field>
          <Field id={id('date')} label="Purchase date" error={errors.date}>
            <TextInput id={id('date')} type="date" value={draft.date} max={todayISODate()} invalid={!!errors.date} onChange={(e) => set('date', e.target.value)} />
          </Field>
          <Field id={id('agentId')} label="Purchase from" error={errors.agentId}>
            {agents.length ? (
              <SelectInput
                id={id('agentId')}
                value={draft.agentId}
                invalid={!!errors.agentId}
                placeholder="Choose a factory"
                options={agents.map((a) => ({ value: a.id, label: `${a.factoryName} (${a.id})` }))}
                onChange={(e) => set('agentId', e.target.value)}
              />
            ) : (
              <div className="rounded-xl border border-dashed border-gold/60 bg-cream/70 p-3 text-[13.5px] font-semibold text-ink-soft">
                No agents yet.{' '}
                <Link to={modulePath('new-agent')} className="font-bold text-gold-deep underline underline-offset-4">
                  Add a factory first
                </Link>
                .
              </div>
            )}
          </Field>
          <Field id={id('factory')} label="Factory name">
            <ReadonlyValue id={id('factory')} value={agent?.factoryName ?? <span className="text-ink-soft/70">—</span>} />
          </Field>
        </FormSection>

        <FormSection title="Products" icon={Package} plain={plain}>
          <div className="md:col-span-2 sm:col-span-2">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13.5px] font-semibold text-ink-soft">
                {draft.items.length ? `${draft.items.length} ${draft.items.length === 1 ? 'product' : 'products'} on this purchase` : 'No products added yet'}
              </p>
              <AamwalaButton id={id('add-product')} variant="gold" icon={<Plus className="size-[18px]" />} onClick={() => setSheetOpen(true)}>
                Product purchase
              </AamwalaButton>
            </div>

            {draft.items.length === 0 ? (
              <div className={cn('rounded-2xl border border-dashed', errors.items ? 'border-flame/60 bg-[#FFF6F0]' : 'border-gold/50 bg-cream/50')}>
                <EmptyState title="Add the first product" />
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-gold/30 bg-white/60">
                <table className="w-full min-w-[760px] text-left text-[14px]">
                  <thead>
                    <tr className="border-b border-gold/25 text-[11.5px] font-extrabold uppercase tracking-[0.12em] text-ink-soft">
                      <th scope="col" className="px-4 py-3">Product</th>
                      <th scope="col" className="px-4 py-3">Batch</th>
                      <th scope="col" className="px-4 py-3 text-right">Qty</th>
                      <th scope="col" className="px-4 py-3">Unit</th>
                      <th scope="col" className="px-4 py-3 text-right">Rate</th>
                      <th scope="col" className="px-4 py-3 text-right">GST %</th>
                      <th scope="col" className="px-4 py-3 text-right">Total with GST</th>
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
                          <td className="px-4 py-3 font-semibold tabular text-ink-soft">{i.batchCode || '—'}</td>
                          <td className="px-4 py-3 text-right font-semibold tabular">{formatNumber(i.qty)}</td>
                          <td className="px-4 py-3 font-semibold text-ink-soft">{i.unit}</td>
                          <td className="px-4 py-3 text-right font-semibold tabular">{formatINR(i.rate)}</td>
                          <td className="px-4 py-3 text-right font-semibold tabular">{i.gstRate ?? 0}%</td>
                          <td className="px-4 py-3 text-right font-bold tabular text-ink">{formatINR(lineAmount(i))}</td>
                          <td className="whitespace-nowrap px-2 py-2 text-right">
                            <AamwalaButton
                              size="icon"
                              variant="ghost"
                              className="mr-1.5"
                              aria-label={`Change ${i.productName}`}
                              onClick={() => {
                                setLine(i);
                                setSheetOpen(true);
                              }}
                            >
                              <Pencil className="size-4" />
                            </AamwalaButton>
                            <AamwalaButton
                              size="icon"
                              variant="danger"
                              aria-label={`Remove ${i.productName}`}
                              onClick={() => set('items', draft.items.filter((x) => x.key !== i.key))}
                            >
                              <Trash className="size-4" />
                            </AamwalaButton>
                          </td>
                        </motion.tr>
                      ))}
                    </AnimatePresence>
                  </tbody>
                  <tfoot>
                    <tr className="bg-cream/70">
                      <td colSpan={6} className="px-4 py-3.5 text-right text-[12px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">
                        Total purchase value
                      </td>
                      <td className="px-4 py-3.5 text-right font-display text-[20px] font-semibold tabular text-leaf">{formatINR(total)}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
            <FieldError id={id('items-error')} message={errors.items} />
          </div>
        </FormSection>

        <FormSection title="Payment" icon={Wallet} plain={plain}>
          <Field id={id('paymentStatus')} label="Payment status" error={errors.paymentStatus}>
            <SelectInput
              id={id('paymentStatus')}
              value={draft.paymentStatus}
              invalid={!!errors.paymentStatus}
              placeholder="Choose status"
              options={[...PAYMENT_STATUSES]}
              onChange={(e) => {
                set('paymentStatus', e.target.value as PaymentStatus);
                set('amountPaid', '');
              }}
            />
          </Field>
          <Field id={id('amountPaid')} label="Amount paid" error={errors.amountPaid}>
            {draft.paymentStatus === 'Partial' ? (
              <TextInput
                id={id('amountPaid')}
                inputMode="decimal"
                prefix="₹"
                value={draft.amountPaid}
                invalid={!!errors.amountPaid}
                onChange={(e) => set('amountPaid', e.target.value)}
                placeholder="0"
                className="tabular"
              />
            ) : (
              <ReadonlyValue id={id('amountPaid')} value={draft.paymentStatus ? formatINR(paid) : '—'} />
            )}
          </Field>
          <AnimatePresence initial={false}>
            {draft.paymentStatus && draft.paymentStatus !== 'Paid' && (
              <motion.div key="balance" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} className="md:col-span-2 sm:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-flame/30 bg-[#FFF4EC] px-5 py-4">
                  <div>
                    <p className="text-[12px] font-extrabold uppercase tracking-[0.14em] text-ember">Balance payable</p>
                    <p className="text-[13px] font-semibold text-ink-soft">
                      {formatINR(total)} total − {formatINR(paid)} paid
                    </p>
                  </div>
                  <p className="font-display text-[26px] font-semibold tabular text-ember">{formatINR(balance)}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </FormSection>

        <FormSection title="Supplier bill" icon={FileImage} plain={plain}>
          <div className="md:col-span-2 sm:col-span-2">
            <input
              ref={fileRef}
              id={id('invoice')}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                void onFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <AnimatePresence mode="wait" initial={false}>
              {hasBill ? (
                <motion.div
                  key="preview"
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  className="flex flex-col gap-4 rounded-2xl border border-gold/40 bg-white/60 p-4 sm:flex-row sm:items-center"
                >
                  {draft.newImage && (
                    <img src={draft.newImage} alt="Supplier bill preview" className="h-40 w-full rounded-xl border border-gold/30 object-cover sm:h-28 sm:w-40" />
                  )}
                  <p className="min-w-0 flex-1 truncate text-[14.5px] font-bold text-ink">
                    {draft.newImage ? draft.newImageName : 'Bill photo attached'}
                  </p>
                  <AamwalaButton
                    variant="danger"
                    size="sm"
                    icon={<X className="size-4" />}
                    onClick={() => setDraft((d) => ({ ...d, newImage: undefined, newImageName: undefined, savedImage: undefined }))}
                  >
                    Remove
                  </AamwalaButton>
                </motion.div>
              ) : (
                <motion.label
                  key="drop"
                  htmlFor={id('invoice')}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={onDrop}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileRef.current?.click();
                    }
                  }}
                  tabIndex={0}
                  className={cn(
                    'focus-ring flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors',
                    dragOver ? 'border-saffron bg-saffron/10' : 'border-gold/50 bg-cream/50 hover:border-gold hover:bg-ivory',
                  )}
                >
                  {reading ? (
                    <MangoLoader className="size-10" label="Reading image" />
                  ) : (
                    <span className="grid size-12 place-items-center rounded-2xl border border-gold/50 bg-ivory text-leaf">
                      <ImagePlus className="size-6" />
                    </span>
                  )}
                  <span className="text-[15px] font-bold text-ink">Upload supplier bill (optional)</span>
                </motion.label>
              )}
            </AnimatePresence>
          </div>
        </FormSection>

        {plain ? (
          <div className="flex flex-wrap justify-end gap-3 border-t border-gold/25 pt-5">{actions}</div>
        ) : (
          <FormActionBar
            note={
              <span>
                Total <strong className="font-display text-[18px] text-ink">{formatINR(total)}</strong>
                {draft.paymentStatus && draft.paymentStatus !== 'Paid' && (
                  <>
                    {' '}
                    · Balance <strong className="text-ember">{formatINR(balance)}</strong>
                  </>
                )}
              </span>
            }
          >
            {actions}
          </FormActionBar>
        )}
      </form>

      {/* outside the form, so its own submit never saves the purchase */}
      <ProductLineSheet
        open={sheetOpen}
        withBatch
        initial={line}
        onClose={() => {
          setSheetOpen(false);
          setLine(null);
        }}
        onAdd={(item) => {
          setDraft((d) => ({
            ...d,
            items: d.items.some((x) => x.key === item.key) ? d.items.map((x) => (x.key === item.key ? item : x)) : [...d.items, item],
          }));
          setErrors((e) => ({ ...e, items: undefined, amountPaid: undefined }));
        }}
      />
    </>
  );
}
