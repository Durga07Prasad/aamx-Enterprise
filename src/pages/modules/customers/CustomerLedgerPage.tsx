import { useMemo } from 'react';
import { UserPlus } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { useCollection } from '../../../data/db';
import { customersRepo, invoicesRepo, receiptsRepo } from '../../../data/repos';
import type { Customer } from '../../../data/types';
import { EmptyState } from '../../../components/ui/layout';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { formatINR } from '../../../lib/format';
import { customerLedger, customerStatement } from '../../../lib/ledger';
import { modulePath } from '../../../lib/modules';
import { guarantorText } from '../../../lib/reports';
import { LedgerView, type Account } from '../ledger/LedgerView';
import { moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';

/** Active customers first, then inactive; each group in ID order. */
const byStatusThenId = (a: Customer, b: Customer) => Number(b.active) - Number(a.active) || a.id.localeCompare(b.id);

export default function CustomerLedgerPage({ mod }: ModuleProps) {
  const user = useUser();
  // Live: a new customer, invoice or receipt shows here at once.
  const customers = useCollection(customersRepo);
  const invoices = useCollection(invoicesRepo);
  const receipts = useCollection(receiptsRepo);

  const ledgers = useMemo(
    () => [...customers].sort(byStatusThenId).map((c) => ({ c, ledger: customerLedger(c, invoices, receipts) })),
    [customers, invoices, receipts],
  );

  const accounts: Account[] = ledgers.map(({ c, ledger }) => ({
    id: c.id,
    name: c.companyName,
    contact: `${c.name} · ${c.mobile}`,
    inactive: !c.active,
    figures: [c.creditLimit, ledger.outstanding, ledger.available],
    details: [
      { label: 'Contact person', value: c.name },
      { label: 'Mobile number', value: c.mobile },
      { label: 'Email', value: c.email },
      { label: 'GST number', value: c.gstNumber },
      { label: 'Billing address', value: c.billingAddress },
      { label: 'Credit limit', value: formatINR(c.creditLimit), private: true },
      { label: 'Available credit', value: formatINR(ledger.available), private: true },
      { label: 'Guarantor', value: guarantorText(c, customers), private: true },
      { label: 'Status', value: c.active ? 'Active' : 'Inactive', private: true },
    ],
    lines: customerStatement(c.id, invoices),
  }));

  const outstanding = ledgers.reduce((s, { ledger }) => s + ledger.outstanding, 0);
  const limit = ledgers.reduce((s, { c }) => s + (c.active ? c.creditLimit : 0), 0);
  const add = (
    <AamwalaButton to={modulePath('new-customer')} variant="primary" icon={<UserPlus className="size-[18px]" />}>
      New customer
    </AamwalaButton>
  );

  return (
    <LedgerView
      title="Customer Ledger"
      crumbs={moduleCrumbs(user.role, mod)}
      aside={add}
      kind="customer"
      stats={[
        { label: 'Customers', value: String(customers.length) },
        { label: 'Total outstanding', value: formatINR(outstanding), tone: outstanding > 0 ? 'ember' : undefined },
        { label: 'Credit extended (active)', value: formatINR(limit), tone: 'leaf' },
      ]}
      columns={['Credit limit', 'Outstanding', 'Available']}
      accounts={accounts}
      totalWords="Total sales to the customer"
      empty={<EmptyState title="No customers yet" action={add} />}
    />
  );
}
