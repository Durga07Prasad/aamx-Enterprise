import { motion } from 'motion/react';
import { Boxes, ClipboardList, HandCoins, Scale, ShoppingCart, Users } from 'lucide-react';
import { useUser } from '../auth/AuthContext';
import { useCollection } from '../data/db';
import { customersRepo, purchasesRepo, vouchersRepo } from '../data/repos';
import { DashboardHero } from '../components/dashboard/DashboardHero';
import { StatCard } from '../components/dashboard/StatCard';
import { ModuleGrid } from '../components/dashboard/ModuleGrid';
import { AamwalaButton } from '../components/ui/AamwalaButton';
import { Magnetic } from '../components/motion/Magnetic';
import { JuiceBar } from '../components/effects/Juice';
import { EmptyState, Panel, StatusPill } from '../components/ui/layout';
import { ShieldIcon } from '../components/brand/icons';
import { firstName, formatDate, formatINRWhole, formatLongDate, formatNumber, greeting } from '../lib/format';
import { modulePath } from '../lib/modules';
import { stagger } from '../lib/motion';

const STATUS_TONE = { Paid: 'green', Partial: 'amber', Credit: 'red' } as const;

export default function AdminPage() {
  const user = useUser();
  const purchases = useCollection(purchasesRepo);
  const vouchers = useCollection(vouchersRepo);
  const customers = useCollection(customersRepo);

  const now = new Date();
  const thisMonth = (iso: string) => {
    const d = new Date(iso);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  };
  const monthPurchases = purchases.filter((p) => thisMonth(p.date));
  const payable = purchases.reduce((s, p) => s + p.balancePayable, 0);
  const monthOut = vouchers.filter((v) => thisMonth(v.date)).reduce((s, v) => s + v.amount, 0);
  const active = customers.filter((c) => c.active).length;

  const recent = [...purchases].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);

  // Stock received = everything bought, grouped by product + unit (sales module pending).
  const stockMap = new Map<string, { name: string; unit: string; qty: number }>();
  for (const p of purchases) {
    for (const i of p.items) {
      const key = `${i.productId}:${i.unit}`;
      const row = stockMap.get(key) ?? { name: i.productName, unit: i.unit, qty: 0 };
      row.qty += i.qty;
      stockMap.set(key, row);
    }
  }
  const stock = [...stockMap.values()].sort((a, b) => b.qty - a.qty).slice(0, 6);
  const maxQty = Math.max(1, ...stock.map((s) => s.qty));

  return (
    <motion.div variants={stagger(0.08)} initial="hidden" animate="show">
      <DashboardHero
        eyebrow={
          <>
            <ShieldIcon size={15} /> Admin
          </>
        }
        date={formatLongDate(now)}
        title={`${greeting()}, ${firstName(user.name)}`}
        subtitle="Today’s operations: purchases, stock and vouchers, all in one view."
      >
        <Magnetic>
          <AamwalaButton to={modulePath('new-purchase')} variant="primary" icon={<ShoppingCart className="size-[18px]" />}>
            New purchase
          </AamwalaButton>
        </Magnetic>
        <AamwalaButton to={modulePath('new-voucher')} variant="gold" icon={<HandCoins className="size-[18px]" />}>
          New voucher
        </AamwalaButton>
      </DashboardHero>

      <motion.div variants={stagger(0.07)} className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Purchases this month" value={monthPurchases.reduce((s, p) => s + p.totalAmount, 0)} currency sub={`${monthPurchases.length} entries`} icon={ShoppingCart} />
        <StatCard label="Balance payable" value={payable} currency sub="Owed to factories" icon={Scale} accent="#E4572E" />
        <StatCard label="Vouchers this month" value={monthOut} currency sub="All voucher types" icon={HandCoins} accent="#FF8C1A" />
        <StatCard label="Active customers" value={active} sub={`${customers.length} in total`} icon={Users} accent="#2F6B3A" />
      </motion.div>

      <div className="mb-12 grid grid-cols-1 gap-6 xl:grid-cols-[1.35fr_1fr]">
        <Panel title="Recent purchases" icon={ClipboardList} description="Latest factory purchases and their payment status" bodyClassName="px-2 py-2 sm:px-3">
          {recent.length === 0 ? (
            <EmptyState title="No purchases yet" body="New purchase entries will appear here." />
          ) : (
            <ul className="divide-y divide-gold/15">
              {recent.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl px-4 py-3.5 transition-colors hover:bg-white/50">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14.5px] font-bold text-ink">{p.factoryName}</p>
                    <p className="text-[12.5px] font-semibold text-ink-soft">
                      {p.id} · {formatDate(p.date)} · Batch {p.batchCode}
                    </p>
                  </div>
                  <span className="font-display text-[17px] font-semibold tabular text-ink">{formatINRWhole(p.totalAmount)}</span>
                  <StatusPill tone={STATUS_TONE[p.paymentStatus]}>{p.paymentStatus}</StatusPill>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Stock received" icon={Boxes} description="Totals from purchase entries">
          {stock.length === 0 ? (
            <EmptyState title="No stock yet" body="Products from purchase entries will appear here." />
          ) : (
            <ul className="space-y-4">
              {stock.map((s) => (
                <li key={`${s.name}-${s.unit}`} className="group">
                  <div className="mb-1.5 flex items-baseline justify-between gap-3">
                    <span className="truncate text-[14px] font-bold text-ink">{s.name}</span>
                    <span className="shrink-0 text-[13px] font-bold tabular text-ink-soft">
                      {formatNumber(s.qty)} {s.unit}
                    </span>
                  </div>
                  <JuiceBar value={s.qty / maxQty} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <ModuleGrid role="admin" />
    </motion.div>
  );
}
