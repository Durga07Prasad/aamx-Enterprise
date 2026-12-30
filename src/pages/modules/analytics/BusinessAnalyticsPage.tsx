import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { motion } from 'motion/react';
import { BarChart3, Boxes, FileSpreadsheet, IndianRupee, Moon, Printer, ShoppingBag, Sun, Truck, Users, type LucideIcon } from 'lucide-react';
import { useUser } from '../../../auth/AuthContext';
import { Sheet } from '../../../components/ui/Sheet';
import { usePrint } from '../../../components/ui/Print';
import { useAnalyticsData } from '../../../data/analytics';
import { downloadCsv, type Section } from '../../../lib/analytics/csv';
import { METRICS, summarise } from '../../../lib/analytics/metrics';
import { documentsIn, netValue, stateOf, sum, unitCosts, type Filters } from '../../../lib/analytics/model';
import { PRESETS, presetRange, previousRange, type Preset } from '../../../lib/analytics/period';
import * as T from '../../../lib/analytics/tables';
import { cohorts } from '../../../lib/analytics/views';
import { formatDate, formatINR, todayISODate } from '../../../lib/format';
import { modulePath } from '../../../lib/modules';
import { fadeUp, stagger } from '../../../lib/motion';
import { moduleCrumbs } from '../shared';
import type { ModuleProps } from '../types';
import { ReportDocument } from '../reports/ReportDocument';
import { PageHeader } from '../../../components/ui/layout';
import { Customers, Finance, Overview, Sales, Stock, Suppliers, type TabProps } from './tabs';
import './analytics.css';

const TABS = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'sales', label: 'Sales', icon: ShoppingBag },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'suppliers', label: 'Suppliers', icon: Truck },
  { id: 'stock', label: 'Stock', icon: Boxes },
  { id: 'finance', label: 'Finance', icon: IndianRupee },
] as const satisfies readonly { id: string; label: string; icon: LucideIcon }[];
type TabId = (typeof TABS)[number]['id'];

const VIEW: Record<TabId, (p: TabProps) => React.ReactNode> = { overview: Overview, sales: Sales, customers: Customers, suppliers: Suppliers, stock: Stock, finance: Finance };

/** Nothing in this app records these, so they are named, not estimated. */
const NOT_TRACKED = ['Marketing spend and channels', 'Customer acquisition cost', 'Sales targets', 'Dispatch and fulfilment time', 'Returns and wastage', 'Bank balance (for runway)'];

const THEME_KEY = 'aamx-analytics-theme';
const savedTheme = () => {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
};

interface Drill {
  kind: 'product' | 'customer' | 'state';
  key: string;
  label: string;
}

