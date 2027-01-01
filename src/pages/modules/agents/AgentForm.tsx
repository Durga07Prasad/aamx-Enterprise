import { useState, type FormEvent } from 'react';
import { Factory, Landmark, Phone, RotateCcw, Save } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { describeSaveError, useCollection } from '../../../data/db';
import { agentsRepo } from '../../../data/repos';
import type { Agent } from '../../../data/types';
import { Field, ReadonlyValue, TextArea, TextInput } from '../../../components/ui/form';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { useToast } from '../../../components/ui/Toast';
import { focusFirstError, isEmail, isGST, isMobile, required, type Errors } from '../../../lib/validate';
import { bankText, parseBank, type AgentBank } from '../../../lib/agentBank';
import { FormActionBar, FormSection } from '../shared';

interface Draft extends AgentBank {
  factoryName: string;
  name: string;
  mobile: string;
  email: string;
  factoryAddress: string;
  gstNumber: string;
}

const EMPTY: Draft = { factoryName: '', name: '', mobile: '', email: '', factoryAddress: '', gstNumber: '', bankName: '', branch: '', accountNumber: '', ifsc: '' };
const ORDER: Array<keyof Draft> = ['factoryName', 'name', 'mobile', 'email', 'factoryAddress', 'gstNumber', 'bankName', 'branch', 'accountNumber', 'ifsc'];

function validate(d: Draft): Errors<Draft> {
  const e: Errors<Draft> = {};
  if (!required(d.factoryName)) e.factoryName = 'Enter the factory name.';
  if (!required(d.name)) e.name = 'Enter the contact person’s name.';
  if (!required(d.mobile)) e.mobile = 'Enter a mobile number.';
  else if (!isMobile(d.mobile)) e.mobile = 'Enter a 10-digit Indian mobile number.';
  if (d.email && !isEmail(d.email)) e.email = 'Enter a valid email address.';
  if (!required(d.factoryAddress)) e.factoryAddress = 'Enter the factory address.';
  if (!required(d.gstNumber)) e.gstNumber = 'Enter the factory’s GST number.';
  else if (!isGST(d.gstNumber)) e.gstNumber = 'A GSTIN has 15 characters, like 37AAKFS1234L1Z5.';
  if (!required(d.bankName)) e.bankName = 'Enter the bank name.';
  if (!required(d.branch)) e.branch = 'Enter the branch.';
  if (!required(d.accountNumber)) e.accountNumber = 'Enter the account number.';
  else if (!/^\d{6,20}$/.test(d.accountNumber.replace(/\s/g, ''))) e.accountNumber = 'An account number is 6 to 20 digits.';
  if (!required(d.ifsc)) e.ifsc = 'Enter the IFSC code.';
  else if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(d.ifsc.trim())) e.ifsc = 'An IFSC code has 11 characters, like HDFC0001234.';
  return e;
}

const toDraft = (a: Agent): Draft => ({
  factoryName: a.factoryName,
  name: a.name,
  mobile: a.mobile,
  email: a.email,
  factoryAddress: a.factoryAddress,
  gstNumber: a.gstNumber,
  ...parseBank(a.bankDetails),
});

interface Props {
  /** Edit this agent; omit to add one. */
  initial?: Agent;
  /** Drop the glass cards, for use inside a side sheet. */
  plain?: boolean;
  onSaved?: () => void;
  onCancel?: () => void;
}

