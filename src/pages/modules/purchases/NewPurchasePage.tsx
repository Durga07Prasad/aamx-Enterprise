import { useRef, useState, type DragEvent, type FormEvent } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { FileImage, ImagePlus, Package, Plus, RotateCcw, Save, Trash, Truck, Wallet, X } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { describeSaveError, useCollection } from '../../../data/db';
import { uploadBillPhoto } from '../../../data/bills';
import { agentsRepo, purchasesRepo } from '../../../data/repos';
import { PAYMENT_STATUSES, type PaymentStatus, type PurchaseItem } from '../../../data/types';
import { Field, FieldError, ReadonlyValue, SelectInput, TextInput } from '../../../components/ui/form';
import { EmptyState, IdChip, PageHeader } from '../../../components/ui/layout';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { MangoLoader } from '../../../components/ui/MangoLoader';
import { useToast } from '../../../components/ui/Toast';
import { formatINR, formatLongDate, formatNumber, parseAmount } from '../../../lib/format';
import { compressImage } from '../../../lib/image';
import { modulePath } from '../../../lib/modules';
import { ease, stagger } from '../../../lib/motion';
import { focusFirstError, required, type Errors } from '../../../lib/validate';
import { cn } from '../../../lib/cn';
import { FormActionBar, FormSection, moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';
import { ProductLineSheet } from './ProductLineSheet';

interface Draft {
  agentId: string;
  batchCode: string;
  gst: string;
  items: PurchaseItem[];
  paymentStatus: PaymentStatus | '';
  amountPaid: string;
  invoiceImage?: string;
  invoiceName?: string;
}
const EMPTY: Draft = { agentId: '', batchCode: '', gst: '', items: [], paymentStatus: '', amountPaid: '' };
const ORDER: Array<keyof Draft> = ['agentId', 'batchCode', 'gst', 'items', 'paymentStatus', 'amountPaid'];

export default function NewPurchasePage({ mod }: ModuleProps) {
  const user = useUser();
  const toast = useToast();
  const agents = useCollection(agentsRepo);
  useCollection(purchasesRepo);
  const nextId = purchasesRepo.peekNextId();

  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Errors<Draft>>({});
  const [sheetOpen, setSheetOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reading, setReading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [today] = useState(() => new Date());

  const agent = agents.find((a) => a.id === draft.agentId);
  const total = draft.items.reduce((s, i) => s + i.total, 0);
  const paid =
    draft.paymentStatus === 'Paid' ? total : draft.paymentStatus === 'Credit' ? 0 : parseAmount(draft.amountPaid) || 0;
  const balance = Math.max(0, Math.round((total - paid) * 100) / 100);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const validate = (): Errors<Draft> => {
    const e: Errors<Draft> = {};
    if (!draft.agentId) e.agentId = 'Choose the factory you bought from.';
    if (!required(draft.batchCode)) e.batchCode = 'Enter the batch code.';
    else if (!/^\d+$/.test(draft.batchCode.trim())) e.batchCode = 'The batch code is a number, digits only.';
    if (!required(draft.gst)) e.gst = 'Enter the GST or tax details, e.g. “GST 12% included”.';
    if (!draft.items.length) e.items = 'Add at least one product to this purchase.';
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
      setDraft((d) => ({ ...d, invoiceImage: dataUrl, invoiceName: file.name }));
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

  const reset = () => {
    setDraft(EMPTY);
    setErrors({});
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) {
      if (found.items && ORDER.find((k) => found[k]) === 'items') document.getElementById('purchase-add-product')?.focus();
      else focusFirstError('purchase', found, ORDER);
      return;
    }
    setSaving(true);
    try {
      // the bill photo goes to private storage; the purchase keeps its path
      const invoiceImage = draft.invoiceImage ? await uploadBillPhoto(draft.invoiceImage) : undefined;
      const saved = await purchasesRepo.create({
        date: today.toISOString(),
        agentId: draft.agentId,
        factoryName: agent!.factoryName,
        batchCode: draft.batchCode.trim(),
        gst: draft.gst.trim(),
        items: draft.items,
        totalAmount: total,
        amountPaid: paid,
        paymentStatus: draft.paymentStatus as PaymentStatus,
        balancePayable: draft.paymentStatus === 'Paid' ? 0 : balance,
        invoiceImage,
        createdBy: user.employeeId,
      });
      toast({ title: `Purchase ${saved.id} saved`, description: `${saved.factoryName} · ${formatINR(saved.totalAmount)}` });
      reset();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      toast({ tone: 'error', title: 'Could not save', description: describeSaveError(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div variants={stagger(0.07)} initial="hidden" animate="show">
      <PageHeader
        crumbs={moduleCrumbs(user.role, mod)}
        title="New Purchase Entry"
        description="Log what you bought from a factory: the batch, each product, how it was paid and the supplier’s bill."
        aside={
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div key={nextId} initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
              <IdChip label="Next purchase ID" value={nextId} />
            </motion.div>
          </AnimatePresence>
        }
      />

      <form onSubmit={onSubmit} noValidate>
        <FormSection title="Supplier" icon={Truck} description="Which factory, which batch">
          <Field
            id="purchase-agentId"
            label="Purchase from"
            error={errors.agentId}
            hint={agents.length ? 'Factories come from the agent list.' : undefined}
          >
            {agents.length ? (
              <SelectInput
                id="purchase-agentId"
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
          <Field id="purchase-factory" label="Factory name">
            <ReadonlyValue id="purchase-factory" value={agent?.factoryName ?? <span className="text-ink-soft/70">Fills in from “Purchase from”</span>} />
          </Field>
          <Field id="purchase-pid" label="Purchase ID">
            <ReadonlyValue id="purchase-pid" value={nextId} emphasis />
          </Field>
          <Field id="purchase-date" label="Purchase date" hint="Set automatically to today.">
            <ReadonlyValue id="purchase-date" value={formatLongDate(today)} />
          </Field>
          <Field id="purchase-batchCode" label="Batch code" error={errors.batchCode}>
            <TextInput id="purchase-batchCode" inputMode="numeric" value={draft.batchCode} invalid={!!errors.batchCode} onChange={(e) => set('batchCode', e.target.value.replace(/[^\d]/g, ''))} placeholder="e.g. 24130" className="tabular" />
          </Field>
          <Field id="purchase-gst" label="GST / tax" error={errors.gst}>
            <TextInput id="purchase-gst" value={draft.gst} invalid={!!errors.gst} onChange={(e) => set('gst', e.target.value)} placeholder="e.g. GST 12% included" />
          </Field>
        </FormSection>

        <FormSection title="Products" icon={Package} description="Add each product on the bill">
          <div className="md:col-span-2 sm:col-span-2">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13.5px] font-semibold text-ink-soft">
                {draft.items.length ? `${draft.items.length} ${draft.items.length === 1 ? 'product' : 'products'} on this purchase` : 'No products added yet'}
              </p>
              <AamwalaButton id="purchase-add-product" variant="gold" icon={<Plus className="size-[18px]" />} onClick={() => setSheetOpen(true)}>
                Product purchase
              </AamwalaButton>
            </div>

            {draft.items.length === 0 ? (
              <div className={cn('rounded-2xl border border-dashed', errors.items ? 'border-flame/60 bg-[#FFF6F0]' : 'border-gold/50 bg-cream/50')}>
                <EmptyState title="Add the first product" body="Use “Product purchase” to add a product with its quantity, unit and rate." />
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
                      <th scope="col" className="px-4 py-3 text-right">Total</th>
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
                      <td colSpan={4} className="px-4 py-3.5 text-right text-[12px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">
                        Total purchase value
                      </td>
                      <td className="px-4 py-3.5 text-right font-display text-[20px] font-semibold tabular text-leaf">{formatINR(total)}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
            <FieldError id="purchase-items-error" message={errors.items} />
          </div>
        </FormSection>

        <FormSection title="Payment" icon={Wallet} description="What was paid and what is still owed">
          <Field id="purchase-paymentStatus" label="Payment status" error={errors.paymentStatus}>
            <SelectInput
              id="purchase-paymentStatus"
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
          <Field
            id="purchase-amountPaid"
            label="Amount paid"
            error={errors.amountPaid}
            hint={
              draft.paymentStatus === 'Paid'
                ? 'Paid in full — equals the total.'
                : draft.paymentStatus === 'Credit'
                  ? 'Bought on credit — nothing paid yet.'
                  : undefined
            }
          >
            {draft.paymentStatus === 'Partial' ? (
              <TextInput
                id="purchase-amountPaid"
                inputMode="decimal"
                prefix="₹"
                value={draft.amountPaid}
                invalid={!!errors.amountPaid}
                onChange={(e) => set('amountPaid', e.target.value)}
                placeholder="0"
                className="tabular"
              />
            ) : (
              <ReadonlyValue id="purchase-amountPaid" value={draft.paymentStatus ? formatINR(paid) : '—'} />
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

        <FormSection title="Supplier bill" icon={FileImage} description="A photo or scan of the invoice">
          <div className="md:col-span-2 sm:col-span-2">
            <input
              ref={fileRef}
              id="purchase-invoice"
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                void onFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <AnimatePresence mode="wait" initial={false}>
              {draft.invoiceImage ? (
                <motion.div
                  key="preview"
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  className="flex flex-col gap-4 rounded-2xl border border-gold/40 bg-white/60 p-4 sm:flex-row sm:items-center"
                >
                  <img src={draft.invoiceImage} alt="Supplier bill preview" className="h-40 w-full rounded-xl border border-gold/30 object-cover sm:h-28 sm:w-40" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14.5px] font-bold text-ink">{draft.invoiceName}</p>
                    <p className="text-[13px] font-semibold text-ink-soft">Bill attached. It will be saved with this purchase.</p>
                  </div>
                  <AamwalaButton
                    variant="danger"
                    size="sm"
                    icon={<X className="size-4" />}
                    onClick={() => setDraft((d) => ({ ...d, invoiceImage: undefined, invoiceName: undefined }))}
                  >
                    Remove
                  </AamwalaButton>
                </motion.div>
              ) : (
                <motion.label
                  key="drop"
                  htmlFor="purchase-invoice"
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
                  <span className="text-[15px] font-bold text-ink">Upload supplier invoice / bill</span>
                  <span className="text-[13px] font-semibold text-ink-soft">Drop an image here, or click to choose a photo. Optional.</span>
                </motion.label>
              )}
            </AnimatePresence>
          </div>
        </FormSection>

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
          <AamwalaButton variant="ghost" icon={<RotateCcw className="size-4" />} onClick={reset}>
            Clear
          </AamwalaButton>
          <AamwalaButton type="submit" variant="primary" loading={saving} icon={<Save className="size-[18px]" />}>
            Save purchase
          </AamwalaButton>
        </FormActionBar>
      </form>

      <ProductLineSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onAdd={(item) => {
          setDraft((d) => ({ ...d, items: [...d.items, item] }));
          setErrors((e) => ({ ...e, items: undefined, amountPaid: undefined }));
        }}
      />
    </motion.div>
  );
}
