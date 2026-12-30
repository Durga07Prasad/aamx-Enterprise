import { useState, type FormEvent } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { DuplicateIdError, describeSaveError, useCollection } from '../../../data/db';
import { customersRepo, receiptsRepo } from '../../../data/repos';
import { BILL_RECEIPT, PAYMENT_MODES, RECEIPT_TYPES, type PaymentMode, type Receipt, type ReceiptTypeChoice } from '../../../data/types';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { Field, SelectInput, TextInput } from '../../../components/ui/form';
import { useToast } from '../../../components/ui/Toast';
import { formatINR, parseAmount, todayISODate } from '../../../lib/format';
import { focusFirstError, isRecordNumber, required, type Errors } from '../../../lib/validate';

/** What identifies the payment, for each way of paying. */
export const REFERENCE_LABEL: Record<PaymentMode, string> = {
  Bank: 'Reference number',
  UPI: 'UTR number',
  Cash: 'Cash received by',
};

interface Draft {
  number: string;
  date: string;
  typeChoice: ReceiptTypeChoice | '';
  /** What was typed under "Others". */
  type: string;
  receivedFrom: string;
  amount: string;
  mode: PaymentMode | '';
  reference: string;
}
const blank = (): Draft => ({ number: '', date: todayISODate(), typeChoice: '', type: '', receivedFrom: '', amount: '', mode: '', reference: '' });
const ORDER: Array<keyof Draft> = ['number', 'date', 'typeChoice', 'type', 'receivedFrom', 'amount', 'mode', 'reference'];

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

interface Props {
  /** Edit this receipt; omit to enter a new one. */
  initial?: Receipt;
  onSaved?: () => void;
  onCancel?: () => void;
}

