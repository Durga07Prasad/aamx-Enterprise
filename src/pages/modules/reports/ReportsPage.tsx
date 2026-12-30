import { useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import {
  Banknote,
  BadgeIndianRupee,
  Boxes,
  Building,
  FileChartColumn,
  FileSpreadsheet,
  Landmark,
  Percent,
  Printer,
  ReceiptText,
  ScrollText,
  ShoppingCart,
  TrendingUp,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { useAnalyticsData } from '../../../data/analytics';
import { financialYear } from '../../../data/db';
import { AamwalaButton } from '../../../components/ui/AamwalaButton';
import { Field, SelectInput, TextInput } from '../../../components/ui/form';
import { EmptyState, PageHeader, Panel } from '../../../components/ui/layout';
import { usePrint } from '../../../components/ui/Print';
import { cn } from '../../../lib/cn';
import { downloadExcel } from '../../../lib/excel';
import { formatDate, todayISODate } from '../../../lib/format';
import { fadeUp, stagger } from '../../../lib/motion';
import { dayOf, display, totalsOf, type Column } from '../../../lib/reports';
import { SECTIONS, type ReportView, type SectionId } from '../../../lib/reportSections';
import { moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';
import { ReportDocument } from './ReportDocument';

const ICONS: Record<SectionId, LucideIcon> = {
  sales: ScrollText,
  purchase: ShoppingCart,
  expense: ReceiptText,
  payment: Banknote,
  'customer-due': Users,
  'supplier-due': Building,
  stock: Boxes,
  profit: TrendingUp,
  gst: Percent,
  cash: Landmark,
};

interface Period {
  from: string;
  to: string;
}

/** 1 April to 31 March of "2026-27", stopping at today. */
function yearBounds(year: string): Period {
  const first = Number(year.slice(0, 4));
  const end = `${first + 1}-03-31`;
  const today = todayISODate();
  return { from: `${first}-04-01`, to: end < today ? end : today };
}

/** Every financial year from the first record to this one, newest first. */
function yearsSince(dates: string[]) {
  const current = financialYear(todayISODate());
  const first = dates.reduce((min, d) => (d < min ? d : min), todayISODate());
  const years: string[] = [];
  for (let y = Number(current.slice(0, 4)); y >= Number(financialYear(first).slice(0, 4)); y--) years.push(financialYear(`${y}-04-01`));
  return years;
}

const numeric = (c: Column) => c.type === 'money' || c.type === 'number';

export default function ReportsPage({ mod }: ModuleProps) {
  const user = useUser();
  const records = useAnalyticsData();
  const { print, portal } = usePrint();

  const [sectionId, setSectionId] = useState<SectionId | null>(null);
  const [viewId, setViewId] = useState('');
  const [year, setYear] = useState(() => financialYear(todayISODate()));
  const [draft, setDraft] = useState<Period>(() => yearBounds(financialYear(todayISODate())));
  /** The period of the report on screen; null until Generate is pressed. */
  const [period, setPeriod] = useState<Period | null>(null);
  const [error, setError] = useState<string>();
  const [threshold, setThreshold] = useState('10');
  const [opening, setOpening] = useState('');

  const section = SECTIONS.find((s) => s.id === sectionId);
  const views: readonly ReportView[] = section?.views ?? [];
  const view = views.find((v) => v.id === viewId);
  const SectionIcon = section ? ICONS[section.id] : BadgeIndianRupee;
  const { purchases, vouchers, invoices, receipts, samples } = records;
  const years = yearsSince([...purchases, ...vouchers, ...invoices, ...receipts, ...samples].map((r) => dayOf(r.date)));
  const bounds = yearBounds(year);

  // built from the live records, so it follows any change made meanwhile
  const result =
    view && (!view.dated || period)
      ? view.build({ records, range: period ?? bounds, threshold: Math.max(0, Number(threshold) || 0), opening: Number(opening) || 0 })
      : null;
  const totals = result && totalsOf(result);

  const title = section && view ? `${section.label} report · ${view.label}` : '';
  const periodText = view?.dated && period ? `${formatDate(period.from)} to ${formatDate(period.to)} · Financial year ${year}` : `As on ${formatDate(todayISODate())}`;
  const fileName =
    section && view ? `AamX-${section.label}-${view.label}-${view.dated && period ? `${period.from}-to-${period.to}` : todayISODate()}`.replace(/[^\w.-]+/g, '-') : '';

  const chooseSection = (id: SectionId) => {
    setSectionId(id);
    setViewId(SECTIONS.find((s) => s.id === id)!.views[0]!.id);
    setPeriod(null);
    setError(undefined);
  };

  const chooseYear = (value: string) => {
    setYear(value);
    setDraft(yearBounds(value));
    setPeriod(null);
    setError(undefined);
  };

  const setDate = (key: keyof Period, value: string) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setPeriod(null);
    setError(undefined);
  };

  const generate = (e: FormEvent) => {
    e.preventDefault();
    const { from, to } = draft;
    if (!from || !to) return setError('Choose both dates.');
    if (from > to) return setError('The “from” date must be on or before the “to” date.');
    if (from < bounds.from || to > bounds.to) return setError(`Choose dates between ${formatDate(bounds.from)} and ${formatDate(bounds.to)}.`);
    setPeriod(draft);
  };

  return (
    <motion.div variants={stagger(0.07)} initial="hidden" animate="show">
      <PageHeader crumbs={moduleCrumbs(user.role, mod)} title={mod.label} />

      <motion.div variants={fadeUp} role="group" aria-label="Choose a report" className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {SECTIONS.map(({ id, label }) => {
          const Icon = ICONS[id];
          return (
            <button
              key={id}
              type="button"
              aria-pressed={sectionId === id}
              onClick={() => chooseSection(id)}
              className={cn(
                'focus-ring flex flex-col items-center gap-2 rounded-2xl border px-3 py-4 text-center text-[14px] font-bold transition',
                sectionId === id ? 'border-leaf bg-leaf text-cream' : 'border-gold/40 bg-white/70 text-ink hover:border-gold hover:bg-white',
              )}
            >
              <Icon className="size-[22px]" />
              {label}
            </button>
          );
        })}
      </motion.div>

      {section && (
        <div role="group" aria-label={`${section.label} reports`} className="mb-5 flex flex-wrap gap-2">
          {views.map((v) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={viewId === v.id}
              onClick={() => setViewId(v.id)}
              className={cn(
                'focus-ring rounded-full border px-4 py-2 text-[13px] font-extrabold transition',
                viewId === v.id ? 'border-gold bg-gold/20 text-ink' : 'border-gold/35 bg-white/70 text-ink-soft hover:border-gold hover:text-ink',
              )}
            >
              {v.label}
            </button>
          ))}
        </div>
      )}

      {section && view?.dated && (
        <Panel title={`Generate ${view.label.toLowerCase()}`} icon={SectionIcon} className="mb-6">
          <form onSubmit={generate} noValidate className="grid grid-cols-1 items-end gap-4 sm:grid-cols-[repeat(3,minmax(0,1fr))_auto]">
            <Field id="report-year" label="Financial year">
              <SelectInput id="report-year" value={year} options={years} onChange={(e) => chooseYear(e.target.value)} />
            </Field>
            <Field id="report-from" label="From date">
              <TextInput id="report-from" type="date" value={draft.from} min={bounds.from} max={bounds.to} invalid={!!error} onChange={(e) => setDate('from', e.target.value)} />
            </Field>
            <Field id="report-to" label="To date">
              <TextInput id="report-to" type="date" value={draft.to} min={bounds.from} max={bounds.to} invalid={!!error} onChange={(e) => setDate('to', e.target.value)} />
            </Field>
            <AamwalaButton type="submit" variant="primary" icon={<FileChartColumn className="size-[18px]" />}>
              Generate report
            </AamwalaButton>
          </form>
          {error && (
            <p role="alert" className="mt-3 text-[13px] font-semibold text-ember">
              {error}
            </p>
          )}
        </Panel>
      )}

      {view?.asks && (
        <div className="mb-5 max-w-xs">
          {view.asks === 'threshold' ? (
            <Field id="report-threshold" label="Low stock: at or below">
              <TextInput id="report-threshold" type="number" min="0" value={threshold} onChange={(e) => setThreshold(e.target.value)} />
            </Field>
          ) : (
            <Field id="report-opening" label="Opening balance (₹)">
              <TextInput id="report-opening" type="number" value={opening} placeholder="0" onChange={(e) => setOpening(e.target.value)} />
            </Field>
          )}
        </div>
      )}

      {view && result && (
        <section aria-label={title}>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-[22px] font-semibold text-ink">{title}</h2>
              <p className="text-[13px] font-semibold text-ink-soft">{periodText}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <AamwalaButton
                variant="gold"
                icon={<FileSpreadsheet className="size-[18px]" />}
                disabled={!result.rows.length}
                onClick={() => downloadExcel(fileName, title, result)}
              >
                Export to Excel
              </AamwalaButton>
              <AamwalaButton
                variant="primary"
                icon={<Printer className="size-[18px]" />}
                onClick={() => print(<ReportDocument title={title} period={periodText} report={result} preparedBy={user.name} />, fileName)}
              >
                Print / PDF
              </AamwalaButton>
            </div>
          </div>

          <dl className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {result.summary.map((s) => (
              <div key={s.label} className="glass rounded-2xl px-4 py-3">
                <dt className="text-[11.5px] font-extrabold uppercase tracking-[0.12em] text-ink-soft">{s.label}</dt>
                <dd className="font-display text-[22px] font-semibold tabular text-ink">{s.value}</dd>
              </div>
            ))}
          </dl>

          <Panel bodyClassName="p-0">
            {result.rows.length === 0 ? (
              <EmptyState title={view.dated ? 'Nothing between those dates' : 'Nothing to report'} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[13.5px]">
                  <thead>
                    <tr className="border-b border-gold/30">
                      {result.columns.map((c) => (
                        <th key={c.header} scope="col" className={cn('whitespace-nowrap px-4 py-3 text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink-soft', numeric(c) ? 'text-right' : 'text-left')}>
                          {c.header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.rows.map((row, r) => (
                      <tr key={r} className="border-b border-gold/15 align-top hover:bg-white/60">
                        {result.columns.map((c, i) => (
                          <td
                            key={c.header}
                            className={cn('px-4 py-3 font-semibold text-ink', numeric(c) ? 'whitespace-nowrap text-right tabular' : (c.width ?? 16) > 24 ? 'min-w-[200px]' : 'whitespace-nowrap')}
                          >
                            {display(row[i], c)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                  {totals && (
                    <tfoot>
                      <tr className="border-t-2 border-gold/50 bg-cream/60">
                        {result.columns.map((c, i) => (
                          <td key={c.header} className={cn('whitespace-nowrap px-4 py-3 font-display text-[15px] font-semibold text-ink', numeric(c) && 'text-right tabular')}>
                            {totals[i] === '' ? '' : display(totals[i], c)}
                          </td>
                        ))}
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            )}
          </Panel>
          {result.note && <p className="mt-3 text-[12.5px] font-semibold text-ink-soft">{result.note}</p>}
        </section>
      )}

      {portal}
    </motion.div>
  );
}
