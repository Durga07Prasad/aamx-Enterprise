import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { motion } from 'motion/react';
import { ArrowLeft, BookUser, Printer, Search } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { EmptyState, PageHeader, Panel, StatusPill, type Crumb } from '../../../components/ui/layout';
import { usePrint } from '../../../components/ui/Print';
import { cn } from '../../../lib/cn';
import { formatDate, formatINR, todayISODate } from '../../../lib/format';
import type { StatementLine } from '../../../lib/ledger';
import { fadeUp, stagger } from '../../../lib/motion';
import { LedgerDocument } from './LedgerDocument';

/*
 * The customer and agent ledgers. A list of accounts; "Open" splits the page,
 * with the party's details on the smaller side and the statement on the bigger.
 */

export interface Account {
  id: string;
  name: string;
  /** Contact person and mobile. */
  contact: string;
  inactive?: boolean;
  /** The three figures shown in the list, in the order of `columns`. */
  figures: [number, number, number];
  /** `private` ones show on screen only, never on the printed ledger. */
  details: { label: string; value: string; private?: boolean }[];
  lines: StatementLine[];
}

interface Props {
  title: string;
  crumbs: Crumb[];
  aside?: ReactNode;
  /** "customer" or "agent". */
  kind: string;
  stats: { label: string; value: string; tone?: 'leaf' | 'ember' }[];
  columns: [string, string, string];
  accounts: Account[];
  /** What the statement's total is, e.g. money received. */
  totalWords: string;
  empty: ReactNode;
}

const sum = (lines: StatementLine[], key: 'debit' | 'credit') => Math.round(lines.reduce((s, l) => s + l[key], 0) * 100) / 100;
const HEAD = 'px-4 py-3 text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink-soft';

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'leaf' | 'ember' }) {
  return (
    <div className="rounded-2xl border border-gold/30 bg-white/60 px-4 py-3">
      <p className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-ink-soft">{label}</p>
      <p className={cn('mt-1 font-display text-[22px] font-semibold tabular', tone === 'leaf' ? 'text-leaf' : tone === 'ember' ? 'text-ember' : 'text-ink')}>{value}</p>
    </div>
  );
}

