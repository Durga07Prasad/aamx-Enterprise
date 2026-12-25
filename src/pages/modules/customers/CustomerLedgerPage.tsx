import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BookUser, Info, Search, UserPlus } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { useCollection } from '../../../data/db';
import { customersRepo, invoicesRepo } from '../../../data/repos';
import type { Customer } from '../../../data/types';
import { DetailList, EmptyState, PageHeader, Panel, StatusPill } from '../../../components/ui/layout';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { Sheet } from '../../../components/ui/Sheet';
import { formatDate, formatINR } from '../../../lib/format';
import { customerLedger } from '../../../lib/ledger';
import { modulePath } from '../../../lib/modules';
import { ease, fadeUp, stagger } from '../../../lib/motion';
import { cn } from '../../../lib/cn';
import { moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';

/** Active customers first, then inactive; each group in ID order. */
const byStatusThenId = (a: Customer, b: Customer) => Number(b.active) - Number(a.active) || a.id.localeCompare(b.id);

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'leaf' | 'ember' }) {
  return (
    <div className="rounded-2xl border border-gold/30 bg-white/60 px-4 py-3">
      <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-ink-soft">{label}</p>
      <p
        className={cn(
          'mt-1 font-display text-[22px] font-semibold tabular',
          tone === 'leaf' ? 'text-leaf' : tone === 'ember' ? 'text-ember' : 'text-ink',
        )}
      >
        {value}
      </p>
    </div>
  );
}

