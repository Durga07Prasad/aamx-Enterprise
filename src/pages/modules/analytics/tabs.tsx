import { useState } from 'react';
import { Link } from 'react-router';
import { motion } from 'motion/react';
import { AlertTriangle, ArrowRight, CircleAlert, Lightbulb } from 'lucide-react';
import { attention, headline, type Attention } from '../../../lib/analytics/insights';
import type { Summary } from '../../../lib/analytics/metrics';
import { inRange, sum, type Filters, type Records } from '../../../lib/analytics/model';
import { autoGrain, buckets, type Grain } from '../../../lib/analytics/period';
import * as T from '../../../lib/analytics/tables';
import { cohorts, expensesByType } from '../../../lib/analytics/views';
import { formatCompactINR, formatINR, formatNumber } from '../../../lib/format';
import { modulePath } from '../../../lib/modules';
import { fadeUp, stagger } from '../../../lib/motion';
import { Funnel, Legend, RankBars, SplitBar, TrendChart } from './charts';
import { Card, Delta, Empty, Formula, Kpi, showValue, Table } from './parts';

export interface TabProps {
  records: Records;
  filters: Filters;
  costs: Map<string, number>;
  compare: boolean;
  now: Summary;
  before: Summary;
  views: T.Views;
  /** Opens the sale invoices behind a figure. */
  drill: (kind: 'product' | 'customer' | 'state', key: string, label: string) => void;
}

/** A button into the part of the website where these records live. */
function Open({ module, children }: { module: string; children: string }) {
  return (
    <Link to={modulePath(module)} className="an-chip focus-ring">
      {children} <ArrowRight className="size-3.5" />
    </Link>
  );
}

function Grid({ children, className }: { children: React.ReactNode; className: string }) {
  return (
    <motion.div variants={stagger(0.06)} className={className}>
      {children}
    </motion.div>
  );
}

function Figure({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: 'bad' | 'good' }) {
  return (
    <motion.div variants={fadeUp} className="an-card p-4 sm:p-5">
      <p className="text-[11.5px] font-extrabold uppercase tracking-[0.12em] text-[var(--an-muted)]">{label}</p>
      <p className={`mt-1.5 font-display text-[26px] font-semibold leading-tight ${tone === 'bad' ? 'text-[var(--an-bad)]' : tone === 'good' ? 'text-[var(--an-good)]' : 'text-[var(--an-ink)]'}`}>{value}</p>
      {note && <p className="mt-1 text-[11.5px] font-semibold text-[var(--an-muted)]">{note}</p>}
    </motion.div>
  );
}

const TONE: Record<Attention['tone'], { icon: typeof AlertTriangle; color: string; word: string }> = {
  bad: { icon: CircleAlert, color: 'var(--an-bad)', word: 'Urgent' },
  warn: { icon: AlertTriangle, color: 'var(--an-s2)', word: 'Check' },
  info: { icon: Lightbulb, color: 'var(--an-s1)', word: 'Idea' },
};

/** Sales over time, this period against the one before. */
function RevenueTrend({ records, filters, costs, compare, className }: TabProps & { className?: string }) {
  const [grain, setGrain] = useState<Grain>(() => autoGrain(filters));
  const points = T.trend(records, filters, costs, grain);
  const series = [
    { name: 'This period', values: points.map((p) => p.now.revenue), color: 'var(--an-s1)' },
    ...(compare ? [{ name: 'Period before', values: points.map((p) => p.before?.revenue ?? 0), color: 'var(--an-before)', muted: true }] : []),
  ];
  return (
    <Card
      title="Revenue trend"
      subtitle="Sale invoices, before GST"
      className={className}
      table={T.trendTable(points)}
      actions={
        <div role="group" aria-label="Group by" className="flex gap-1">
          {(['day', 'week', 'month'] as const).map((g) => (
            <button key={g} type="button" aria-pressed={grain === g} onClick={() => setGrain(g)} className="an-chip focus-ring capitalize">
              {g}
            </button>
          ))}
        </div>
      }
    >
      {compare && <Legend items={series} />}
      <TrendChart labels={points.map((p) => p.label)} titles={points.map((p) => p.title)} series={series} format={formatINR} axis={formatCompactINR} label="Revenue over time" />
    </Card>
  );
}

