import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Plus } from 'lucide-react';
import { useCollection } from '../../../data/db';
import { productsRepo } from '../../../data/repos';
import { UNITS, type PurchaseItem, type Unit } from '../../../data/types';
import { Sheet } from '../../../components/ui/Sheet';
import { Field, ReadonlyValue, SelectInput, TextInput } from '../../../components/ui/form';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { formatINR, parseAmount } from '../../../lib/format';
import { lineAmount, lineTax } from '../../../lib/invoice';
import { isRecordNumber, type Errors } from '../../../lib/validate';

interface Draft {
  productId: string;
  qty: string;
  unit: Unit | '';
  rate: string;
  gst: string;
  batch: string;
}
const EMPTY: Draft = { productId: '', qty: '', unit: '', rate: '', gst: '5', batch: '' };

/** One product line with a live price including GST. Used by purchases and sale documents. */
export function ProductLineSheet({
  open,
  onClose,
  onAdd,
  initial,
  withBatch,
}: {
  open: boolean;
  onClose: () => void;
  onAdd: (item: PurchaseItem) => void;
  /** Change this line; omit to add one. The saved line keeps its key. */
  initial?: PurchaseItem | null;
  /** Purchases ask for the batch each product came in. */
  withBatch?: boolean;
}) {
  const products = useCollection(productsRepo);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Errors<Draft>>({});
  const [added, setAdded] = useState(0);

  useEffect(() => {
    if (!open || !initial) return;
    setDraft({
      productId: initial.productId,
      qty: String(initial.qty),
      unit: initial.unit,
      rate: String(initial.rate),
      gst: String(initial.gstRate ?? 0),
      batch: initial.batchCode ?? '',
    });
  }, [open, initial]);

  const qty = parseAmount(draft.qty);
  const rate = parseAmount(draft.rate);
  const gst = parseAmount(draft.gst);
  const total = Number.isFinite(qty) && Number.isFinite(rate) ? Math.round(qty * rate * 100) / 100 : 0;
  const line = { total, gstRate: Number.isFinite(gst) && gst >= 0 && gst <= 100 ? gst : 0 } as PurchaseItem;

  const set = (key: keyof Draft, value: string) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const close = () => {
    setDraft(EMPTY);
    setErrors({});
    setAdded(0);
    onClose();
  };

  const submit = (keepOpen: boolean) => (e?: Pick<FormEvent, 'preventDefault'>) => {
    e?.preventDefault();
    const found: Errors<Draft> = {};
    if (!draft.productId) found.productId = 'Choose a product.';
    if (!Number.isFinite(qty) || qty <= 0) found.qty = 'Enter a quantity above 0.';
    if (!draft.unit) found.unit = 'Choose a unit.';
    if (!Number.isFinite(rate) || rate <= 0) found.rate = 'Enter a rate above ₹0.';
    if (!Number.isFinite(gst) || gst < 0 || gst > 100) found.gst = 'Enter the GST % from 0 to 100.';
    if (withBatch) {
      if (!draft.batch.trim()) found.batch = 'Enter the batch code.';
      else if (!isRecordNumber(draft.batch.trim())) found.batch = 'Use letters, numbers, - / or . only (up to 30 characters).';
    }
    setErrors(found);
    if (Object.keys(found).length) {
      const first = (['productId', 'batch', 'qty', 'unit', 'rate', 'gst'] as const).find((k) => found[k]);
      if (first) document.getElementById(`line-${first}`)?.focus();
      return;
    }
    // an item deleted since it was sold keeps the name on the line
    const product = products.find((p) => p.id === draft.productId);
    const productName = product?.name ?? initial!.productName;
    onAdd({
      key: initial?.key ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      productId: draft.productId,
      productName,
      hsn: product?.hsn || initial?.hsn || undefined,
      qty,
      unit: draft.unit as Unit,
      rate,
      total,
      gstRate: gst,
      ...(withBatch ? { batchCode: draft.batch.trim() } : {}),
    });
    setDraft(EMPTY);
    setErrors({});
    if (keepOpen) {
      setAdded((n) => n + 1);
      document.getElementById('line-productId')?.focus();
    } else {
      close();
    }
  };

  return (
    <Sheet
      open={open}
      onClose={close}
      title={initial ? 'Change product' : 'Add a product'}
      footer={
        <>
          {!initial && (
            <AamwalaButton variant="ghost" onClick={submit(true)} icon={<Plus className="size-4" />}>
              Save & add another
            </AamwalaButton>
          )}
          <AamwalaButton variant="primary" onClick={submit(false)}>
            Save product
          </AamwalaButton>
        </>
      }
    >
      <form onSubmit={submit(false)} noValidate className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <AnimatePresence>
          {added > 0 && (
            <motion.p
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="rounded-xl border border-leaf/20 bg-leaf/[0.07] px-4 py-2.5 text-[13px] font-bold text-leaf sm:col-span-2"
            >
              {added} {added === 1 ? 'product' : 'products'} added. Add the next one below.
            </motion.p>
          )}
        </AnimatePresence>
        <Field id="line-productId" label="Product name" error={errors.productId} className="sm:col-span-2">
          <SelectInput
            id="line-productId"
            data-autofocus
            value={draft.productId}
            invalid={!!errors.productId}
            placeholder="Choose a product"
            options={[
              ...products.map((p) => ({ value: p.id, label: p.name })),
              ...(initial && !products.some((p) => p.id === initial.productId) ? [{ value: initial.productId, label: initial.productName }] : []),
            ]}
            onChange={(e) => set('productId', e.target.value)}
          />
        </Field>
        {withBatch && (
          <Field id="line-batch" label="Batch code" error={errors.batch} className="sm:col-span-2">
            <TextInput id="line-batch" value={draft.batch} invalid={!!errors.batch} maxLength={30} autoComplete="off" spellCheck={false} onChange={(e) => set('batch', e.target.value)} placeholder="e.g. AMX-24A" className="tabular" />
          </Field>
        )}
        <Field id="line-qty" label="Quantity" error={errors.qty}>
          <TextInput id="line-qty" inputMode="decimal" value={draft.qty} invalid={!!errors.qty} onChange={(e) => set('qty', e.target.value)} placeholder="0" className="tabular" />
        </Field>
        <Field id="line-unit" label="Unit" error={errors.unit}>
          <SelectInput id="line-unit" value={draft.unit} invalid={!!errors.unit} placeholder="Choose a unit" options={[...UNITS]} onChange={(e) => set('unit', e.target.value)} />
        </Field>
        <Field id="line-rate" label="Rate per unit" error={errors.rate}>
          <TextInput id="line-rate" inputMode="decimal" prefix="₹" value={draft.rate} invalid={!!errors.rate} onChange={(e) => set('rate', e.target.value)} placeholder="0" className="tabular" />
        </Field>
        <Field id="line-gst" label="GST %" error={errors.gst}>
          <TextInput id="line-gst" inputMode="decimal" suffix="%" value={draft.gst} invalid={!!errors.gst} onChange={(e) => set('gst', e.target.value)} placeholder="e.g. 5" className="tabular" />
        </Field>
        <Field id="line-total" label="Price with GST" className="sm:col-span-2" hint={`${formatINR(total)} + GST ${formatINR(lineTax(line))}`}>
          <ReadonlyValue id="line-total" value={formatINR(lineAmount(line))} emphasis />
        </Field>
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Sheet>
  );
}
