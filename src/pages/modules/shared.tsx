import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import type { LucideIcon } from 'lucide-react';
import { Panel } from '../../components/ui/layout';
import { fadeUp } from '../../lib/motion';
import { MODULE_GROUPS, type ModuleDef } from '../../lib/modules';
import { ROLE_HOME, type Role } from '../../auth/roles';
import type { Crumb } from '../../components/ui/layout';

/** Form section: a glass panel on full pages, a simple titled group inside sheets. */
export function FormSection({
  title,
  icon,
  description,
  plain,
  children,
}: {
  title: string;
  icon?: LucideIcon;
  description?: string;
  plain?: boolean;
  children: ReactNode;
}) {
  if (plain) {
    return (
      <section className="mb-7">
        <h3 className="mb-4 flex items-center gap-2 text-[12px] font-extrabold uppercase tracking-[0.18em] text-gold-deep">
          <span aria-hidden="true" className="h-px w-5 bg-gold" />
          {title}
        </h3>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">{children}</div>
      </section>
    );
  }
  return (
    <Panel title={title} icon={icon} description={description} className="mb-6">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">{children}</div>
    </Panel>
  );
}

/** Floating action bar pinned to the bottom of long forms. */
export function FormActionBar({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <motion.div
      variants={fadeUp}
      className="glass sticky bottom-4 z-20 mt-2 flex flex-wrap items-center justify-between gap-3 rounded-[22px] px-4 py-3 sm:px-5"
    >
      <div className="text-[13px] font-semibold text-ink-soft">{note}</div>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </motion.div>
  );
}

export function moduleCrumbs(role: Role, mod: ModuleDef): Crumb[] {
  const group = MODULE_GROUPS.find((g) => g.id === mod.group);
  return [{ label: 'Dashboard', to: ROLE_HOME[role] }, { label: group?.title ?? 'Modules' }, { label: mod.label }];
}
