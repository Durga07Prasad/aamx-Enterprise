import { motion } from 'motion/react';
import { CalendarCheck, Factory, HandCoins, History, ShoppingCart, UserPlus, User as UserIcon } from 'lucide-react';
import { useUser } from '../auth/AuthContext';
import { useCollection } from '../data/db';
import { agentsRepo, customersRepo, purchasesRepo, vouchersRepo } from '../data/repos';
import { DashboardHero } from '../components/dashboard/DashboardHero';
import { StatCard } from '../components/dashboard/StatCard';
import { ModuleGrid } from '../components/dashboard/ModuleGrid';
import { AamwalaButton } from '../components/ui/AamwalaButton';
import { Magnetic } from '../components/motion/Magnetic';
import { EmptyState, Panel } from '../components/ui/layout';
import { MangoIcon } from '../components/brand/icons';
import { ROLE_META } from '../auth/roles';
import { firstName, formatDate, formatINRWhole, formatLongDate, greeting, initials } from '../lib/format';
import { modulePath } from '../lib/modules';
import { fadeUp, stagger } from '../lib/motion';
import { MaskReveal } from '../components/motion/MaskReveal';
import { GoldWaveDivider } from '../components/motion/GoldWave';

export default function UserDashboardPage() {
  const user = useUser();
  const customers = useCollection(customersRepo);
  const agents = useCollection(agentsRepo);
  const purchases = useCollection(purchasesRepo);
  const vouchers = useCollection(vouchersRepo);

  const mine = [
    ...customers.map((c) => ({ id: c.id, at: c.createdAt, by: c.createdBy, kind: 'Customer', title: c.companyName, icon: UserPlus, amount: undefined as number | undefined })),
    ...agents.map((a) => ({ id: a.id, at: a.createdAt, by: a.createdBy, kind: 'Agent', title: a.factoryName, icon: Factory, amount: undefined })),
    ...purchases.map((p) => ({ id: p.id, at: p.createdAt, by: p.createdBy, kind: 'Purchase', title: p.factoryName, icon: ShoppingCart, amount: p.totalAmount })),
    ...vouchers.map((v) => ({ id: v.id, at: v.createdAt, by: v.createdBy, kind: 'Voucher', title: `${v.type} · ${v.paidTo}`, icon: HandCoins, amount: v.amount })),
  ]
    .filter((e) => e.by === user.employeeId)
    .sort((a, b) => b.at.localeCompare(a.at));

  const today = new Date().toDateString();
  const todayCount = mine.filter((e) => new Date(e.at).toDateString() === today).length;

  return (
    <motion.div variants={stagger(0.08)} initial="hidden" animate="show">
      <DashboardHero
        eyebrow={
          <>
            <MangoIcon size={15} /> {ROLE_META.user.badge}
          </>
        }
        date={formatLongDate(new Date())}
        title={`${greeting()}, ${firstName(user.name)}`}
        subtitle="Record today’s entries. Each one is saved with your employee ID so nothing gets lost."
      >
        <Magnetic>
          <AamwalaButton to={modulePath('new-purchase')} variant="primary" shine icon={<ShoppingCart className="size-[18px]" />}>
            New purchase
          </AamwalaButton>
        </Magnetic>
        <AamwalaButton to={modulePath('new-voucher')} variant="gold" shine shineDelay={4.5} icon={<HandCoins className="size-[18px]" />}>
          New voucher
        </AamwalaButton>
      </DashboardHero>

      <motion.div variants={stagger(0.07)} className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Entries today" value={todayCount} sub="Saved under your ID" icon={CalendarCheck} />
        <StatCard label="All my entries" value={mine.length} sub="Customers, agents, purchases, vouchers" icon={History} accent="#2F6B3A" />
        <motion.div
          variants={fadeUp}
          className="glass flex items-center gap-4 rounded-[24px] p-5 sm:col-span-2 xl:col-span-1"
        >
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-leaf font-display text-[22px] font-semibold text-cream ring-2 ring-gold/60 ring-offset-2 ring-offset-cream">
            {initials(user.name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-[19px] font-semibold text-ink">{user.name}</p>
            <p className="text-[12.5px] font-bold text-ink-soft">{user.employeeId}</p>
          </div>
          <AamwalaButton to="/profile" variant="ghost" size="sm" icon={<UserIcon className="size-4" />}>
            Profile
          </AamwalaButton>
        </motion.div>
      </motion.div>

      <GoldWaveDivider className="mb-8" />

      <div className="mb-8">
        <ModuleGrid role="user" />
      </div>

      <GoldWaveDivider className="mb-6" />

      <MaskReveal>
      <Panel title="My recent entries" icon={History} description="The last records you saved" bodyClassName="px-2 py-2 sm:px-3">
        {mine.length === 0 ? (
          <EmptyState title="Nothing yet today" body="Your entries will appear here as soon as you save one." />
        ) : (
          <motion.ul
            className="divide-y divide-gold/15"
            variants={stagger(0.06, 0.35)}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: '0px 0px -10% 0px' }}
          >
            {mine.slice(0, 6).map((e) => {
              const Icon = e.icon;
              return (
                <motion.li variants={fadeUp} key={e.id} className="flex items-center gap-4 rounded-2xl px-4 py-3.5 transition-colors hover:bg-white/50">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-gold/40 bg-cream text-leaf">
                    <Icon className="size-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14.5px] font-bold text-ink">{e.title}</p>
                    <p className="text-[12.5px] font-semibold text-ink-soft">
                      {e.kind} · {e.id} · {formatDate(e.at)}
                    </p>
                  </div>
                  {e.amount !== undefined && (
                    <span className="font-display text-[16px] font-semibold tabular text-ink">{formatINRWhole(e.amount)}</span>
                  )}
                </motion.li>
              );
            })}
          </motion.ul>
        )}
      </Panel>
      </MaskReveal>
    </motion.div>
  );
}