export function LedgerView({ title, crumbs, aside, kind, stats, columns, accounts, totalWords, empty }: Props) {
  const user = useUser();
  const { print, portal } = usePrint();
  // the open account is in the address, so the Back button returns to the list
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');

  const open = accounts.find((a) => a.id === params.get('open'));
  const q = query.trim().toLowerCase();
  const rows = q ? accounts.filter((a) => [a.id, a.name, a.contact].some((v) => v.toLowerCase().includes(q))) : accounts;

  if (open) {
    // from the lines shown, and nothing else
    const balance = Math.abs(Math.round((sum(open.lines, 'credit') - sum(open.lines, 'debit')) * 100) / 100);
    return (
      <motion.div key={open.id} variants={stagger(0.07)} initial="hidden" animate="show">
        <PageHeader
          crumbs={crumbs}
          title={title}
          aside={
            <AamwalaButton variant="ghost" icon={<ArrowLeft className="size-[18px]" />} onClick={() => setParams({})}>
              All {kind}s
            </AamwalaButton>
          }
        />
        {/* one window, divided: the party on the small side, the statement on the big one */}
        <motion.div variants={fadeUp} className="glass grid grid-cols-1 overflow-hidden rounded-[26px] border border-gold/40 lg:min-h-[600px] lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]">
          <aside aria-label={`${kind} details`} className="border-b border-gold/40 bg-cream/50 p-5 lg:border-b-0 lg:border-r">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-gold-deep">{kind} details</p>
            <h2 className="mt-2 font-display text-[22px] font-semibold leading-tight text-ink">{open.name}</h2>
            <p className="mt-0.5 text-[13px] font-extrabold text-leaf">{open.id}</p>
            <dl className="mt-3 divide-y divide-gold/20">
              {open.details.map((d) => (
                <div key={d.label} className="py-2.5">
                  <dt className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink-soft">{d.label}</dt>
                  <dd className="mt-0.5 break-words text-[14px] font-bold text-ink">{d.value || '—'}</dd>
                </div>
              ))}
            </dl>
          </aside>

          <section aria-label="Statement" className="flex min-w-0 flex-col bg-white/60">
            <div className="flex justify-end p-4">
              <AamwalaButton
                variant="primary"
                icon={<Printer className="size-[18px]" />}
                onClick={() =>
                  print(
                    <LedgerDocument
                      title={title}
                      details={[{ label: `${kind === 'agent' ? 'Factory' : 'Customer'} name`, value: open.name }, { label: 'ID', value: open.id }, ...open.details.filter((d) => !d.private)]}
                      lines={open.lines}
                      balanceLabel={totalWords}
                      balance={balance}
                      preparedBy={user.name}
                    />,
                    `AamX-ledger-${open.id}-${todayISODate()}`,
                  )
                }
              >
                Print ledger
              </AamwalaButton>
            </div>

            <div className="flex flex-1 flex-col overflow-x-auto">
              <table className="w-full min-w-[580px] flex-1 border-collapse text-[13.5px]">
                <thead>
                  <tr className="border-t border-gold/40">
                    <th scope="col" rowSpan={2} className={cn(HEAD, 'w-[130px] border-b-2 border-gold/50 text-left align-bottom')}>
                      Date
                    </th>
                    <th scope="col" rowSpan={2} className={cn(HEAD, 'border-b-2 border-gold/50 text-left align-bottom')}>
                      Description
                    </th>
                    <th scope="colgroup" colSpan={2} className="border-b border-l border-gold/40 bg-leaf px-4 py-3 text-center text-cream">
                      <span className="block text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#EAD7A6]">Total balance</span>
                      <span className="block font-display text-[28px] font-semibold leading-tight tabular">{formatINR(balance)}</span>
                      <span className="block text-[11.5px] font-semibold text-[#F4ECD8]">{totalWords}</span>
                    </th>
                  </tr>
                  <tr className="border-b-2 border-gold/50">
                    <th scope="col" className={cn(HEAD, 'w-[150px] border-l border-gold/40 text-right')}>Debit</th>
                    <th scope="col" className={cn(HEAD, 'w-[150px] border-l border-gold/25 text-right')}>Credit</th>
                  </tr>
                </thead>
                <tbody>
                  {open.lines.map((l) => (
                    <tr key={l.key} data-entry="" className="border-b border-gold/15 align-top hover:bg-white">
                      <td className="whitespace-nowrap px-4 py-3 font-semibold tabular text-ink">{formatDate(l.date)}</td>
                      <td className="px-4 py-3">
                        <span className="block font-extrabold text-ink">{l.particulars}</span>
                        <span className="block text-[12.5px] font-semibold text-ink-soft">{l.description}</span>
                      </td>
                      <td className="whitespace-nowrap border-l border-gold/30 px-4 py-3 text-right font-bold tabular text-ink">{l.debit ? formatINR(l.debit) : '—'}</td>
                      <td className="whitespace-nowrap border-l border-gold/20 px-4 py-3 text-right font-bold tabular text-ink">{l.credit ? formatINR(l.credit) : '—'}</td>
                    </tr>
                  ))}
                  {/* takes up the spare height, so the totals sit at the foot of the window */}
                  <tr className="h-full">
                    <td colSpan={2} className="px-4 py-6 text-center font-semibold text-ink-soft">
                      {open.lines.length === 0 && 'No entries yet.'}
                    </td>
                    <td className="border-l border-gold/30" />
                    <td className="border-l border-gold/20" />
                  </tr>
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-gold/60 bg-cream/80 align-bottom text-ink">
                    <td className="px-4 py-3 font-display text-[18px] font-semibold" colSpan={2}>
                      Gross total
                    </td>
                    {(['debit', 'credit'] as const).map((side) => (
                      <td key={side} className="whitespace-nowrap border-l border-gold/40 px-4 py-3 text-right">
                        <span className="block text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-ink-soft">Total {side}</span>
                        <span className="block font-display text-[19px] font-semibold tabular">{formatINR(sum(open.lines, side))}</span>
                      </td>
                    ))}
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </motion.div>
        {portal}
      </motion.div>
    );
  }

  return (
    <motion.div variants={stagger(0.07)} initial="hidden" animate="show">
      <PageHeader crumbs={crumbs} title={title} aside={aside} />

      <motion.div variants={fadeUp} className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {stats.map((s) => (
          <Stat key={s.label} {...s} />
        ))}
      </motion.div>

      <motion.div variants={fadeUp} className="relative mb-5 w-full sm:max-w-sm">
        <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-gold-deep" />
        <label htmlFor="ledger-search" className="sr-only">
          Search {kind}s
        </label>
        <input
          id="ledger-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by ID or name"
          className="h-12 w-full rounded-full border border-[#E6D6B4] bg-white/80 pl-11 pr-4 text-[15px] font-medium text-ink outline-none transition placeholder:text-ink-soft/60 hover:border-gold/70 focus:border-gold focus:shadow-[0_0_0_4px_rgba(201,162,75,.26)]"
        />
      </motion.div>

      <Panel bodyClassName="p-2 sm:p-3">
        <div className="hidden grid-cols-[120px_minmax(0,1fr)_130px_130px_130px_110px] gap-4 px-4 pb-2 pt-2 text-[11.5px] font-extrabold uppercase tracking-[0.14em] text-ink-soft lg:grid">
          <span>{kind} ID</span>
          <span>Name</span>
          {columns.map((c) => (
            <span key={c} className="text-right">
              {c}
            </span>
          ))}
          <span className="text-right">Statement</span>
        </div>
        {rows.length === 0 ? (
          q ? <EmptyState title={`No matching ${kind}s`} /> : empty
        ) : (
          <ul>
            {rows.map((a) => (
              <li
                key={a.id}
                className="grid grid-cols-2 items-center gap-x-4 gap-y-2 rounded-2xl border border-transparent px-4 py-3.5 transition-colors hover:border-gold/25 hover:bg-white/60 lg:grid-cols-[120px_minmax(0,1fr)_130px_130px_130px_110px]"
              >
                <span className="font-display text-[16px] font-semibold tabular text-leaf">{a.id}</span>
                <div className="order-last col-span-2 min-w-0 lg:order-none lg:col-span-1">
                  <p className={cn('truncate text-[15px] font-bold', a.inactive ? 'text-ink-soft' : 'text-ink')}>
                    {a.name}
                    {a.inactive && (
                      <span className="ml-2 align-middle">
                        <StatusPill tone="grey">Inactive</StatusPill>
                      </span>
                    )}
                  </p>
                  <p className="truncate text-[12.5px] font-semibold text-ink-soft">{a.contact}</p>
                </div>
                {a.figures.map((value, i) => (
                  <span key={columns[i]} className="hidden text-right text-[14px] font-semibold tabular text-ink lg:block">
                    {formatINR(value)}
                  </span>
                ))}
                <div className="flex justify-end">
                  <AamwalaButton size="sm" variant="ghost" icon={<BookUser className="size-4" />} onClick={() => setParams({ open: a.id })}>
                    Open
                  </AamwalaButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </motion.div>
  );
}