export function AgentForm({ initial, plain, onSaved, onCancel }: Props) {
  const user = useUser();
  const toast = useToast();
  useCollection(agentsRepo);
  const nextId = initial?.id ?? agentsRepo.peekNextId();
  const [draft, setDraft] = useState<Draft>(() => (initial ? toDraft(initial) : EMPTY));
  const [errors, setErrors] = useState<Errors<Draft>>({});
  const [saving, setSaving] = useState(false);
  const prefix = initial ? 'edit-agent' : 'agent';

  const id = (k: keyof Draft) => `${prefix}-${k}`;
  const set = (key: keyof Draft, value: string) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const found = validate(draft);
    setErrors(found);
    if (Object.keys(found).length) return focusFirstError(prefix, found, ORDER);
    setSaving(true);
    const data = {
      factoryName: draft.factoryName.trim(),
      name: draft.name.trim(),
      mobile: draft.mobile.trim(),
      email: draft.email.trim(),
      factoryAddress: draft.factoryAddress.trim(),
      gstNumber: draft.gstNumber.trim().toUpperCase(),
      bankDetails: bankText({
        bankName: draft.bankName.trim(),
        branch: draft.branch.trim(),
        accountNumber: draft.accountNumber.replace(/\s/g, ''),
        ifsc: draft.ifsc.trim(),
      }),
    };
    try {
      const saved = initial ? await agentsRepo.update(initial.id, data) : await agentsRepo.create({ ...data, createdBy: user.employeeId });
      toast(
        initial
          ? { title: `Agent ${saved.id} updated`, description: saved.factoryName }
          : { title: `Agent ${saved.id} created`, description: `${saved.factoryName} is now in the purchase and voucher lists.` },
      );
      if (!initial) {
        setDraft(EMPTY);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      onSaved?.();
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
        <AamwalaButton
          variant="ghost"
          icon={<RotateCcw className="size-4" />}
          onClick={() => {
            setDraft(EMPTY);
            setErrors({});
          }}
        >
          Clear
        </AamwalaButton>
      )}
      <AamwalaButton type="submit" variant="primary" loading={saving} icon={<Save className="size-[18px]" />}>
        {initial ? 'Save changes' : 'Save agent'}
      </AamwalaButton>
    </>
  );

  return (
    <form onSubmit={onSubmit} noValidate>
      <FormSection title="Factory" icon={Factory} plain={plain}>
        <Field id={`${prefix}-aid`} label="Agent ID">
          <ReadonlyValue id={`${prefix}-aid`} value={nextId} emphasis />
        </Field>
        <Field id={id('factoryName')} label="Factory name" error={errors.factoryName}>
          <TextInput id={id('factoryName')} value={draft.factoryName} invalid={!!errors.factoryName} onChange={(e) => set('factoryName', e.target.value)} placeholder="e.g. Konkan Pulp Works" autoComplete="organization" />
        </Field>
        <Field id={id('name')} label="Contact name" error={errors.name}>
          <TextInput id={id('name')} value={draft.name} invalid={!!errors.name} onChange={(e) => set('name', e.target.value)} placeholder="Full name" autoComplete="name" />
        </Field>
        <Field id={id('gstNumber')} label="GST number" error={errors.gstNumber}>
          <TextInput id={id('gstNumber')} value={draft.gstNumber} invalid={!!errors.gstNumber} onChange={(e) => set('gstNumber', e.target.value.toUpperCase())} placeholder="37AAKFS1234L1Z5" maxLength={15} className="uppercase tracking-wider" />
        </Field>
      </FormSection>

      <FormSection title="Contact & address" icon={Phone} plain={plain}>
        <Field id={id('mobile')} label="Mobile number" error={errors.mobile}>
          <TextInput id={id('mobile')} type="tel" inputMode="tel" value={draft.mobile} invalid={!!errors.mobile} onChange={(e) => set('mobile', e.target.value)} placeholder="+91 98765 43210" autoComplete="tel" />
        </Field>
        <Field id={id('email')} label="Email address" optional error={errors.email}>
          <TextInput id={id('email')} type="email" inputMode="email" value={draft.email} invalid={!!errors.email} onChange={(e) => set('email', e.target.value)} placeholder="accounts@factory.in" autoComplete="email" />
        </Field>
        <Field id={id('factoryAddress')} label="Factory address" error={errors.factoryAddress} className="md:col-span-2">
          <TextArea id={id('factoryAddress')} value={draft.factoryAddress} invalid={!!errors.factoryAddress} onChange={(e) => set('factoryAddress', e.target.value)} placeholder="Plot, industrial area, city, state, PIN code" />
        </Field>
      </FormSection>

      <FormSection title="Bank details" icon={Landmark} plain={plain}>
        <Field id={id('bankName')} label="Bank name" error={errors.bankName}>
          <TextInput id={id('bankName')} value={draft.bankName} invalid={!!errors.bankName} onChange={(e) => set('bankName', e.target.value)} placeholder="e.g. Canara Bank" />
        </Field>
        <Field id={id('branch')} label="Branch" error={errors.branch}>
          <TextInput id={id('branch')} value={draft.branch} invalid={!!errors.branch} onChange={(e) => set('branch', e.target.value)} placeholder="e.g. Chittoor Main" />
        </Field>
        <Field id={id('accountNumber')} label="Account number" error={errors.accountNumber}>
          <TextInput id={id('accountNumber')} inputMode="numeric" autoComplete="off" value={draft.accountNumber} invalid={!!errors.accountNumber} onChange={(e) => set('accountNumber', e.target.value)} placeholder="e.g. 041220104455" className="tabular" />
        </Field>
        <Field id={id('ifsc')} label="IFSC code" error={errors.ifsc}>
          <TextInput id={id('ifsc')} autoComplete="off" spellCheck={false} maxLength={11} value={draft.ifsc} invalid={!!errors.ifsc} onChange={(e) => set('ifsc', e.target.value.toUpperCase())} placeholder="CNRB0000412" className="uppercase tracking-wider" />
        </Field>
      </FormSection>

      {plain ? <div className="flex flex-wrap justify-end gap-3 border-t border-gold/25 pt-5">{actions}</div> : <FormActionBar>{actions}</FormActionBar>}
    </form>
  );
}
