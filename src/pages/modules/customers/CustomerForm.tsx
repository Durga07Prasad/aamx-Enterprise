import { useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Building, CreditCard, Phone, Save, RotateCcw } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { authService } from '../../../auth/authService';
import { useCollection } from '../../../data/db';
import { customersRepo } from '../../../data/repos';
import { GUARANTOR_TYPES, type Customer, type GuarantorType } from '../../../data/types';
import { Field, ReadonlyValue, Segmented, SelectInput, TextArea, TextInput } from '../../../components/ui/form';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { useToast } from '../../../components/ui/Toast';
import { FormActionBar, FormSection } from '../shared';
import { focusFirstError, isEmail, isGST, isMobile, required, type Errors } from '../../../lib/validate';
import { parseAmount } from '../../../lib/format';
import { StorageFullError } from '../../../data/db';

interface Draft {
  companyName: string;
  name: string;
  mobile: string;
  email: string;
  billingAddress: string;
  gstNumber: string;
  creditLimit: string;
  guarantorType: GuarantorType | '';
  guarantorRef: string;
  active: boolean;
}

const EMPTY: Draft = {
  companyName: '',
  name: '',
  mobile: '',
  email: '',
  billingAddress: '',
  gstNumber: '',
  creditLimit: '',
  guarantorType: '',
  guarantorRef: '',
  active: true,
};

const ORDER: Array<keyof Draft> = ['companyName', 'name', 'mobile', 'email', 'billingAddress', 'gstNumber', 'creditLimit', 'guarantorType', 'guarantorRef'];

const toDraft = (c: Customer): Draft => ({
  companyName: c.companyName,
  name: c.name,
  mobile: c.mobile,
  email: c.email,
  billingAddress: c.billingAddress,
  gstNumber: c.gstNumber,
  creditLimit: String(c.creditLimit),
  guarantorType: c.guarantorType,
  guarantorRef: c.guarantorRef,
  active: c.active,
});

function validate(d: Draft): Errors<Draft> {
  const e: Errors<Draft> = {};
  if (!required(d.companyName)) e.companyName = 'Enter the company name.';
  if (!required(d.name)) e.name = 'Enter the customer’s name.';
  if (!required(d.mobile)) e.mobile = 'Enter a mobile number.';
  else if (!isMobile(d.mobile)) e.mobile = 'Enter a 10-digit Indian mobile number.';
  if (d.email && !isEmail(d.email)) e.email = 'Enter a valid email address, like name@company.in.';
  if (!required(d.billingAddress)) e.billingAddress = 'Enter the billing address.';
  if (d.gstNumber && !isGST(d.gstNumber)) e.gstNumber = 'A GSTIN has 15 characters, like 29AAFCF1122K1Z3.';
  const limit = parseAmount(d.creditLimit);
  if (!required(d.creditLimit)) e.creditLimit = 'Enter a credit limit (0 if none).';
  else if (!Number.isFinite(limit) || limit < 0) e.creditLimit = 'Credit limit must be a number of 0 or more.';
  if (!d.guarantorType) e.guarantorType = 'Choose who guarantees this customer.';
  if (d.guarantorType === 'Company staff' && !d.guarantorRef) e.guarantorRef = 'Choose the staff member.';
  if (d.guarantorType === 'Other customer' && !d.guarantorRef) e.guarantorRef = 'Choose the guaranteeing customer.';
  return e;
}

interface CustomerFormProps {
  /** Edit this customer; omit to create a new one. */
  initial?: Customer;
  /** Inside a sheet the sections are rendered without panels. */
  plain?: boolean;
  onSaved?: (c: Customer) => void;
  onCancel?: () => void;
}

