import { UserPlus } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { useCollection } from '../../../data/db';
import { agentsRepo, purchasesRepo, vouchersRepo } from '../../../data/repos';
import { EmptyState } from '../../../components/ui/layout';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { formatINR } from '../../../lib/format';
import { agentAccount, agentStatement } from '../../../lib/ledger';
import { modulePath } from '../../../lib/modules';
import { LedgerView, type Account } from '../ledger/LedgerView';
import { moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';

export default function AgentLedgerPage({ mod }: ModuleProps) {
  const user = useUser();
  // Live: a new agent, purchase or factory voucher shows here at once.
  const agents = useCollection(agentsRepo);
  const purchases = useCollection(purchasesRepo);
  const vouchers = useCollection(vouchersRepo);

  const ledgers = [...agents].sort((a, b) => a.id.localeCompare(b.id)).map((a) => ({ a, account: agentAccount(a.id, purchases, vouchers) }));

  const accounts: Account[] = ledgers.map(({ a, account }) => ({
    id: a.id,
    name: a.factoryName,
    contact: `${a.name} · ${a.mobile}`,
    figures: [account.credit, account.debit, account.balance],
    details: [
      { label: 'Contact person', value: a.name },
      { label: 'Mobile number', value: a.mobile },
      { label: 'Email', value: a.email },
      { label: 'GST number', value: a.gstNumber },
      { label: 'Factory address', value: a.factoryAddress },
      { label: 'Bank details', value: a.bankDetails, private: true },
    ],
    lines: agentStatement(a.id, purchases),
  }));

  const total = (key: 'credit' | 'balance') => ledgers.reduce((s, x) => s + x.account[key], 0);
  const add = (
    <AamwalaButton to={modulePath('new-agent')} variant="primary" icon={<UserPlus className="size-[18px]" />}>
      New agent
    </AamwalaButton>
  );

  return (
    <LedgerView
      title="Agent Ledger"
      crumbs={moduleCrumbs(user.role, mod)}
      aside={add}
      kind="agent"
      stats={[
        { label: 'Agents', value: String(agents.length) },
        { label: 'Total purchases', value: formatINR(total('credit')), tone: 'leaf' },
        { label: 'Balance to pay', value: formatINR(total('balance')), tone: total('balance') > 0 ? 'ember' : undefined },
      ]}
      columns={['Purchases', 'Paid', 'Balance']}
      accounts={accounts}
      totalWords="Total purchases from the factory"
      empty={<EmptyState title="No agents yet" action={add} />}
    />
  );
}
