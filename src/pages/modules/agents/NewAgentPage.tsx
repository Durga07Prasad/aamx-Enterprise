import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Factory, Landmark, Phone, RotateCcw, Save } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { StorageFullError, useCollection } from '../../../data/db';
import { agentsRepo } from '../../../data/repos';
import { Field, ReadonlyValue, TextArea, TextInput } from '../../../components/ui/form';
import { IdChip, PageHeader } from '../../../components/ui/layout';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { useToast } from '../../../components/ui/Toast';
import { focusFirstError, isEmail, isGST, isMobile, required, type Errors } from '../../../lib/validate';
import { stagger } from '../../../lib/motion';
import { FormActionBar, FormSection, moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';

interface Draft {
  factoryName: string;
  name: string;
  mobile: string;
  email: string;
  factoryAddress: string;
  gstNumber: string;
  bankDetails: string;
}

const EMPTY: Draft = { factoryName: '', name: '', mobile: '', email: '', factoryAddress: '', gstNumber: '', bankDetails: '' };
const ORDER: Array<keyof Draft> = ['factoryName', 'name', 'mobile', 'email', 'factoryAddress', 'gstNumber', 'bankDetails'];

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
  if (!required(d.bankDetails)) e.bankDetails = 'Enter the bank name, account number and IFSC.';
  return e;
}

export default function NewAgentPage({ mod }: ModuleProps) {
  const user = useUser();
  const toast = useToast();
  useCollection(agentsRepo);
  const nextId = agentsRepo.peekNextId();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Errors<Draft>>({});
  const [saving, setSaving] = useState(false);

  const id = (k: keyof Draft) => `agent-${k}`;
  const set = (key: keyof Draft, value: string) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const found = validate(draft);
    setErrors(found);
    if (Object.keys(found).length) return focusFirstError('agent', found, ORDER);
    setSaving(true);
    try {
      const saved = agentsRepo.create({
        factoryName: draft.factoryName.trim(),
        name: draft.name.trim(),
        mobile: draft.mobile.trim(),
        email: draft.email.trim(),
        factoryAddress: draft.factoryAddress.trim(),
        gstNumber: draft.gstNumber.trim().toUpperCase(),
        bankDetails: draft.bankDetails.trim(),
        createdBy: user.employeeId,
      });
      toast({ title: `Agent ${saved.id} created`, description: `${saved.factoryName} is now in the purchase and voucher lists.` });
      setDraft(EMPTY);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      toast({ tone: 'error', title: 'Could not save', description: err instanceof StorageFullError ? err.message : 'Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div variants={stagger(0.07)} initial="hidden" animate="show">
      <PageHeader
        crumbs={moduleCrumbs(user.role, mod)}
        title="New Agent"
        description="Register a factory you buy from. Its name will appear in purchase entries and factory payment vouchers."
        aside={
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div key={nextId} initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
              <IdChip label="Next agent ID" value={nextId} />
            </motion.div>
          </AnimatePresence>
        }
      />

      <form onSubmit={onSubmit} noValidate>
        <FormSection title="Factory" icon={Factory} description="The factory and the person you deal with">
          <Field id="agent-aid" label="Agent ID" hint="Generated automatically.">
            <ReadonlyValue id="agent-aid" value={nextId} emphasis />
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

        <FormSection title="Contact & address" icon={Phone} description="How to reach the factory">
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

        <FormSection title="Bank details" icon={Landmark} description="Where factory payments are sent">
          <Field id={id('bankDetails')} label="Bank details" error={errors.bankDetails} hint="Bank and branch, account number, IFSC — one per line." className="md:col-span-2">
            <TextArea id={id('bankDetails')} rows={4} value={draft.bankDetails} invalid={!!errors.bankDetails} onChange={(e) => set('bankDetails', e.target.value)} placeholder={'Canara Bank, Chittoor Main\nA/c 0412 2010 4455\nIFSC CNRB0000412'} />
          </Field>
        </FormSection>

        <FormActionBar note="Fields marked (optional) can be left empty.">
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
          <AamwalaButton type="submit" variant="primary" loading={saving} icon={<Save className="size-[18px]" />}>
            Save agent
          </AamwalaButton>
        </FormActionBar>
      </form>
    </motion.div>
  );
}
