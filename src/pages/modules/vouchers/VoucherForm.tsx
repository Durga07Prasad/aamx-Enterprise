import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HandCoins, ReceiptText, RotateCcw, Save } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { DuplicateIdError, StorageFullError, useCollection } from '../../../data/db';
import { agentsRepo, purchasesRepo, vouchersRepo } from '../../../data/repos';
import { PAYMENT_MODES, VOUCHER_TYPES, type PaymentMode, type Voucher, type VoucherType } from '../../../data/types';
import { Field, ReadonlyValue, SelectInput, TextInput } from '../../../components/ui/form';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { useToast } from '../../../components/ui/Toast';
import { formatDate, formatINR, parseAmount, todayISODate } from '../../../lib/format';
import { focusFirstError, required, type Errors } from '../../../lib/validate';
import { FormActionBar, FormSection } from '../shared';

interface Draft {
  number: string;
  date: string;
  type: VoucherType | '';
  paidTo: string;
  refId: string;
  particulars: string;
  amount: string;
  mode: PaymentMode | '';
}

const blank = (): Draft => ({ number: '', date: todayISODate(), type: '', paidTo: '', refId: '', particulars: '', amount: '', mode: '' });
const ORDER: Array<keyof Draft> = ['number', 'date', 'type', 'refId', 'paidTo', 'particulars', 'amount', 'mode'];

/** Voucher numbers are typed by hand, e.g. from the voucher book: letters, digits, - / . */
const VOUCHER_NO = /^[A-Za-z0-9][A-Za-z0-9\-/.]{0,29}$/;

const needsParticulars = (t: Draft['type']) => t === 'Staff internal expenses' || t === 'Other business expenses';

const toDraft = (v: Voucher): Draft => ({
  number: v.id,
  date: v.date,
  type: v.type,
  paidTo: v.paidTo,
  refId: v.refId ?? '',
  particulars: v.particulars ?? '',
  amount: String(v.amount),
  mode: v.mode,
});