export default function CustomerLedgerPage({ mod }: ModuleProps) {
  const user = useUser();
  // Live: a customer saved in New Customer (or edited in Customer Database) shows here at once.
  const customers = useCollection(customersRepo);
  // Live: each invoice saved in New Invoice is posted here as a debit.
  const invoices = useCollection(invoicesRepo);
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const ledgers = useMemo(
    () => [...customers].sort(byStatusThenId).map((c) => ({ customer: c, ledger: customerLedger(c, invoices) })),
    [customers, invoices],
  );

  const q = query.trim().toLowerCase();
  const rows = q
    ? ledgers.filter(({ customer: c }) => [c.id, c.companyName, c.name, c.mobile].some((v) => v.toLowerCase().includes(q)))
    : ledgers;

  const totals = ledgers.reduce(
    (t, { customer, ledger }) => ({
      outstanding: t.outstanding + ledger.outstanding,
      limit: t.limit + (customer.active ? customer.creditLimit : 0),
    }),
    { outstanding: 0, limit: 0 },
  );

  const open = ledgers.find((l) => l.customer.id === openId) ?? null;

  return (
    <motion.div variants={stagger(0.07)} initial="hidden" animate="show">
      <PageHeader
        crumbs={moduleCrumbs(user.role, mod)}
        title="Customer Ledger"
        description="Running balance for every customer in the customer database. Open a customer to see their statement."
        aside={
          <AamwalaButton to={modulePath('new-customer')} variant="primary" icon={<UserPlus className="size-[18px]" />}>
            New customer
          </AamwalaButton>
        }
      />

      <motion.div variants={fadeUp} className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Customers" value={String(customers.length)} />
        <Stat label="Total outstanding" value={formatINR(totals.outstanding)} tone={totals.outstanding > 0 ? 'ember' : undefined} />
        <Stat label="Credit extended (active)" value={formatINR(totals.limit)} tone="leaf" />
      </motion.div>

      <motion.p
        variants={fadeUp}
        className="mb-5 flex items-start gap-2.5 rounded-2xl border border-gold/35 bg-ivory/80 px-4 py-3 text-[13px] font-semibold text-ink-soft"
      >
        <Info aria-hidden="true" className="mt-px size-4 shrink-0 text-gold-deep" />
        Every invoice made in New Invoice is added to the customer’s balance. Payments received will be taken off it
        once the Receipt Entry module is live.
      </motion.p>

      <motion.div variants={fadeUp} className="mb-5 relative w-full sm:max-w-sm">
        <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-gold-deep" />
        <label htmlFor="ledger-search" className="sr-only">
          Search customers
        </label>
        <input
          id="ledger-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by ID, company or name"
          className="h-12 w-full rounded-full border border-[#E6D6B4] bg-white/80 pl-11 pr-4 text-[15px] font-medium text-ink outline-none transition placeholder:text-ink-soft/60 hover:border-gold/70 focus:border-gold focus:shadow-[0_0_0_4px_rgba(201,162,75,.26)]"
        />
      </motion.div>

      <Panel bodyClassName="p-2 sm:p-3">
        <div className="hidden grid-cols-[120px_minmax(0,1fr)_130px_130px_130px_110px] gap-4 px-4 pb-2 pt-2 text-[11.5px] font-extrabold uppercase tracking-[0.14em] text-ink-soft lg:grid">
          <span>Customer ID</span>
          <span>Company</span>
          <span className="text-right">Credit limit</span>
          <span className="text-right">Outstanding</span>
          <span className="text-right">Available</span>
          <span className="text-right">Statement</span>
        </div>
        {rows.length === 0 ? (
          <EmptyState
            title={q ? 'No matching customers' : 'No customers yet'}
            body={q ? `Nothing matches “${query}”.` : 'Customers you add in New Customer appear here with their balance.'}
            action={
              !q && (
                <AamwalaButton to={modulePath('new-customer')} variant="primary" icon={<UserPlus className="size-4" />}>
                  Add a customer
                </AamwalaButton>
              )
            }
          />
        ) : (
          <ul>
            <AnimatePresence initial={false}>
              {rows.map(({ customer: c, ledger }) => (
                <motion.li
                  key={c.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -24 }}
                  transition={{ duration: 0.4, ease }}
                  className="grid grid-cols-2 items-center gap-x-4 gap-y-2 rounded-2xl border border-transparent px-4 py-3.5 transition-colors hover:border-gold/25 hover:bg-white/60 lg:grid-cols-[120px_minmax(0,1fr)_130px_130px_130px_110px]"
                >
                  <span className="font-display text-[16px] font-semibold tabular text-leaf">{c.id}</span>
                  <div className="order-last col-span-2 min-w-0 lg:order-none lg:col-span-1">
                    <p className={cn('truncate text-[15px] font-bold', c.active ? 'text-ink' : 'text-ink-soft')}>
                      {c.companyName}
                      {!c.active && <span className="ml-2 align-middle"><StatusPill tone="grey">Inactive</StatusPill></span>}
                    </p>
                    <p className="truncate text-[12.5px] font-semibold text-ink-soft">
                      {c.name} · {c.mobile}
                    </p>
                  </div>
                  <span className="hidden text-right text-[14px] font-semibold tabular text-ink lg:block">{formatINR(c.creditLimit)}</span>
                  <span
                    className={cn(
                      'hidden text-right text-[14px] font-bold tabular lg:block',
                      ledger.outstanding > 0 ? 'text-ember' : 'text-ink',
                    )}
                  >
                    {formatINR(ledger.outstanding)}
                  </span>
                  <span className="hidden text-right text-[14px] font-semibold tabular text-leaf lg:block">{formatINR(ledger.available)}</span>
                  <div className="flex justify-end">
                    <AamwalaButton size="sm" variant="ghost" icon={<BookUser className="size-4" />} onClick={() => setOpenId(c.id)}>
                      Open
                    </AamwalaButton>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </Panel>

      <Sheet
        open={!!open}
        onClose={() => setOpenId(null)}
        size="lg"
        title={open?.customer.companyName ?? ''}
        subtitle={open && <span className="font-semibold">{open.customer.id} · Customer ledger</span>}
        footer={
          <AamwalaButton variant="ghost" onClick={() => setOpenId(null)}>
            Close
          </AamwalaButton>
        }
      >
        {open && (
          <>
            <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Stat label="Credit limit" value={formatINR(open.customer.creditLimit)} />
              <Stat label="Outstanding" value={formatINR(open.ledger.outstanding)} tone={open.ledger.outstanding > 0 ? 'ember' : undefined} />
              <Stat label="Available credit" value={formatINR(open.ledger.available)} tone="leaf" />
            </div>

            <DetailList
              items={[
                { label: 'Customer name', value: open.customer.name },
                { label: 'Mobile number', value: open.customer.mobile },
                { label: 'GST number', value: open.customer.gstNumber },
                { label: 'Status', value: open.customer.active ? 'Active' : 'Inactive' },
                { label: 'Billing address', value: open.customer.billingAddress, wide: true },
              ]}
            />

            <h3 className="mb-3 mt-7 flex items-center gap-2 text-[12px] font-extrabold uppercase tracking-[0.18em] text-gold-deep">
              <span aria-hidden="true" className="h-px w-5 bg-gold" />
              Statement
            </h3>
            <div className="overflow-x-auto rounded-2xl border border-gold/30 bg-white/60">
              <table className="w-full min-w-[560px] text-left text-[13.5px]">
                <thead>
                  <tr className="border-b border-gold/25 text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink-soft">
                    <th scope="col" className="px-4 py-2.5">Date</th>
                    <th scope="col" className="px-4 py-2.5">Particulars</th>
                    <th scope="col" className="px-4 py-2.5 text-right">Debit</th>
                    <th scope="col" className="px-4 py-2.5 text-right">Credit</th>
                    <th scope="col" className="px-4 py-2.5 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {open.ledger.entries.map((e) => (
                    <tr key={e.key} className="border-b border-gold/15 last:border-0">
                      <td className="whitespace-nowrap px-4 py-3 font-semibold tabular text-ink">{formatDate(e.date)}</td>
                      <td className="px-4 py-3 font-semibold text-ink">
                        {e.particulars}
                        {e.ref && <span className="ml-1.5 text-[12px] text-ink-soft">{e.ref}</span>}
                      </td>
                      <td className="px-4 py-3 text-right tabular text-ink">{e.debit ? formatINR(e.debit) : '—'}</td>
                      <td className="px-4 py-3 text-right tabular text-ink">{e.credit ? formatINR(e.credit) : '—'}</td>
                      <td className="px-4 py-3 text-right font-bold tabular text-ink">{formatINR(e.balance)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-gold/30 bg-ivory/70 font-bold">
                    <td className="px-4 py-3 text-ink" colSpan={2}>Closing balance</td>
                    <td className="px-4 py-3 text-right tabular text-ink">{formatINR(open.ledger.totalDebit)}</td>
                    <td className="px-4 py-3 text-right tabular text-ink">{formatINR(open.ledger.totalCredit)}</td>
                    <td className="px-4 py-3 text-right tabular text-ink">{formatINR(open.ledger.outstanding)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}
      </Sheet>
    </motion.div>
  );
}
