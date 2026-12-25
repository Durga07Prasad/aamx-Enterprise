import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { motion } from 'motion/react';
import { ChevronRight, type LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';
import { fadeUp } from '../../lib/motion';
import { SplitReveal } from '../motion/SplitReveal';

/* Page chrome shared by every screen inside the app shell. */

export interface Crumb {
  label: string;
  to?: string;
}

const TITLE_CLASS = 'font-display text-[32px] font-semibold leading-[1.08] tracking-[-0.02em] text-ink sm:text-[40px]';

export function PageHeader({
  crumbs,
  title,
  description,
  aside,
  eyebrow,
}: {
  crumbs?: Crumb[];
  title: ReactNode;
  description?: ReactNode;
  aside?: ReactNode;
  eyebrow?: ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {crumbs && crumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-3">
            <ol className="flex flex-wrap items-center gap-1.5 text-[13px] font-semibold text-ink-soft">
              {crumbs.map((c, i) => (
                <li key={c.label} className="flex items-center gap-1.5">
                  {i > 0 && <ChevronRight aria-hidden="true" className="size-3.5 text-gold" />}
                  {c.to ? (
                    <Link to={c.to} className="focus-ring rounded hover:text-ink">
                      {c.label}
                    </Link>
                  ) : (
                    <span aria-current="page" className="text-ink">
                      {c.label}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}
        {eyebrow}
        {typeof title === 'string' ? (
          <SplitReveal text={title} className={TITLE_CLASS} delay={0.05} />
        ) : (
          <h1 className={TITLE_CLASS}>{title}</h1>
        )}
        {description && <p className="mt-2.5 max-w-2xl text-[15px] font-medium leading-relaxed text-ink-soft">{description}</p>}
      </div>
      {aside && <div className="shrink-0">{aside}</div>}
    </header>
  );
}

/** Glass panel with an optional titled header. */
export function Panel({
  title,
  icon: Icon,
  description,
  actions,
  className,
  bodyClassName,
  children,
}: {
  title?: ReactNode;
  icon?: LucideIcon;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <motion.section variants={fadeUp} className={cn('glass relative rounded-[26px]', className)}>
      {/* gold hairline along the top edge */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-gold/60 to-transparent"
      />
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gold/20 px-6 py-4 sm:px-7">
          <div className="flex items-center gap-3">
            {Icon && (
              <span className="grid size-9 place-items-center rounded-xl border border-gold/40 bg-cream text-leaf">
                <Icon className="size-[18px]" />
              </span>
            )}
            <div>
              <h2 className="font-display text-[19px] font-semibold text-ink">{title}</h2>
              {description && <p className="text-[13px] font-medium text-ink-soft">{description}</p>}
            </div>
          </div>
          {actions}
        </div>
      )}
      <div className={cn('px-6 py-6 sm:px-7', bodyClassName)}>{children}</div>
    </motion.section>
  );
}

/** Auto-generated record id, shown as a gold-bordered seal. */
export function IdChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="relative inline-flex items-center gap-3 rounded-2xl border border-gold/55 bg-ivory/85 py-2.5 pl-3 pr-5 shadow-[var(--shadow-soft)]">
      <span className="grid size-10 place-items-center rounded-xl bg-leaf text-[11px] font-extrabold tracking-wider text-gold-soft">
        ID
      </span>
      <span className="leading-tight">
        <span className="block text-[11px] font-bold uppercase tracking-[0.16em] text-ink-soft">{label}</span>
        <span className="block font-display text-[19px] font-semibold tabular text-ink">{value}</span>
      </span>
    </div>
  );
}

export function StatusPill({ tone, children }: { tone: 'green' | 'grey' | 'amber' | 'red'; children: ReactNode }) {
  const styles = {
    green: 'bg-leaf/10 text-leaf border-leaf/20',
    grey: 'bg-ink/[0.06] text-ink-soft border-ink/10',
    amber: 'bg-saffron/15 text-[#7A4B00] border-saffron/40',
    red: 'bg-flame/10 text-ember border-flame/25',
  }[tone];
  const dot = { green: 'bg-leaf', grey: 'bg-ink-soft/60', amber: 'bg-saffron', red: 'bg-flame' }[tone];
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-bold', styles)}>
      <span aria-hidden="true" className={cn('size-1.5 rounded-full', dot)} />
      {children}
    </span>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <svg viewBox="0 0 120 90" className="mb-4 h-20 w-28" aria-hidden="true">
        <ellipse cx="60" cy="82" rx="40" ry="5" fill="#C9A24B" opacity=".18" />
        <path d="M60 22c18-2 30 13 29 32-1 19-14 29-29 29-14 0-24-10-25-24-1-16 7-25 13-31 4-4 8-6 12-6z" fill="#F4A300" opacity=".9" />
        <path d="M60 23c-1-5 0-9 2-13" stroke="#5B3A22" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <path d="M62 12c6-8 16-11 26-8-5 9-15 12-26 8z" fill="#1F4D2B" />
        <ellipse cx="50" cy="42" rx="4" ry="9" transform="rotate(-24 50 42)" fill="#fff" opacity=".45" />
      </svg>
      <h3 className="font-display text-[20px] font-semibold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-sm text-[14px] font-medium text-ink-soft">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Label/value grid used in "view" sheets. */
export function DetailList({ items }: { items: { label: string; value: ReactNode; wide?: boolean }[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
      {items.map((i) => (
        <div
          key={i.label}
          className={cn('rounded-2xl border border-gold/25 bg-white/55 px-4 py-3', i.wide && 'sm:col-span-2')}
        >
          <dt className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-ink-soft">{i.label}</dt>
          <dd className="mt-1 whitespace-pre-line break-words text-[15px] font-semibold text-ink">{i.value || '—'}</dd>
        </div>
      ))}
    </dl>
  );
}
