import { motion } from 'motion/react';
import { Banknote, Hourglass, ShoppingCart, UserCheck } from 'lucide-react';
import { usePendingAccountCount, useUser } from '../auth/AuthContext';
import { DashboardHero } from '../components/dashboard/DashboardHero';
import { ModuleGrid } from '../components/dashboard/ModuleGrid';
import { AamwalaButton } from '../components/ui/AamwalaButton';
import { Magnetic } from '../components/motion/Magnetic';
import { CrownIcon } from '../components/brand/icons';
import { firstName, formatLongDate, greeting } from '../lib/format';
import { modulePath } from '../lib/modules';
import { fadeUp, stagger } from '../lib/motion';

export default function SuperAdminPage() {
  const user = useUser();
  const pending = usePendingAccountCount();

  return (
    <motion.div variants={stagger(0.08)} initial="hidden" animate="show">
      <DashboardHero
        eyebrow={
          <>
            <CrownIcon size={15} /> Super Admin
          </>
        }
        date={formatLongDate(new Date())}
        title={`${greeting()}, ${firstName(user.name)}`}
        subtitle="Your whole orchard at a glance. Every entry, ledger and setting is one tap away."
      >
        <Magnetic>
          <AamwalaButton to={modulePath('new-purchase')} variant="primary" icon={<ShoppingCart className="size-[18px]" />}>
            New purchase
          </AamwalaButton>
        </Magnetic>
        <AamwalaButton to={modulePath('voucher-management')} variant="gold" icon={<Banknote className="size-[18px]" />}>
          Vouchers
        </AamwalaButton>
      </DashboardHero>

      {pending > 0 && (
        <motion.section
          variants={fadeUp}
          aria-live="polite"
          className="glass mb-8 flex flex-col gap-4 rounded-[24px] border-saffron/50 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6"
        >
          <div className="flex items-center gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-saffron/50 bg-saffron/15 text-[#A64B00]">
              <Hourglass className="size-[22px]" />
            </span>
            <div>
              <h2 className="font-display text-[19px] font-semibold text-ink">
                {pending === 1 ? '1 account request is waiting' : `${pending} account requests are waiting`}
              </h2>
              <p className="text-[13.5px] font-medium text-ink-soft">
                New Admins and Team members can’t sign in until you approve them.
              </p>
            </div>
          </div>
          <AamwalaButton to={modulePath('accounts')} variant="primary" icon={<UserCheck className="size-[18px]" />}>
            Review requests
          </AamwalaButton>
        </motion.section>
      )}

      <ModuleGrid role="super_admin" />
    </motion.div>
  );
}