export default function BusinessAnalyticsPage({ mod }: ModuleProps) {
  const user = useUser();
  const records = useAnalyticsData();
  const { print, portal } = usePrint();
  const [params, setParams] = useSearchParams();
  const tab: TabId = TABS.find((t) => t.id === params.get('tab'))?.id ?? 'overview';

  const [theme, setTheme] = useState(savedTheme);
  const [preset, setPreset] = useState<Preset>('fy');
  const [custom, setCustom] = useState(() => presetRange('fy'));
  const [productId, setProductId] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [state, setState] = useState('');
  const [compare, setCompare] = useState(true);
  const [drilled, setDrilled] = useState<Drill | null>(null);

  const range = preset === 'custom' ? custom : presetRange(preset);
  const valid = !!range.from && !!range.to && range.from <= range.to;
  const filters: Filters = { ...(valid ? range : presetRange('fy')), productId, customerId, state };

  const costs = useMemo(() => unitCosts(records.purchases), [records.purchases]);
  const now = summarise(records, filters, costs);
  const before = summarise(records, { ...filters, ...previousRange(filters) }, costs);
  const views = T.buildViews(records, filters, costs);

  const states = [...new Set(records.customers.map((c) => stateOf(c.gstNumber)))].sort();
  const narrowed = [
    records.products.find((p) => p.id === productId)?.name,
    records.customers.find((c) => c.id === customerId)?.companyName,
    state,
  ].filter(Boolean);
  const period = `${formatDate(filters.from)} to ${formatDate(filters.to)}${narrowed.length ? ` · ${narrowed.join(' · ')}` : ''}`;
  const label = TABS.find((t) => t.id === tab)!.label;

  const chooseTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* private window: the choice lasts for this visit */
    }
  };

  /** The open tab's figures, for CSV and PDF. */
  const sections = (): Section[] => {
    const cash = () => T.cashFlow(records, filters, costs);
    switch (tab) {
      case 'sales':
        return [
          { heading: 'Revenue trend', report: T.trendTable(T.trend(records, filters, costs)) },
          { heading: 'Sales by product', report: T.productTable(views) },
          { heading: 'Sales by customer', report: T.buyerTable(views) },
          { heading: 'Quotation to sale', report: T.pipelineTable(views) },
          { heading: 'Sales by state', report: T.stateTable(views) },
          { heading: 'Invoices', report: T.invoiceTable(views.sales.invoices) },
        ];
      case 'customers':
        return [
          { heading: 'Customers', report: T.receivableTable(views) },
          { heading: 'Age of unpaid invoices', report: T.ageingTable(views) },
          { heading: 'New and returning', report: T.loyaltyTable(T.loyalty(records, filters)) },
          { heading: 'Returning by month of first purchase', report: T.cohortTable(cohorts(records.invoices, filters.to)) },
        ];
      case 'suppliers':
        return [
          { heading: 'Bought from each factory', report: T.factoryTable(views) },
          { heading: 'What was bought', report: T.boughtTable(views) },
          { heading: 'Factory balances', report: T.payableTable(views) },
        ];
      case 'stock':
        return [{ heading: 'Stock ledger', report: T.stockReportTable(views) }];
      case 'finance':
        return [
          { heading: 'From revenue to profit', report: T.profitTable(now) },
          { heading: 'Cash flow', report: T.cashTable(cash()) },
          { heading: 'Expenses', report: T.expenseTable(records, filters) },
          { heading: 'GST', report: T.gstTable(now) },
        ];
      default:
        return [
          { heading: 'Headline figures', report: T.headlineTable(now, before) },
          { heading: 'Revenue trend', report: T.trendTable(T.trend(records, filters, costs)) },
        ];
    }
  };

  const fileName = `AamX-Analytics-${label}-${filters.from}-to-${filters.to}`;
  const printPage = () => {
    const [first, ...more] = sections();
    const summary = (['revenue', 'grossProfit', 'netProfit', 'orders'] as const).map((id) => ({
      label: METRICS[id].label,
      value: now[id] === null ? 'Not available' : id === 'orders' ? String(now[id]) : formatINR(now[id]!),
    }));
    print(<ReportDocument title={`Business analytics · ${label}`} period={period} preparedBy={user.name} heading={first!.heading} report={{ ...first!.report, summary }} more={more} />, fileName);
  };

  const View = VIEW[tab];
  const matching = drilled
    ? documentsIn(records.invoices, {
        ...filters,
        ...(drilled.kind === 'product' ? { productId: drilled.key } : drilled.kind === 'customer' ? { customerId: drilled.key } : { state: drilled.key }),
      }).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
    : [];

  const select = (id: string, title: string, value: string, onChange: (v: string) => void, options: { value: string; label: string }[]) => (
    <label htmlFor={id} className="block min-w-0">
      <span className="mb-1 block text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-[var(--an-muted)]">{title}</span>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="an-input">
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
  const date = (id: string, title: string, key: 'from' | 'to') => (
    <label htmlFor={id} className="block min-w-0">
      <span className="mb-1 block text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-[var(--an-muted)]">{title}</span>
      <input id={id} type="date" value={custom[key]} max={todayISODate()} onChange={(e) => setCustom((c) => ({ ...c, [key]: e.target.value }))} className="an-input" />
    </label>
  );

  return (
    <motion.div variants={stagger(0.06)} initial="hidden" animate="show">
      <PageHeader crumbs={moduleCrumbs(user.role, mod)} title={mod.label} />

      <motion.div variants={fadeUp} className="an p-3 sm:p-5" data-theme={theme}>
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div role="tablist" aria-label="Sections" className="flex gap-1.5 overflow-x-auto pb-1">
            {TABS.map(({ id, label: name, icon: Icon }) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} aria-pressed={tab === id} onClick={() => setParams(id === 'overview' ? {} : { tab: id }, { replace: true })} className="an-chip focus-ring !py-2 !text-[13px]">
                <Icon className="size-4" /> {name}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={chooseTheme} aria-pressed={theme === 'dark'} className="an-chip focus-ring">
              {theme === 'dark' ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />} {theme === 'dark' ? 'Light' : 'Dark'}
            </button>
            <button type="button" onClick={() => downloadCsv(fileName, `AamX Enterprises · Business analytics · ${label} · ${period}`, sections())} className="an-chip focus-ring">
              <FileSpreadsheet className="size-3.5" /> Export CSV
            </button>
            <button type="button" onClick={printPage} className="an-chip focus-ring">
              <Printer className="size-3.5" /> Export PDF
            </button>
          </div>
        </div>

        <div className="an-card mb-4 grid grid-cols-2 gap-3 p-3 sm:p-4 md:grid-cols-4">
          {select('an-period', 'Period', preset, (v) => setPreset(v as Preset), PRESETS.map((p) => ({ value: p.id, label: p.label })))}
          {preset === 'custom' && (
            <>
              {date('an-from', 'From', 'from')}
              {date('an-to', 'To', 'to')}
            </>
          )}
          {select('an-product', 'Product', productId, setProductId, [{ value: '', label: 'All products' }, ...records.products.map((p) => ({ value: p.id, label: p.name }))])}
          {select('an-customer', 'Customer', customerId, setCustomerId, [{ value: '', label: 'All customers' }, ...records.customers.map((c) => ({ value: c.id, label: c.companyName }))])}
          {select('an-state', 'State', state, setState, [{ value: '', label: 'All states' }, ...states.map((s) => ({ value: s, label: s }))])}
          <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 md:col-span-4">
            <p className="text-[12px] font-semibold text-[var(--an-muted)]">
              {valid ? period : 'Choose a “from” date on or before the “to” date. Showing this financial year.'}
            </p>
            <label className="flex items-center gap-2 text-[12px] font-extrabold">
              <input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} className="size-4 accent-[var(--an-s1)]" />
              Compare with the period before
            </label>
          </div>
        </div>

        <motion.div key={tab} variants={stagger(0.06)} initial="hidden" animate="show">
          <View records={records} filters={filters} costs={costs} compare={compare} now={now} before={before} views={views} drill={(kind, key, name) => setDrilled({ kind, key, label: name })} />
        </motion.div>

        <p className="mt-5 px-1 text-[11.5px] font-semibold leading-relaxed text-[var(--an-muted)]">
          Worked out live from your records. Not recorded on this website, so not shown: {NOT_TRACKED.join(' · ')}.
        </p>
      </motion.div>

      <Sheet open={!!drilled} onClose={() => setDrilled(null)} size="lg" title={drilled?.label ?? ''} subtitle={<span className="font-semibold">{period}</span>}>
        {drilled && (
          <>
            <p className="mb-3 text-[14px] font-bold text-ink">
              {matching.length} {matching.length === 1 ? 'invoice' : 'invoices'} · {formatINR(sum(matching, netValue))} before GST
            </p>
            {matching.length === 0 ? (
              <p className="text-[13.5px] font-semibold text-ink-soft">No sale invoices in this period.</p>
            ) : (
              <ul className="divide-y divide-gold/25">
                {matching.map((i) => (
                  <li key={i.id} className="flex items-baseline justify-between gap-4 py-3">
                    <div className="min-w-0">
                      <p className="font-display text-[15px] font-semibold text-leaf">{i.id}</p>
                      <p className="truncate text-[12.5px] font-semibold text-ink-soft">
                        {formatDate(i.date)} · {i.billTo.companyName} · {i.items.map((x) => `${x.productName} ${x.qty} ${x.unit}`).join(', ')}
                      </p>
                    </div>
                    <span className="tabular shrink-0 text-[14px] font-extrabold text-ink">{formatINR(netValue(i))}</span>
                  </li>
                ))}
              </ul>
            )}
            <Link to={modulePath('sales-management')} className="mt-4 inline-block text-[13.5px] font-extrabold text-leaf underline">
              Open Sales Management
            </Link>
          </>
        )}
      </Sheet>

      {portal}
    </motion.div>
  );
}
