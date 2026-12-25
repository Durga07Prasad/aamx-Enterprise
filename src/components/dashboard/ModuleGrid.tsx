import { motion } from 'motion/react';
import { usePendingAccountCount } from '../../auth/AuthContext';
import type { Role } from '../../auth/roles';
import { MODULE_GROUPS, modulePath, modulesFor, type ModuleGroupId } from '../../lib/modules';
import { fadeUp, stagger } from '../../lib/motion';
import { AamwalaButton } from '../ui/AamwalaButton';
import { TiltCard } from '../motion/TiltCard';

/** The grouped grid of module buttons a role may open. */
export function ModuleGrid({ role, only }: { role: Role; only?: ModuleGroupId[] }) {
  const mods = modulesFor(role);
  const pendingAccounts = usePendingAccountCount();
  const groups = MODULE_GROUPS.filter((g) => (!only || only.includes(g.id)) && mods.some((m) => m.group === g.id));

  return (
    <div className="space-y-10">
      {groups.map((g) => {
        const items = mods.filter((m) => m.group === g.id);
        return (
          <motion.section
            key={g.id}
            aria-labelledby={`group-${g.id}`}
            variants={stagger(0.05)}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: '-60px' }}
          >
            <motion.div variants={fadeUp} className="mb-4 flex items-end gap-4">
              <div>
                <div className="mb-1 flex items-center gap-2">
                  <span aria-hidden="true" className="h-px w-6 bg-gold" />
                  <span aria-hidden="true" className="size-1.5 rotate-45 bg-gold" />
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-gold-deep">
                    {items.length} {items.length === 1 ? 'module' : 'modules'}
                  </span>
                </div>
                <h2 id={`group-${g.id}`} className="font-display text-[24px] font-semibold leading-tight text-ink">
                  {g.title}
                </h2>
                <p className="text-[13.5px] font-medium text-ink-soft">{g.caption}</p>
              </div>
              <span aria-hidden="true" className="mb-2 hidden h-px flex-1 bg-gradient-to-r from-gold/50 to-transparent sm:block" />
            </motion.div>
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((m) => {
                const Icon = m.icon;
                return (
                  <motion.li key={m.slug} variants={fadeUp}>
                    <TiltCard max={5} radius="rounded-[22px]">
                      <AamwalaButton
                        to={modulePath(m.slug)}
                        size="tile"
                        variant="gold"
                        icon={<Icon className="size-[22px]" strokeWidth={1.8} />}
                        description={m.description}
                        badge={
                          m.status === 'soon'
                            ? 'Soon'
                            : m.slug === 'accounts' && pendingAccounts > 0
                              ? `${pendingAccounts} waiting`
                              : undefined
                        }
                      >
                        {m.label}
                      </AamwalaButton>
                    </TiltCard>
                  </motion.li>
                );
              })}
            </ul>
          </motion.section>
        );
      })}
    </div>
  );
}
