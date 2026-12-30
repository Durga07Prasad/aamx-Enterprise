import { useEffect, useState, type FormEvent } from 'react';
import { BadgeCheck, Send, X } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { rejectCredit, sellOnCredit, sellPaid } from '../../../data/conversions';
import { describeSaveError, useCollection } from '../../../data/db';
import { customersRepo, invoicesRepo, receiptsRepo } from '../../../data/repos';
import type { Invoice } from '../../../data/types';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { Field, Segmented, TextInput } from '../../../components/ui/form';
import { DetailList } from '../../../components/ui/layout';
import { Sheet } from '../../../components/ui/Sheet';
import { useToast } from '../../../components/ui/Toast';
import { formatINR } from '../../../lib/format';
import { customerLedger } from '../../../lib/ledger';

export type SaleMode = 'payment' | 'credit';

interface Props {
  /** The proforma being sold; null keeps the sheet closed. */
  record: Invoice | null;
  start?: SaleMode;
  onClose: () => void;
}

/** Turns a proforma into a sale invoice: paid now, or on credit with the Super Admin's approval. */
export function ConvertSheet({ record, start = 'payment', onClose }: Props) {
  const user = useUser();
  const toast = useToast();
  const customers = useCollection(customersRepo);
  const invoices = useCollection(invoicesRepo);
  const receipts = useCollection(receiptsRepo);
  const [mode, setMode] = useState<SaleMode>(start);
  const [utr, setUtr] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState<'go' | 'reject' | null>(null);
  const isOwner = user.role === 'super_admin';

  useEffect(() => {
    setMode(start);
    setUtr('');
    setError(undefined);
  }, [record?.id, start]);

  const customer = customers.find((c) => c.id === record?.customerId);
  const owed = customer ? customerLedger(customer, invoices, receipts).outstanding : 0;
  const after = owed + (record?.total ?? 0);
  const waiting = record?.creditStatus === 'pending';
  const asked = mode === 'credit' && waiting && !isOwner;

  const run = async (what: 'go' | 'reject', work: () => Promise<void>) => {
    setBusy(what);
    try {
      await work();
      onClose();
    } catch (err) {
      toast({ tone: 'error', title: 'Could not do that', description: describeSaveError(err) });
    } finally {
      setBusy(null);
    }
  };

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (!record || busy || asked) return;
    if (mode === 'payment') {
      const number = utr.replace(/\s/g, '');
      if (!/^[A-Za-z0-9]{6,30}$/.test(number)) {
        setError('Enter the UTR number (6 to 30 letters or digits).');
        document.getElementById('convert-utr')?.focus();
        return;
      }
      void run('go', async () => {
        const id = await sellPaid(record.id, number);
        toast({ title: `Sales invoice ${id} generated`, description: `Paid · UTR ${number} · now in Sales Management` });
      });
    } else {
      void run('go', async () => {
        const id = await sellOnCredit(record.id);
        toast(
          id
            ? { title: `Sales invoice ${id} generated`, description: 'On credit · now in Sales Management' }
            : { title: 'Sent to the Super Admin', description: `The invoice for ${record.id} is made once they approve it.`, tone: 'info' },
        );
      });
    }
  };

  return (
    <Sheet
      open={!!record}
      onClose={onClose}
      title="Convert to sales invoice"
      subtitle={record && <span className="font-semibold">{`${record.id} · ${record.billTo.companyName}`}</span>}
      footer={
        record && (
          <>
            <AamwalaButton variant="ghost" onClick={onClose}>
              Cancel
            </AamwalaButton>
            {isOwner && waiting && (
              <AamwalaButton
                variant="danger"
                icon={<X className="size-4" />}
                loading={busy === 'reject'}
                onClick={() =>
                  run('reject', async () => {
                    await rejectCredit(record.id);
                    toast({ title: `Credit request for ${record.id} rejected`, tone: 'info' });
                  })
                }
              >
                Reject
              </AamwalaButton>
            )}
            <AamwalaButton
              variant="primary"
              icon={mode === 'credit' && !isOwner ? <Send className="size-4" /> : <BadgeCheck className="size-[18px]" />}
              loading={busy === 'go'}
              disabled={asked}
              onClick={() => submit()}
            >
              {mode === 'payment' ? 'Generate sales invoice' : isOwner ? 'Approve and generate invoice' : asked ? 'Waiting for approval' : 'Send for approval'}
            </AamwalaButton>
          </>
        )
      }
    >
      {record && (
        <form onSubmit={submit} noValidate className="space-y-5">
          <Segmented
            id="convert-mode"
            label="How is it being sold?"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'payment', label: 'Payment' },
              { value: 'credit', label: 'Credit' },
            ]}
          />

          {mode === 'payment' ? (
            <>
              <DetailList items={[{ label: 'Amount received', value: formatINR(record.total), wide: true }]} />
              <Field id="convert-utr" label="UTR number" error={error}>
                <TextInput
                  id="convert-utr"
                  value={utr}
                  invalid={!!error}
                  maxLength={36}
                  onChange={(e) => {
                    setUtr(e.target.value);
                    setError(undefined);
                  }}
                  placeholder="From the payment"
                  className="tabular"
                />
              </Field>
            </>
          ) : (
            <>
              <DetailList
                items={[
                  { label: 'This invoice', value: formatINR(record.total) },
                  { label: 'Owed now', value: formatINR(owed) },
                  { label: 'Owed after this', value: formatINR(after) },
                  { label: 'Credit limit', value: formatINR(customer?.creditLimit ?? 0) },
                ]}
              />
              {customer && after > customer.creditLimit && (
                <p className="rounded-2xl border border-flame/30 bg-[#FFF1E8] px-4 py-3 text-[13.5px] font-bold text-ember">
                  This takes {customer.companyName} {formatINR(after - customer.creditLimit)} over their credit limit.
                </p>
              )}
              {!isOwner && (
                <p className="text-[13.5px] font-semibold text-ink-soft">The sales invoice is made only after the Super Admin approves it.</p>
              )}
            </>
          )}
        </form>
      )}
    </Sheet>
  );
}
