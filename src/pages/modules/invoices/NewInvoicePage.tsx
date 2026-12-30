import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BookUser, FileText, Printer, X } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { useCollection } from '../../../data/db';
import type { Invoice } from '../../../data/types';
import { EmptyState, IdChip, PageHeader, Panel } from '../../../components/ui/layout';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { Sheet } from '../../../components/ui/Sheet';
import { usePrint } from '../../../components/ui/Print';
import { amountInWords, formatDate, formatINR, todayISODate } from '../../../lib/format';
import { MODULES_BY_SLUG, canOpenModule, modulePath } from '../../../lib/modules';
import { fadeUp, stagger } from '../../../lib/motion';
import { moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';
import { BankDetailsPanel } from './BankDetailsPanel';
import { SaleDocument } from './SaleDocument';
import { SaleForm } from './SaleForm';
import { SALE_KINDS, capitalise, nextNumber } from './saleKinds';

/** New Sale Invoice. */
export default function NewInvoicePage({ mod }: ModuleProps) {
  const kind = SALE_KINDS[mod.slug]!;
  const user = useUser();
  const { print, portal } = usePrint();
  const records = useCollection(kind.repo);
  const nextId = nextNumber(kind, todayISODate(), records.map((r) => r.id));

  const [saved, setSaved] = useState<Invoice | null>(null);
  const ledgerModule = MODULES_BY_SLUG['customer-ledger'];
  const canSeeLedger = !!ledgerModule && canOpenModule(user.role, ledgerModule);

  const recent = useMemo(() => [...records].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8), [records]);

  const printInvoice = (inv: Invoice) =>
    print(<SaleDocument invoice={inv} kind={kind} />, `${kind.heading} ${inv.id.replaceAll('/', '-')}`);

  return (
    <motion.div variants={stagger(0.07)} initial="hidden" animate="show">
      <PageHeader
        crumbs={moduleCrumbs(user.role, mod)}
        title={mod.label}
        aside={
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div key={nextId} initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
              <IdChip label={`Next ${kind.noun} number`} value={nextId} />
            </motion.div>
          </AnimatePresence>
        }
      />

      <SaleForm kind={kind} onSaved={setSaved} />

      {kind.ledger && <BankDetailsPanel className="mt-8" />}

      <Panel title={`Recent ${kind.noun}s`} icon={FileText} className="mt-8">
        {recent.length === 0 ? (
          <EmptyState title={`No ${kind.noun}s yet`} />
        ) : (
          <ul className="-mx-2">
            {recent.map((inv) => (
              <motion.li
                key={inv.id}
                variants={fadeUp}
                className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 rounded-2xl px-2 py-3 hover:bg-white/60 md:grid-cols-[180px_110px_minmax(0,1fr)_130px_auto]"
              >
                <span className="whitespace-nowrap font-display text-[15px] font-semibold tabular text-leaf">{inv.id}</span>
                <span className="text-right text-[13px] font-semibold text-ink-soft md:text-left">{formatDate(inv.date)}</span>
                <span className="col-span-2 min-w-0 truncate text-[14.5px] font-bold text-ink md:col-span-1">{inv.billTo.companyName}</span>
                <span className="font-display text-[17px] font-semibold tabular text-ink md:text-right">{formatINR(inv.total)}</span>
                <div className="flex justify-end">
                  <AamwalaButton size="sm" variant="ghost" icon={<Printer className="size-4" />} onClick={() => printInvoice(inv)}>
                    Print
                  </AamwalaButton>
                </div>
              </motion.li>
            ))}
          </ul>
        )}
      </Panel>

      <Sheet
        open={!!saved}
        onClose={() => setSaved(null)}
        title={saved ? `${capitalise(kind.noun)} ${saved.id} saved` : ''}
        subtitle={saved && `${saved.billTo.companyName} · ${formatDate(saved.date)}`}
        footer={
          saved && (
            <>
              <AamwalaButton variant="ghost" icon={<X className="size-4" />} onClick={() => setSaved(null)}>
                New {kind.noun}
              </AamwalaButton>
              <AamwalaButton variant="primary" icon={<Printer className="size-[18px]" />} onClick={() => printInvoice(saved)}>
                Print / PDF
              </AamwalaButton>
            </>
          )
        }
      >
        {saved && (
          <div className="space-y-5">
            <div className="rounded-[22px] border border-gold/50 bg-[linear-gradient(135deg,#FFF3D6,#FFE2A3)] p-5">
              <p className="text-[11.5px] font-extrabold uppercase tracking-[0.18em] text-gold-deep">{kind.amountLabel}</p>
              <p className="mt-1 font-display text-[34px] font-semibold leading-none tabular text-ink">{formatINR(saved.total)}</p>
              <p className="mt-2 text-[13px] font-semibold italic text-ink-soft">{amountInWords(saved.total)}</p>
            </div>
            {kind.ledger && (
            <p className="flex items-start gap-2.5 rounded-2xl border border-leaf/20 bg-leaf/[0.07] px-4 py-3 text-[13.5px] font-semibold text-leaf">
              <BookUser aria-hidden="true" className="mt-px size-4 shrink-0" />
              Added to {saved.billTo.companyName}’s customer ledger.
            </p>
            )}
            {kind.ledger && canSeeLedger && (
              <AamwalaButton to={modulePath('customer-ledger')} variant="gold" icon={<BookUser className="size-[18px]" />}>
                Open customer ledger
              </AamwalaButton>
            )}
          </div>
        )}
      </Sheet>

      {portal}
    </motion.div>
  );
}