export function CustomerForm({ initial, plain, onSaved, onCancel }: CustomerFormProps) {
  const user = useUser();
  const toast = useToast();
  const customers = useCollection(customersRepo);
  const staff = useMemo(() => authService.listStaff(), []);
  const [draft, setDraft] = useState<Draft>(() => (initial ? toDraft(initial) : EMPTY));
  const [errors, setErrors] = useState<Errors<Draft>>({});
  const [saving, setSaving] = useState(false);
  const prefix = initial ? `edit-${initial.id}` : 'cust';
  const nextId = initial?.id ?? customersRepo.peekNextId();

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const found = validate(draft);
    setErrors(found);
    if (Object.keys(found).length) {
      focusFirstError(prefix, found, ORDER);
      return;
    }
    setSaving(true);
    const data = {
      companyName: draft.companyName.trim(),
      name: draft.name.trim(),
      mobile: draft.mobile.trim(),
      email: draft.email.trim(),
      billingAddress: draft.billingAddress.trim(),
      gstNumber: draft.gstNumber.trim().toUpperCase(),
      creditLimit: parseAmount(draft.creditLimit),
      guarantorType: draft.guarantorType as GuarantorType,
      guarantorRef: draft.guarantorType === 'Company' ? '' : draft.guarantorRef,
      active: draft.active,
    };
    try {
      const saved = initial
        ? customersRepo.update(initial.id, data)
        : customersRepo.create({ ...data, createdBy: user.employeeId });
      toast({
        title: initial ? `Customer ${saved.id} updated` : `Customer ${saved.id} created`,
        description: saved.companyName,
      });
      if (!initial) {
        setDraft(EMPTY);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      onSaved?.(saved);
    } catch (err) {
      toast({ tone: 'error', title: 'Could not save', description: err instanceof StorageFullError ? err.message : 'Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const id = (k: keyof Draft) => `${prefix}-${k}`;
  const otherCustomers = customers.filter((c) => c.id !== initial?.id);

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
        {initial ? 'Save changes' : 'Save customer'}
      </AamwalaButton>
    </>
  );

  return (
    <form onSubmit={onSubmit} noValidate>
      <FormSection title="Customer identity" icon={Building} description="Who the customer is" plain={plain}>
        <Field id={`${prefix}-cid`} label="Customer ID" hint={initial ? undefined : 'Generated automatically.'}>
          <ReadonlyValue id={`${prefix}-cid`} value={nextId} emphasis />
        </Field>
        <Field id={id('companyName')} label="Company name" error={errors.companyName}>
          <TextInput id={id('companyName')} value={draft.companyName} invalid={!!errors.companyName} autoComplete="organization" onChange={(e) => set('companyName', e.target.value)} placeholder="e.g. Fresh Basket Retail" />
        </Field>
        <Field id={id('name')} label="Customer name" error={errors.name}>
          <TextInput id={id('name')} value={draft.name} invalid={!!errors.name} autoComplete="name" onChange={(e) => set('name', e.target.value)} placeholder="Full name" />
        </Field>
        {initial && (
          <Field id={id('active')} label="Status">
            <div>
              <Segmented
                id={id('active')}
                label="Customer status"
                value={draft.active ? 'active' : 'inactive'}
                onChange={(v) => set('active', v === 'active')}
                options={[
                  { value: 'active', label: 'Active' },
                  { value: 'inactive', label: 'Inactive', tone: '#5C4632' },
                ]}
              />
            </div>
          </Field>
        )}
      </FormSection>

      <FormSection title="Contact" icon={Phone} description="How to reach them and where to bill" plain={plain}>
        <Field id={id('mobile')} label="Mobile number" error={errors.mobile}>
          <TextInput id={id('mobile')} type="tel" inputMode="tel" autoComplete="tel" value={draft.mobile} invalid={!!errors.mobile} onChange={(e) => set('mobile', e.target.value)} placeholder="+91 98765 43210" />
        </Field>
        <Field id={id('email')} label="Email address" optional error={errors.email}>
          <TextInput id={id('email')} type="email" inputMode="email" autoComplete="email" value={draft.email} invalid={!!errors.email} onChange={(e) => set('email', e.target.value)} placeholder="name@company.in" />
        </Field>
        <Field id={id('billingAddress')} label="Billing address" error={errors.billingAddress} className="md:col-span-2 sm:col-span-2">
          <TextArea id={id('billingAddress')} value={draft.billingAddress} invalid={!!errors.billingAddress} autoComplete="street-address" onChange={(e) => set('billingAddress', e.target.value)} placeholder="Street, area, city, PIN code" />
        </Field>
      </FormSection>

      <FormSection title="Credit & guarantee" icon={CreditCard} description="Tax details, credit and who stands behind it" plain={plain}>
        <Field id={id('gstNumber')} label="GST number" optional hint="Only if the customer is GST-registered." error={errors.gstNumber}>
          <TextInput id={id('gstNumber')} value={draft.gstNumber} invalid={!!errors.gstNumber} hasHint onChange={(e) => set('gstNumber', e.target.value.toUpperCase())} placeholder="29AAFCF1122K1Z3" maxLength={15} className="uppercase tracking-wider" />
        </Field>
        <Field id={id('creditLimit')} label="Credit limit" error={errors.creditLimit}>
          <TextInput id={id('creditLimit')} inputMode="decimal" prefix="₹" value={draft.creditLimit} invalid={!!errors.creditLimit} onChange={(e) => set('creditLimit', e.target.value)} placeholder="0" className="tabular" />
        </Field>
        <Field id={id('guarantorType')} label="Guarantor" error={errors.guarantorType}>
          <SelectInput
            id={id('guarantorType')}
            value={draft.guarantorType}
            invalid={!!errors.guarantorType}
            placeholder="Choose a guarantor"
            options={[...GUARANTOR_TYPES]}
            onChange={(e) => {
              set('guarantorType', e.target.value as GuarantorType);
              set('guarantorRef', '');
            }}
          />
        </Field>
        <AnimatePresence mode="popLayout" initial={false}>
          {draft.guarantorType === 'Company staff' && (
            <motion.div key="staff" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <Field id={id('guarantorRef')} label="Staff member" error={errors.guarantorRef}>
                <SelectInput
                  id={id('guarantorRef')}
                  value={draft.guarantorRef}
                  invalid={!!errors.guarantorRef}
                  placeholder="Choose staff"
                  options={staff.map((s) => ({ value: s.name, label: `${s.name} (${s.employeeId})` }))}
                  onChange={(e) => set('guarantorRef', e.target.value)}
                />
              </Field>
            </motion.div>
          )}
          {draft.guarantorType === 'Other customer' && (
            <motion.div key="cust" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <Field id={id('guarantorRef')} label="Guaranteeing customer" error={errors.guarantorRef}>
                <SelectInput
                  id={id('guarantorRef')}
                  value={draft.guarantorRef}
                  invalid={!!errors.guarantorRef}
                  placeholder={otherCustomers.length ? 'Choose a customer' : 'No other customers yet'}
                  options={otherCustomers.map((c) => ({ value: c.id, label: `${c.companyName} (${c.id})` }))}
                  onChange={(e) => set('guarantorRef', e.target.value)}
                />
              </Field>
            </motion.div>
          )}
        </AnimatePresence>
      </FormSection>

      {plain ? (
        <div className="flex flex-wrap justify-end gap-3 border-t border-gold/25 pt-5">{actions}</div>
      ) : (
        <FormActionBar note="Fields marked (optional) can be left empty.">{actions}</FormActionBar>
      )}
    </form>
  );
}