export function VoucherForm({
  initial,
  plain,
  onSaved,
  onCancel,
}: {
  initial?: Voucher;
  plain?: boolean;
  onSaved?: (v: Voucher) => void;
  onCancel?: () => void;
}) {
  const user = useUser();
  const toast = useToast();
  const agents = useCollection(agentsRepo);
  const purchases = useCollection(purchasesRepo);
  useCollection(vouchersRepo);
  const [draft, setDraft] = useState<Draft>(() => (initial ? toDraft(initial) : blank()));
  const [errors, setErrors] = useState<Errors<Draft>>({});
  const [saving, setSaving] = useState(false);
  const prefix = initial ? `vedit-${initial.id}` : 'voucher';
  const id = (k: keyof Draft) => `${prefix}-${k}`;

  const set = (key: keyof Draft, value: string) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const changeType = (t: VoucherType) => {
    setDraft((d) => ({ ...d, type: t, paidTo: '', refId: '', particulars: '' }));
    setErrors((e) => ({ ...e, type: undefined, paidTo: undefined, refId: undefined, particulars: undefined }));
  };

  const validate = (): Errors<Draft> => {
    const e: Errors<Draft> = {};
    if (!initial) {
      const no = draft.number.trim();
      if (!no) e.number = 'Enter the voucher number.';
      else if (!VOUCHER_NO.test(no)) e.number = 'Use letters, numbers, - / or . only (up to 30 characters).';
      else if (vouchersRepo.hasId(no)) e.number = `Voucher ${no} already exists. Enter a different number.`;
    }
    if (!draft.date) e.date = 'Choose the transaction date.';
    if (!draft.type) e.type = 'Choose a voucher type.';
    if (draft.type === 'Payment to factories' && !draft.refId) e.refId = 'Choose the factory that was paid.';
    else if (draft.type === 'Transportation charges' && !draft.refId) e.refId = 'Choose the purchase this transport was for.';
    else if (draft.type && draft.type !== 'Payment to factories' && draft.type !== 'Transportation charges' && !required(draft.paidTo))
      e.paidTo = 'Enter who was paid.';
    if (needsParticulars(draft.type) && !required(draft.particulars)) e.particulars = 'Describe what this payment was for.';
    const amt = parseAmount(draft.amount);
    if (!required(draft.amount)) e.amount = 'Enter the amount.';
    else if (!Number.isFinite(amt) || amt <= 0) e.amount = 'Enter an amount above ₹0.';
    if (!draft.mode) e.mode = 'Choose how it was paid.';
    return e;
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return focusFirstError(prefix, found, ORDER);

    let paidTo = draft.paidTo.trim();
    if (draft.type === 'Payment to factories') paidTo = agents.find((a) => a.id === draft.refId)?.factoryName ?? paidTo;
    if (draft.type === 'Transportation charges') {
      const p = purchases.find((x) => x.id === draft.refId);
      paidTo = p ? `${p.id} · ${formatDate(p.date)}` : paidTo;
    }
    const data = {
      date: draft.date,
      type: draft.type as VoucherType,
      paidTo,
      refId: draft.refId || undefined,
      particulars: needsParticulars(draft.type) ? draft.particulars.trim() : undefined,
      amount: parseAmount(draft.amount),
      mode: draft.mode as PaymentMode,
    };

    setSaving(true);
    try {
      const saved = initial
        ? vouchersRepo.update(initial.id, data)
        : vouchersRepo.create({ ...data, createdBy: user.employeeId }, { id: draft.number.trim() });
      toast({ title: `Voucher ${saved.id} ${initial ? 'updated' : 'saved'}`, description: `${saved.type} · ${formatINR(saved.amount)}` });
      if (!initial) {
        setDraft(blank());
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      onSaved?.(saved);
    } catch (err) {
      if (err instanceof DuplicateIdError) {
        setErrors((x) => ({ ...x, number: err.message }));
        document.getElementById(id('number'))?.focus();
        return;
      }
      toast({ tone: 'error', title: 'Could not save', description: err instanceof StorageFullError ? err.message : 'Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const paidToField = () => {
    switch (draft.type) {
      case 'Payment to factories':
        return (
          <Field id={id('refId')} label="Paid to (factory)" error={errors.refId} hint="Factories come from the agent list.">
            <SelectInput
              id={id('refId')}
              value={draft.refId}
              invalid={!!errors.refId}
              placeholder={agents.length ? 'Choose a factory' : 'No agents yet'}
              options={agents.map((a) => ({ value: a.id, label: a.factoryName }))}
              onChange={(e) => set('refId', e.target.value)}
            />
          </Field>
        );
      case 'Transportation charges':
        return (
          <Field id={id('refId')} label="Paid to (purchase)" error={errors.refId} hint="The purchase this transport was for.">
            <SelectInput
              id={id('refId')}
              value={draft.refId}
              invalid={!!errors.refId}
              placeholder={purchases.length ? 'Choose a purchase' : 'No purchases yet'}
              options={[...purchases]
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((p) => ({ value: p.id, label: `${p.id} · ${formatDate(p.date)} · ${p.factoryName}` }))}
              onChange={(e) => set('refId', e.target.value)}
            />
          </Field>
        );
      case '':
        return (
          <Field id={id('paidTo')} label="Paid to" hint="Choose a voucher type first.">
            <ReadonlyValue id={id('paidTo')} value={<span className="text-ink-soft/70">—</span>} />
          </Field>
        );
      default: {
        const placeholder: Partial<Record<VoucherType, string>> = {
          Rent: 'e.g. SLV Complex — shop rent',
          Electricity: 'e.g. BESCOM — cold room meter',
          Salary: 'e.g. Warehouse staff — November',
          'Staff internal expenses': 'Staff member’s name',
          'Other business expenses': 'Vendor or person paid',
        };
        return (
          <Field id={id('paidTo')} label="Paid to" error={errors.paidTo}>
            <TextInput id={id('paidTo')} value={draft.paidTo} invalid={!!errors.paidTo} onChange={(e) => set('paidTo', e.target.value)} placeholder={placeholder[draft.type]} />
          </Field>
        );
      }
    }
  };

  const actions = (
    <>
      {onCancel ? (
        <AamwalaButton variant="ghost" onClick={onCancel}>
          Cancel
        </AamwalaButton>
      ) : (
        <AamwalaButton
          variant="ghost"
          icon={<RotateCcw className="size-4" />}
          onClick={() => {
            setDraft(blank());
            setErrors({});
          }}
        >
          Clear
        </AamwalaButton>
      )}
      <AamwalaButton type="submit" variant="primary" loading={saving} icon={<Save className="size-[18px]" />}>
        {initial ? 'Save changes' : 'Save voucher'}
      </AamwalaButton>
    </>
  );

  return (
    <form onSubmit={onSubmit} noValidate>
      <FormSection title="Voucher" icon={ReceiptText} description="Number, date and type" plain={plain}>
        {initial ? (
          <Field id={id('number')} label="Voucher number" hint="The number can’t be changed after saving.">
            <ReadonlyValue id={id('number')} value={initial.id} emphasis />
          </Field>
        ) : (
          <Field id={id('number')} label="Voucher number" error={errors.number} hint="Enter the number yourself. Each voucher number can be used once.">
            <TextInput
              id={id('number')}
              value={draft.number}
              invalid={!!errors.number}
              maxLength={30}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => set('number', e.target.value)}
              placeholder="e.g. V-1024"
              className="tabular"
            />
          </Field>
        )}
        <Field id={id('date')} label="Transaction date" error={errors.date}>
          <TextInput id={id('date')} type="date" value={draft.date} invalid={!!errors.date} max={todayISODate()} onChange={(e) => set('date', e.target.value)} />
        </Field>
        <Field id={id('type')} label="Voucher type" error={errors.type} className="md:col-span-2 sm:col-span-2">
          <SelectInput
            id={id('type')}
            value={draft.type}
            invalid={!!errors.type}
            placeholder="Choose a voucher type"
            options={[...VOUCHER_TYPES]}
            onChange={(e) => changeType(e.target.value as VoucherType)}
          />
        </Field>
      </FormSection>

      <FormSection title="Payment" icon={HandCoins} description="Who was paid, how much and how" plain={plain}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={draft.type || 'none'} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22 }}>
            {paidToField()}
          </motion.div>
        </AnimatePresence>
        <AnimatePresence initial={false}>
          {needsParticulars(draft.type) && (
            <motion.div key="particulars" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <Field id={id('particulars')} label="Particulars" error={errors.particulars}>
                <TextInput id={id('particulars')} value={draft.particulars} invalid={!!errors.particulars} onChange={(e) => set('particulars', e.target.value)} placeholder="What was it for?" />
              </Field>
            </motion.div>
          )}
        </AnimatePresence>
        <Field id={id('amount')} label="Amount" error={errors.amount}>
          <TextInput id={id('amount')} inputMode="decimal" prefix="₹" value={draft.amount} invalid={!!errors.amount} onChange={(e) => set('amount', e.target.value)} placeholder="0" className="tabular" />
        </Field>
        <Field id={id('mode')} label="Payment mode" error={errors.mode}>
          <SelectInput id={id('mode')} value={draft.mode} invalid={!!errors.mode} placeholder="Cash, UPI or bank" options={[...PAYMENT_MODES]} onChange={(e) => set('mode', e.target.value)} />
        </Field>
      </FormSection>

      {plain ? (
        <div className="flex flex-wrap justify-end gap-3 border-t border-gold/25 pt-5">{actions}</div>
      ) : (
        <FormActionBar
          note={
            parseAmount(draft.amount) > 0 ? (
              <span>
                Amount <strong className="font-display text-[18px] text-ink">{formatINR(parseAmount(draft.amount))}</strong>
              </span>
            ) : (
              'Every voucher is saved with your employee ID.'
            )
          }
        >
          {actions}
        </FormActionBar>
      )}
    </form>
  );
}
