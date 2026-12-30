import { useState, type FormEvent } from 'react';
import { Landmark, Pencil, Plus, Save } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { bankDetails, useBankDetails, type BankDetails } from '../../../data/bank';
import { describeSaveError } from '../../../data/db';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { Field, TextInput } from '../../../components/ui/form';
import { DetailList, Panel } from '../../../components/ui/layout';
import { Sheet } from '../../../components/ui/Sheet';
import { useToast } from '../../../components/ui/Toast';

const FIELDS: [keyof BankDetails, string][] = [
  ['bankName', 'Bank name'],
  ['accountNo', 'Account number'],
  ['branch', 'Branch'],
  ['ifsc', 'IFSC code'],
];

const EMPTY: BankDetails = { bankName: '', accountNo: '', branch: '', ifsc: '' };

/** The company's account printed on tax invoices. Only the Super Admin changes it. */
export function BankDetailsPanel({ className }: { className?: string }) {
  const user = useUser();
  const toast = useToast();
  const saved = useBankDetails();
  const [draft, setDraft] = useState<BankDetails | null>(null);
  const [errors, setErrors] = useState<Partial<BankDetails>>({});
  const [saving, setSaving] = useState(false);
  const isOwner = user.role === 'super_admin';

  const open = () => {
    setDraft(saved ?? EMPTY);
    setErrors({});
  };

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!draft || saving) return;
    const next: BankDetails = {
      bankName: draft.bankName.trim(),
      accountNo: draft.accountNo.replace(/\s/g, ''),
      branch: draft.branch.trim(),
      ifsc: draft.ifsc.replace(/\s/g, '').toUpperCase(),
    };
    const found: Partial<BankDetails> = {};
    if (!next.bankName) found.bankName = 'Enter the bank name.';
    if (!/^\d{6,20}$/.test(next.accountNo)) found.accountNo = 'An account number has 6 to 20 digits.';
    if (!next.branch) found.branch = 'Enter the branch.';
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(next.ifsc)) found.ifsc = 'An IFSC code has 11 characters, like ABCD0123456.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      await bankDetails.save(next);
      toast({ title: 'Bank details saved', description: 'They print on every tax invoice.' });
      setDraft(null);
    } catch (err) {
      toast({ tone: 'error', title: 'Could not save', description: describeSaveError(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel title="Bank details on the invoice" icon={Landmark} className={className}>
      {saved ? (
        <DetailList items={FIELDS.map(([key, label]) => ({ label, value: saved[key] }))} />
      ) : (
        <p className="text-[14px] font-semibold text-ink-soft">
          Not added yet, so invoices print without them.{!isOwner && ' Ask the Super Admin to add them.'}
        </p>
      )}
      {isOwner && (
        <div className="mt-4 flex justify-end">
          <AamwalaButton size="sm" variant="gold" icon={saved ? <Pencil className="size-4" /> : <Plus className="size-4" />} onClick={open}>
            {saved ? 'Change' : 'Add bank details'}
          </AamwalaButton>
        </div>
      )}
      <Sheet
        open={!!draft}
        onClose={() => setDraft(null)}
        title="Company’s bank details"
        keepOpen
        footer={
          <>
            <AamwalaButton variant="ghost" onClick={() => setDraft(null)}>
              Cancel
            </AamwalaButton>
            <AamwalaButton variant="primary" loading={saving} icon={<Save className="size-[18px]" />} onClick={() => void submit()}>
              Save
            </AamwalaButton>
          </>
        }
      >
        {draft && (
          <form onSubmit={submit} noValidate className="space-y-5">
            {FIELDS.map(([key, label]) => (
              <Field key={key} id={`bank-${key}`} label={label} error={errors[key]}>
                <TextInput id={`bank-${key}`} value={draft[key]} invalid={!!errors[key]} maxLength={80} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
              </Field>
            ))}
            <button type="submit" className="sr-only" tabIndex={-1}>
              Save
            </button>
          </form>
        )}
      </Sheet>
    </Panel>
  );
}
