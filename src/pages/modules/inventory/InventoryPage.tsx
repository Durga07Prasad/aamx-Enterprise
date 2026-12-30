import { useState } from 'react';
import { motion } from 'motion/react';
import { Plus, Search } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { PageHeader } from '../../../components/ui/layout';
import { modulePath } from '../../../lib/modules';
import { fadeUp, stagger } from '../../../lib/motion';
import { StockPanel } from '../purchases/StockPanel';
import { moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';

/** Every product and stock ID with what is left of it. */
export default function InventoryPage({ mod }: ModuleProps) {
  const user = useUser();
  const [query, setQuery] = useState('');

  return (
    <motion.div variants={stagger(0.07)} initial="hidden" animate="show">
      <PageHeader
        crumbs={moduleCrumbs(user.role, mod)}
        title={mod.label}
        aside={
          <AamwalaButton to={modulePath('new-purchase')} variant="primary" icon={<Plus className="size-[18px]" />}>
            New purchase
          </AamwalaButton>
        }
      />

      <motion.div variants={fadeUp} className="relative mb-5 w-full sm:max-w-sm">
        <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-gold-deep" />
        <label htmlFor="inventory-search" className="sr-only">
          Search inventory
        </label>
        <input
          id="inventory-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by item, product ID or stock ID"
          className="h-12 w-full rounded-full border border-[#E6D6B4] bg-white/80 pl-11 pr-4 text-[15px] font-medium text-ink outline-none transition placeholder:text-ink-soft/60 hover:border-gold/70 focus:border-gold focus:shadow-[0_0_0_4px_rgba(201,162,75,.26)]"
        />
      </motion.div>

      <StockPanel query={query} />
    </motion.div>
  );
}
