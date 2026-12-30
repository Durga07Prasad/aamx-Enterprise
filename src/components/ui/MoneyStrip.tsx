import { motion } from 'motion/react';
import { ArrowDownLeft, ArrowUpRight, Scale } from 'lucide-react';
import { useCollection } from '../../data/db';
import { receiptsRepo, vouchersRepo } from '../../data/repos';
import { formatINR } from '../../lib/format';
import { fadeUp } from '../../lib/motion';

/** Money in (receipts) against money out (vouchers), from every record saved. */
export function MoneyStrip() {
  const receipts = useCollection(receiptsRepo);
  const vouchers = useCollection(vouchersRepo);
  const credited = receipts.reduce((s, r) => s + r.amount, 0);
  const debited = vouchers.reduce((s, v) => s + v.amount, 0);
  const balance = Math.round((credited - debited) * 100) / 100;

  const cells = [
    { label: 'Credited to company', note: 'Receipts', value: formatINR(credited), icon: ArrowDownLeft, tone: 'text-leaf' },
    { label: 'Debited from company', note: 'Vouchers', value: formatINR(debited), icon: ArrowUpRight, tone: 'text-ember' },
    { label: 'Balance', note: 'Receipts − vouchers', value: formatINR(balance), icon: Scale, tone: balance < 0 ? 'text-ember' : 'text-ink' },
  ];

  return (
    <motion.dl variants={fadeUp} aria-label="Company money" className="glass mb-5 grid grid-cols-1 divide-y divide-gold/25 rounded-[22px] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
      {cells.map(({ label, note, value, icon: Icon, tone }) => (
        <div key={label} className="flex items-center gap-3 px-5 py-4">
          <span className={`grid size-10 shrink-0 place-items-center rounded-xl border border-gold/35 bg-cream ${tone}`}>
            <Icon className="size-[19px]" />
          </span>
          <div className="min-w-0">
            <dt className="text-[11.5px] font-extrabold uppercase tracking-[0.12em] text-ink-soft">{label}</dt>
            <dd className={`font-display text-[22px] font-semibold leading-tight tabular ${tone}`}>{value}</dd>
            <dd className="text-[12px] font-semibold text-ink-soft">{note}</dd>
          </div>
        </div>
      ))}
    </motion.dl>
  );
}
