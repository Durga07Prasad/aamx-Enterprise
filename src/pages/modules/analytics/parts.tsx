import { useId, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { ArrowDownRight, ArrowUpRight, Info, Table2 } from 'lucide-react';
import { cn } from '../../../lib/cn';
import { formatINR, formatNumber } from '../../../lib/format';
import { change, METRICS, type MetricId } from '../../../lib/analytics/metrics';
import { display, type Report } from '../../../lib/reports';
import { fadeUp } from '../../../lib/motion';
import { Sparkline } from './charts';

/** ⓘ: how a figure is worked out, on hover, focus or tap. */
export function Formula({ metric }: { metric: MetricId }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        aria-label={`How ${METRICS[metric].label.toLowerCase()} is worked out`}
        aria-describedby={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onBlur={() => setOpen(false)}
        className="focus-ring rounded-full p-0.5 text-[var(--an-muted)] hover:text-[var(--an-ink)]"
      >
        <Info className="size-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          id={id}
          className="absolute left-1/2 top-full z-20 mt-1.5 w-60 -translate-x-1/2 rounded-xl border border-[var(--an-line)] bg-[var(--an-pop)] px-3 py-2 text-left text-[12px] font-semibold normal-case leading-snug tracking-normal text-[var(--an-ink)] shadow-xl"
        >
          {METRICS[metric].formula}
        </span>
      )}
    </span>
  );
}

export const showValue = (metric: MetricId, value: number) => {
  const { kind } = METRICS[metric];
  return kind === 'money' ? formatINR(value) : kind === 'percent' ? `${formatNumber(Math.round(value * 1000) / 10)}%` : formatNumber(value);
};

/** Up or down on the period before, with an arrow as well as a colour. */
export function Delta({ metric, now, before }: { metric: MetricId; now: number | null; before: number | null }) {
  const moved = change(now, before);
  if (moved === null) return <span className="text-[11.5px] font-semibold text-[var(--an-muted)]">No earlier figure</span>;
  const up = moved >= 0;
  const good = moved === 0 ? null : up === METRICS[metric].upIsGood;
  const Arrow = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn('inline-flex items-center gap-1 text-[12px] font-extrabold', good === null ? 'text-[var(--an-muted)]' : good ? 'text-[var(--an-good)]' : 'text-[var(--an-bad)]')}>
      <Arrow className="size-3.5" />
      {Math.abs(Math.round(moved * 1000) / 10)}%<span className="font-semibold text-[var(--an-muted)]">vs before</span>
    </span>
  );
}

export function Kpi({
  metric,
  value,
  before,
  compare,
  trend,
  note,
}: {
  metric: MetricId;
  value: number | null;
  before?: number | null;
  compare?: boolean;
  trend?: number[];
  note?: string;
}) {
  return (
    <motion.div variants={fadeUp} className="an-card flex flex-col p-4 sm:p-5">
      <p className="flex items-center gap-1.5 text-[11.5px] font-extrabold uppercase tracking-[0.12em] text-[var(--an-muted)]">
        {METRICS[metric].label}
        <Formula metric={metric} />
      </p>
      {value === null ? (
        <p className="mt-2 text-[17px] font-bold text-[var(--an-muted)]">Not available</p>
      ) : (
        <p className="mt-1.5 font-display text-[28px] font-semibold leading-tight text-[var(--an-ink)]">{showValue(metric, value)}</p>
      )}
      <p className="mt-1 min-h-4">{compare && <Delta metric={metric} now={value} before={before ?? null} />}</p>
      {note && <p className="mt-1 text-[11.5px] font-semibold text-[var(--an-muted)]">{note}</p>}
      {trend && (
        <div className="mt-auto pt-3">
          <Sparkline values={trend} color="var(--an-s1)" />
        </div>
      )}
    </motion.div>
  );
}

export function Table({ report }: { report: Report }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr className="border-b border-[var(--an-line)]">
            {report.columns.map((c) => (
              <th key={c.header} scope="col" className={cn('whitespace-nowrap px-3 py-2 text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-[var(--an-muted)]', c.type === 'money' || c.type === 'number' ? 'text-right' : 'text-left')}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {report.rows.map((row, r) => (
            <tr key={r} className="border-b border-[var(--an-line)] last:border-0 hover:bg-[var(--an-hover)]">
              {report.columns.map((c, i) => (
                <td key={c.header} className={cn('px-3 py-2 font-semibold text-[var(--an-ink)]', c.type === 'money' || c.type === 'number' ? 'tabular whitespace-nowrap text-right' : '')}>
                  {display(row[i], c)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Empty({ title, body }: { title: string; body?: string }) {
  return (
    <div className="grid place-items-center rounded-2xl border border-dashed border-[var(--an-line)] px-6 py-10 text-center">
      <p className="text-[14px] font-bold text-[var(--an-ink)]">{title}</p>
      {body && <p className="mt-1 max-w-md text-[12.5px] font-semibold text-[var(--an-muted)]">{body}</p>}
    </div>
  );
}

/** A card holding a chart, with the same figures available as a table. */
export function Card({
  title,
  subtitle,
  actions,
  table,
  className,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  /** Shown instead of the chart when "Table" is on. */
  table?: Report;
  className?: string;
  children: ReactNode;
}) {
  const [asTable, setAsTable] = useState(false);
  return (
    <motion.section variants={fadeUp} aria-label={title} className={cn('an-card flex min-w-0 flex-col p-4 sm:p-5', className)}>
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[18px] font-semibold leading-tight text-[var(--an-ink)]">{title}</h2>
          {subtitle && <p className="mt-0.5 text-[12px] font-semibold text-[var(--an-muted)]">{subtitle}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {actions}
          {table && table.rows.length > 0 && (
            <button type="button" aria-pressed={asTable} onClick={() => setAsTable((v) => !v)} className="an-chip focus-ring">
              <Table2 className="size-3.5" /> Table
            </button>
          )}
        </div>
      </header>
      {asTable && table ? <Table report={table} /> : children}
    </motion.section>
  );
}