export function ReceiptForm({ initial, onSaved, onCancel }: Props) {
  const user = useUser();
  const toast = useToast();
  const customers = useCollection(customersRepo);
  useCollection(receiptsRepo);
  const [draft, setDraft] = useState<Draft>(() =>
    initial
      ? {
          number: initial.id,
          date: initial.date,
          // a sale paid at the time of invoicing is a payment from a bill
          typeChoice: initial.type === BILL_RECEIPT || initial.invoiceId ? BILL_RECEIPT : 'Others',
          type: initial.type === BILL_RECEIPT || initial.invoiceId ? '' : initial.type,
          receivedFrom: initial.receivedFrom,
          amount: String(initial.amount),
          mode: initial.mode,
          reference: initial.reference,
        }
      : blank(),
  );
  const [errors, setErrors] = useState<Errors<Draft>>({});
  const [saving, setSaving] = useState(false);
  const prefix = initial ? 'redit' : 'receipt';
  const id = (k: string) => `${prefix}-${k}`;

  // A typed name, company or customer ID that fits exactly one saved customer
  // puts the receipt on that customer's ledger.
  const matches = customers.filter((c) => [c.id, c.companyName, c.name].some((v) => same(v, draft.receivedFrom)));
  const unchanged = initial && same(initial.receivedFrom, draft.receivedFrom);
  const customer = unchanged ? customers.find((c) => c.id === initial.customerId) : matches.length === 1 ? matches[0] : undefined;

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
    if (!initial) {
      const no = draft.number.trim();
      if (!no) e.number = 'Enter the receipt number.';
      else if (!isRecordNumber(no)) e.number = 'Use letters, numbers, - / or . only (up to 30 characters).';
      else if (receiptsRepo.hasId(no)) e.number = `Receipt ${no} already exists. Enter a different number.`;
    }
    if (!draft.date) e.date = 'Choose the transaction date.';
    else if (draft.date > todayISODate()) e.date = 'The transaction date can’t be in the future.';
    if (!draft.typeChoice) e.typeChoice = 'Choose the receipt type.';
    else if (draft.typeChoice === 'Others' && !required(draft.type)) e.type = 'Type the receipt type.';
    if (!required(draft.receivedFrom)) e.receivedFrom = 'Enter who the money was received from.';
    const amt = parseAmount(draft.amount);
    if (!Number.isFinite(amt) || amt <= 0) e.amount = 'Enter an amount above ₹0.';
    if (!draft.mode) e.mode = 'Choose how it was received.';
    else if (!required(draft.reference)) {
      e.reference = draft.mode === 'Cash' ? 'Enter the name of who took the cash.' : `Enter the ${draft.mode === 'UPI' ? 'UTR' : 'reference'} number.`;
    }
    return e;
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) {
      focusFirstError(prefix, found, ORDER);
      return;
    }
    setSaving(true);
    try {
      const data = {
        date: draft.date,
        type: draft.typeChoice === 'Others' ? draft.type.trim() : BILL_RECEIPT,
        receivedFrom: draft.receivedFrom.trim(),
        customerId: customer?.id,
        amount: parseAmount(draft.amount),
        mode: draft.mode as PaymentMode,
        reference: draft.reference.trim(),
      };
      const saved = initial
        ? await receiptsRepo.update(initial.id, data)
        : await receiptsRepo.create({ ...data, createdBy: user.employeeId }, { id: draft.number.trim() });
      toast({ title: `Receipt ${saved.id} ${initial ? 'updated' : 'saved'}`, description: `${formatINR(saved.amount)} credited to the company · ${saved.receivedFrom}` });
      if (!initial) reset();
      onSaved?.();
    } catch (err) {
      if (err instanceof DuplicateIdError) {
        setErrors((x) => ({ ...x, number: err.message }));
        document.getElementById(id('number'))?.focus();
        return;
      }
      toast({ tone: 'error', title: 'Could not save', description: describeSaveError(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={onSubmit} noValidate className="grid grid-cols-1 gap-5 sm:grid-cols-2">
      <Field id={id('number')} label="Receipt number" error={errors.number}>
        <TextInput
          id={id('number')}
          value={draft.number}
          invalid={!!errors.number}
          readOnly={!!initial}
          maxLength={30}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => set('number', e.target.value)}
          className="tabular"
        />
      </Field>
      <Field id={id('date')} label="Transaction date" error={errors.date}>
        <TextInput id={id('date')} type="date" value={draft.date} max={todayISODate()} invalid={!!errors.date} onChange={(e) => set('date', e.target.value)} />
      </Field>
      <Field id={id('typeChoice')} label="Receipt type" error={errors.typeChoice}>
        <SelectInput
          id={id('typeChoice')}
          value={draft.typeChoice}
          invalid={!!errors.typeChoice}
          placeholder="Choose the type"
          options={[...RECEIPT_TYPES]}
          onChange={(e) => set('typeChoice', e.target.value as ReceiptTypeChoice)}
        />
      </Field>
      {draft.typeChoice === 'Others' && (
        <Field id={id('type')} label="Type the receipt type" error={errors.type} className="sm:col-span-2">
          <TextInput id={id('type')} value={draft.type} invalid={!!errors.type} maxLength={80} onChange={(e) => set('type', e.target.value)} />
        </Field>
      )}
      <Field
        id={id('receivedFrom')}
        label="Received from"
        error={errors.receivedFrom}
        hint={
          customer
            ? `Goes on the ledger of ${customer.companyName} (${customer.id}).`
            : draft.receivedFrom.trim()
              ? 'Not a saved customer, so no ledger changes.'
              : undefined
        }
      >
        <TextInput
          id={id('receivedFrom')}
          value={draft.receivedFrom}
          invalid={!!errors.receivedFrom}
          maxLength={120}
          list={id('customers')}
          autoComplete="off"
          hasHint={!!draft.receivedFrom.trim()}
          onChange={(e) => set('receivedFrom', e.target.value)}
        />
        <datalist id={id('customers')}>
          {customers.map((c) => (
            <option key={c.id} value={c.companyName}>
              {c.id}
            </option>
          ))}
        </datalist>
      </Field>
      <Field id={id('amount')} label="Amount" error={errors.amount}>
        <TextInput id={id('amount')} inputMode="decimal" prefix="₹" value={draft.amount} invalid={!!errors.amount} onChange={(e) => set('amount', e.target.value)} placeholder="0" className="tabular" />
      </Field>
      <Field id={id('mode')} label="Payment mode" error={errors.mode}>
        <SelectInput
          id={id('mode')}
          value={draft.mode}
          invalid={!!errors.mode}
          placeholder="Choose Bank, UPI or Cash"
          options={[...PAYMENT_MODES]}
          onChange={(e) => {
            // a reference typed for one mode means nothing for another
            set('mode', e.target.value as PaymentMode);
            set('reference', '');
          }}
        />
      </Field>
      {draft.mode && (
        <Field id={id('reference')} label={REFERENCE_LABEL[draft.mode]} error={errors.reference} className="sm:col-span-2">
          <TextInput id={id('reference')} value={draft.reference} invalid={!!errors.reference} maxLength={80} autoComplete="off" onChange={(e) => set('reference', e.target.value)} />
        </Field>
      )}
      <div className="flex flex-wrap justify-end gap-3 sm:col-span-2">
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
          {initial ? 'Save changes' : 'Save receipt'}
        </AamwalaButton>
      </div>
    </form>
  );
}