export function Overview(props: TabProps) {
  const { records, filters, costs, compare, now, before, views } = props;
  const points = T.trend(records, filters, costs);
  const spark = (pick: (s: Summary) => number | null) => points.map((p) => pick(p.now) ?? 0);
  const lines = headline(now, before, views.sales, views.customers.receivable, filters);
  const todo = attention(records, now, views.customers, views.stock, views.sales);

  return (
    <Grid className="space-y-4">
      <Grid className="grid gap-4 lg:grid-cols-5">
        <motion.section
          variants={fadeUp}
          aria-label="Revenue"
          className="relative overflow-hidden rounded-[22px] p-6 text-[#FFF8EC] lg:col-span-2"
          style={{ background: 'radial-gradient(120% 90% at 100% 0%, rgba(244,163,0,.34), transparent 55%), linear-gradient(140deg,#1F4D2B,#0F2A19)' }}
        >
          <p className="flex items-center gap-1.5 text-[12px] font-extrabold uppercase tracking-[0.16em] text-[#EAD7A6]">Revenue</p>
          <p className="mt-2 font-display text-[52px] font-semibold leading-none">{formatINR(now.revenue)}</p>
          {compare && (
            <p className="mt-2 rounded-full bg-white/10 px-3 py-1 [--an-bad:#ffb59a] [--an-good:#8ee6b8] [--an-muted:#e9dfc4] w-fit">
              <Delta metric="revenue" now={now.revenue} before={before.revenue} />
            </p>
          )}
          <div className="mt-5 space-y-2 border-t border-white/15 pt-4 text-[13.5px] font-medium leading-relaxed text-[#F4ECD8]">
            {lines.map((l) => (
              <p key={l}>{l}</p>
            ))}
          </div>
        </motion.section>
        <RevenueTrend {...props} className="lg:col-span-3" />
      </Grid>

      <Grid className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Kpi metric="grossProfit" value={now.grossProfit} before={before.grossProfit} compare={compare} trend={spark((s) => s.grossProfit)} note={now.coverage < 0.999 ? `On ${Math.round(now.coverage * 100)}% of sales` : undefined} />
        <Kpi metric="netProfit" value={now.netProfit} before={before.netProfit} compare={compare} trend={spark((s) => s.netProfit)} note={now.netProfit === null ? 'Whole company only' : now.coverage < 0.999 ? 'Incomplete: see below' : undefined} />
        <Kpi metric="orders" value={now.orders} before={before.orders} compare={compare} trend={spark((s) => s.orders)} />
        <Kpi metric="activeCustomers" value={now.activeCustomers} before={before.activeCustomers} compare={compare} trend={spark((s) => s.activeCustomers)} />
        <Kpi metric="averageOrder" value={now.averageOrder} before={before.averageOrder} compare={compare} trend={spark((s) => s.averageOrder)} />
      </Grid>

      <Card title="Needs your attention" subtitle="Read from today’s records">
        {todo.length === 0 ? (
          <Empty title="Nothing needs attention" />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {todo.map((a) => {
              const { icon: Icon, color, word } = TONE[a.tone];
              return (
                <li key={a.title} className="flex gap-3 rounded-2xl border border-[var(--an-line)] p-4">
                  <Icon className="mt-0.5 size-5 shrink-0" style={{ color }} />
                  <div className="min-w-0">
                    <p className="text-[14px] font-extrabold text-[var(--an-ink)]">
                      <span className="sr-only">{word}: </span>
                      {a.title}
                    </p>
                    <p className="mt-0.5 text-[12.5px] font-semibold leading-snug text-[var(--an-muted)]">{a.detail}</p>
                    {a.action && (
                      <div className="mt-2.5">
                        <Open module={a.action.module}>{a.action.label}</Open>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </Grid>
  );
}

export function Sales(props: TabProps) {
  const { views, drill, filters } = props;
  const { sales } = views;
  const none = <Empty title="No sales in this period" />;
  const notes = sales.pipelineNotes;
  return (
    <Grid className="space-y-4">
      <RevenueTrend key={`${filters.from}${filters.to}`} {...props} />
      <Grid className="grid gap-4 lg:grid-cols-2">
        <Card title="Sales by product" subtitle={sales.quantity ? `Sold: ${sales.quantity} · select a bar for its invoices` : undefined} table={T.productTable(views)} actions={<Open module="new-products">Products</Open>}>
          {sales.products.length ? <RankBars rows={sales.products} format={formatINR} onSelect={(id) => drill('product', id, sales.products.find((p) => p.key === id)!.label)} /> : none}
        </Card>
        <Card title="Sales by customer" subtitle="Select a bar for its invoices" table={T.buyerTable(views)} actions={<Open module="sales-management">Sales Management</Open>}>
          {sales.customers.length ? <RankBars rows={sales.customers.slice(0, 8)} format={formatINR} onSelect={(id) => drill('customer', id, sales.customers.find((c) => c.key === id)!.label)} /> : none}
        </Card>
        <Card title="Quotation to sale" subtitle="How far quotations travel" table={T.pipelineTable(views)} actions={<Open module="new-estimate">Quotations</Open>}>
          {sales.pipeline[0]!.count ? <Funnel stages={sales.pipeline} format={formatINR} /> : <Empty title="No quotations in this period" />}
          <p className="mt-4 text-[12px] font-semibold text-[var(--an-muted)]">
            {notes.openQuotes} open {notes.openQuotes === 1 ? 'quotation' : 'quotations'} · {notes.directProformas} {notes.directProformas === 1 ? 'proforma' : 'proformas'} made without a quotation · {notes.awaitingApproval} awaiting credit approval
          </p>
        </Card>
        <Card title="Sales by state" subtitle="From the customer’s GSTIN" table={T.stateTable(views)}>
          {sales.states.length ? <RankBars rows={sales.states} format={formatINR} onSelect={(s) => drill('state', s, s)} /> : none}
        </Card>
      </Grid>
    </Grid>
  );
}

export function Customers(props: TabProps) {
  const { records, filters, views, drill } = props;
  const { customers } = views;
  const loyal = T.loyalty(records, filters);
  const cohortRows = cohorts(records.invoices, filters.to);
  const buyers = customers.rows.filter((r) => r.orders);
  const owing = customers.ageing.reduce((s, a) => s + a.value, 0);
  const series = [
    { name: 'New customers', values: loyal.map((p) => p.fresh), color: 'var(--an-s1)' },
    { name: 'Returning', values: loyal.map((p) => p.returning), color: 'var(--an-s2)' },
  ];
  return (
    <Grid className="space-y-4">
      <Grid className="grid gap-4 sm:grid-cols-3">
        <Figure label="Active customers" value={String(buyers.length)} note={`of ${customers.rows.length} on file`} />
        <motion.div variants={fadeUp} className="an-card p-4 sm:p-5">
          <p className="flex items-center gap-1.5 text-[11.5px] font-extrabold uppercase tracking-[0.12em] text-[var(--an-muted)]">
            Average sales per customer <Formula metric="averagePerCustomer" />
          </p>
          <p className="mt-1.5 font-display text-[26px] font-semibold leading-tight">{customers.averagePerCustomer === null ? 'Not available' : showValue('averagePerCustomer', customers.averagePerCustomer)}</p>
        </motion.div>
        <motion.div variants={fadeUp} className="an-card p-4 sm:p-5">
          <p className="flex items-center gap-1.5 text-[11.5px] font-extrabold uppercase tracking-[0.12em] text-[var(--an-muted)]">
            To collect <Formula metric="receivable" />
          </p>
          <p className="mt-1.5 font-display text-[26px] font-semibold leading-tight">{formatINR(customers.receivable)}</p>
        </motion.div>
      </Grid>
      <Grid className="grid gap-4 lg:grid-cols-2">
        <Card title="New and returning" subtitle="Customers buying in each period" table={T.loyaltyTable(loyal)} actions={<Open module="customer-database">Customer Database</Open>}>
          <Legend items={series} />
          <TrendChart kind="columns" whole labels={loyal.map((p) => p.label)} titles={loyal.map((p) => p.title)} series={series} format={formatNumber} axis={formatNumber} label="New and returning customers" height={220} />
        </Card>
        <Card title="How old is the money owed" subtitle="Unpaid invoices with GST; receipts settle the oldest first" table={T.ageingTable(views)} actions={<Open module="new-receipt">Record a receipt</Open>}>
          {owing > 0 ? <SplitBar parts={customers.ageing} format={formatINR} /> : <Empty title="Nothing is owed to you" />}
        </Card>
      </Grid>
      <Card title="Customers" subtitle="Select a name for their invoices" table={T.receivableTable(views)} actions={<Open module="customer-ledger">Customer Ledger</Open>}>
        {customers.rows.length === 0 ? (
          <Empty title="No customers" />
        ) : (
          <ul className="space-y-1">
            {customers.rows.map((r) => {
              const used = r.creditLimit > 0 ? Math.max(0, r.outstanding) / r.creditLimit : r.outstanding > 0 ? 1 : 0;
              return (
                <li key={r.id}>
                  <button type="button" onClick={() => drill('customer', r.id, r.name)} className="focus-ring grid w-full grid-cols-2 items-center gap-x-4 gap-y-1 rounded-xl px-2 py-2.5 text-left hover:bg-[var(--an-hover)] md:grid-cols-[minmax(0,1fr)_140px_140px_220px]">
                    <span className="truncate text-[14px] font-bold">{r.name}</span>
                    <span className="tabular text-right text-[13px] font-extrabold">{formatINR(r.revenue)}<span className="block text-[11px] font-semibold text-[var(--an-muted)]">revenue</span></span>
                    <span className="tabular text-[13px] font-extrabold md:text-right">{formatINR(r.outstanding)}<span className="block text-[11px] font-semibold text-[var(--an-muted)]">to collect</span></span>
                    <span>
                      <span className="block h-2 overflow-hidden rounded-full bg-[var(--an-track)]">
                        <span className="block h-full rounded-full" style={{ width: `${Math.min(100, used * 100)}%`, background: used > 1 ? 'var(--an-bad)' : 'var(--an-s1)' }} />
                      </span>
                      <span className="mt-1 block text-[11px] font-semibold text-[var(--an-muted)]">
                        {used > 1 ? 'Over' : `${Math.round(used * 100)}% of`} credit limit {formatINR(r.creditLimit)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <Card title="Do customers come back?" subtitle="By month of first purchase: the share who bought again in later months" table={T.cohortTable(cohortRows)}>
        {cohortRows.length === 0 || cohortRows.every((c) => c.kept.filter((k) => k !== null).length < 2) ? (
          <Empty title="Needs at least two months of sales" body="Once invoices span more than one month, this shows how many first-time buyers return." />
        ) : (
          <Table report={T.cohortTable(cohortRows)} />
        )}
      </Card>
    </Grid>
  );
}

export function Suppliers({ views, filters }: TabProps) {
  const { suppliers } = views;
  const points = buckets(filters, autoGrain(filters) === 'month' ? 'month' : 'week');
  const bought = points.map((b) => sum(suppliers.purchases.filter((p) => inRange(p.date, b)), (p) => p.totalAmount));
  return (
    <Grid className="space-y-4">
      <Grid className="grid gap-4 sm:grid-cols-3">
        <Figure label="Purchases" value={formatINR(suppliers.total)} note={suppliers.quantity || 'Nothing bought in this period'} />
        <Figure label="Paid on purchase entries" value={formatINR(suppliers.paid)} />
        <Figure label="Balance on purchase entries" value={formatINR(suppliers.balance)} tone={suppliers.balance > 0 ? 'bad' : undefined} />
      </Grid>
      <Grid className="grid gap-4 lg:grid-cols-2">
        <Card title="Purchases over time" subtitle="With GST" actions={<Open module="purchase-management">Purchase Management</Open>}>
          <TrendChart kind="columns" labels={points.map((p) => p.label)} titles={points.map((p) => p.title)} series={[{ name: 'Purchases', values: bought, color: 'var(--an-s2)' }]} format={formatINR} axis={formatCompactINR} label="Purchases over time" />
        </Card>
        <Card title="Bought from each factory" table={T.factoryTable(views)} actions={<Open module="agent-database">Agent Database</Open>}>
          {suppliers.factories.length ? <RankBars rows={suppliers.factories} format={formatINR} color="var(--an-s2)" /> : <Empty title="No purchases in this period" />}
        </Card>
        <Card title="What was bought" subtitle="Value before GST, with the average rate" table={T.boughtTable(views)}>
          {suppliers.products.length ? (
            <RankBars rows={suppliers.products.map((p) => ({ ...p, note: `${p.note} · average ${formatINR(p.rate)} per ${p.unit}` }))} format={formatINR} color="var(--an-s2)" />
          ) : (
            <Empty title="No purchases in this period" />
          )}
        </Card>
        <Card title="Factory balances" subtitle="All time: purchases against what was paid. Below zero is an advance.">
          {suppliers.payable.length ? <Table report={T.payableTable(views)} /> : <Empty title="No factory dealings yet" />}
          <p className="mt-3 text-[11.5px] font-semibold text-[var(--an-muted)]">{T.payableTable(views).note}</p>
        </Card>
      </Grid>
    </Grid>
  );
}

export function Stock({ views }: TabProps) {
  const { stock } = views;
  const rows = stock.rows.map((r) => ({ key: r.key, label: `${r.name} (${r.unit})`, value: r.remaining, note: r.remaining < 0 ? '⚠ Below zero: more sold than purchased' : r.daysOfCover !== null ? `About ${r.daysOfCover} days left at this period’s rate of sale` : `Bought ${formatNumber(r.purchased)} · sold ${formatNumber(r.sold)}` }));
  return (
    <Grid className="space-y-4">
      <Grid className="grid gap-4 sm:grid-cols-3">
        <motion.div variants={fadeUp} className="an-card p-4 sm:p-5">
          <p className="flex items-center gap-1.5 text-[11.5px] font-extrabold uppercase tracking-[0.12em] text-[var(--an-muted)]">
            Stock value at cost <Formula metric="stockValue" />
          </p>
          <p className="mt-1.5 font-display text-[26px] font-semibold leading-tight">{formatINR(stock.value)}</p>
        </motion.div>
        <Figure label="Items below zero" value={String(stock.short.length)} tone={stock.short.length ? 'bad' : 'good'} note={stock.short.length ? 'Check purchases and test invoices' : 'All stock adds up'} />
        <Figure label="Samples given" value={formatINR(stock.sampleCost)} note={stock.samples ? `${stock.samples} issues · ${stock.sampledQuantity}` : 'No samples in this period'} />
      </Grid>
      <Grid className="grid gap-4 lg:grid-cols-2">
        <Card title="Stock remaining" subtitle="Every purchase, sale and sample up to the end date" actions={<Open module="inventory">Inventory</Open>}>
          {rows.length ? (
            <ul className="space-y-3">
              {rows.map((r) => (
                <li key={r.key}>
                  <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
                    <span className="truncate font-bold">{r.label}</span>
                    <span className="tabular shrink-0 font-extrabold" style={{ color: r.value < 0 ? 'var(--an-bad)' : undefined }}>{formatNumber(r.value)}</span>
                  </div>
                  <div className="mt-1.5 h-2 rounded-full bg-[var(--an-track)]">
                    <div className="h-full rounded-full" style={{ width: `${Math.max(1.5, (Math.abs(r.value) / Math.max(1, ...rows.map((x) => Math.abs(x.value)))) * 100)}%`, background: r.value < 0 ? 'var(--an-bad)' : 'var(--an-s1)' }} />
                  </div>
                  <p className="mt-1 text-[11.5px] font-semibold text-[var(--an-muted)]">{r.note}</p>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="No stock yet" body="Stock appears once a purchase is entered." />
          )}
        </Card>
        <Card title="Stock ledger" actions={<Open module="sample-issue">Sample Issue</Open>}>
          {rows.length ? <Table report={T.stockReportTable(views)} /> : <Empty title="No stock yet" />}
          {stock.idle.length > 0 && <p className="mt-3 text-[11.5px] font-semibold text-[var(--an-muted)]">Never bought or sold: {stock.idle.map((p) => p.name).join(', ')}.</p>}
        </Card>
      </Grid>
    </Grid>
  );
}

export function Finance(props: TabProps) {
  const { records, filters, costs, compare, now, before } = props;
  const points = T.cashFlow(records, filters, costs);
  const series = [
    { name: 'Received (receipts)', values: points.map((p) => p.now.collected), color: 'var(--an-s1)' },
    { name: 'Paid out (vouchers)', values: points.map((p) => p.now.paidOut), color: 'var(--an-s2)' },
  ];
  const expenses = expensesByType(records, filters);
  const active = points.filter((p) => p.now.collected || p.now.paidOut);
  const burn = active.length && now.netCash < 0 ? -now.netCash / active.length : 0;
  const unit = autoGrain(filters) === 'month' ? 'month' : 'week';
  return (
    <Grid className="space-y-4">
      <Grid className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Kpi metric="collected" value={now.collected} before={before.collected} compare={compare} />
        <Kpi metric="paidOut" value={now.paidOut} before={before.paidOut} compare={compare} />
        <Kpi metric="netCash" value={now.netCash} before={before.netCash} compare={compare} />
        <Kpi metric="grossMargin" value={now.grossMargin} before={before.grossMargin} compare={compare} />
        <Kpi metric="netMargin" value={now.netMargin} before={before.netMargin} compare={compare} />
      </Grid>
      <Card title="Cash flow" subtitle="Money in against money out" table={T.cashTable(points)} actions={<><Open module="receipts-management">Receipts</Open><Open module="voucher-management">Vouchers</Open></>}>
        <Legend items={series} />
        <TrendChart kind="columns" labels={points.map((p) => p.label)} titles={points.map((p) => p.title)} series={series} format={formatINR} axis={formatCompactINR} label="Money received and paid out" />
        <p className="mt-3 text-[12px] font-semibold text-[var(--an-muted)]">
          {burn ? `Cash burn: about ${formatINR(Math.round(burn))} a ${unit} in the ${unit}s with money moving. ` : ''}Runway can’t be worked out: the bank balance isn’t recorded on this website.
        </p>
      </Card>
      <Grid className="grid gap-4 lg:grid-cols-3">
        <Card title="From revenue to profit" table={T.profitTable(now)}>
          <Table report={T.profitTable(now)} />
          {now.coverage < 0.999 && <p className="mt-3 text-[11.5px] font-semibold text-[var(--an-bad)]">Some sales have no purchase cost, so profit is incomplete.</p>}
        </Card>
        <Card title="Where the money goes" subtitle="Vouchers by type" table={T.expenseTable(records, filters)} actions={<Open module="new-voucher">New voucher</Open>}>
          {expenses.length ? <RankBars rows={expenses} format={formatINR} color="var(--an-s2)" /> : <Empty title="No vouchers in this period" />}
        </Card>
        <Card title="GST" subtitle="An estimate to plan with, not a return">
          <Table report={T.gstTable(now)} />
        </Card>
      </Grid>
    </Grid>
  );
}
