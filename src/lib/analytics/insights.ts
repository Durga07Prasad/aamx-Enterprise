import { formatDate, formatINR } from '../format';
import { change, type Summary } from './metrics';
import { isNarrowed, type Filters, type Records } from './model';
import type { customersView, salesView, stockView } from './views';

/* The plain-English reading of the figures: what happened, and what needs doing. */

export interface Attention {
  tone: 'bad' | 'warn' | 'info';
  title: string;
  detail: string;
  action?: { label: string; module: string };
}

const percent = (n: number) => `${Math.round(Math.abs(n) * 100)}%`;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function headline(now: Summary, before: Summary, sales: ReturnType<typeof salesView>, receivable: number, filters: Filters): string[] {
  const period = `Between ${formatDate(filters.from)} and ${formatDate(filters.to)}`;
  if (!now.orders) return [`${period} there are no sale invoices${isNarrowed(filters) ? ' matching these filters' : ''}.`];

  const lines = [`${period} you billed ${formatINR(now.revenue)} before GST on ${plural(now.orders, 'invoice')} to ${plural(now.activeCustomers, 'customer')}.`];

  const moved = change(now.revenue, before.revenue);
  if (moved === null) lines.push('There are no sales in the period before this one to compare with.');
  else lines.push(`Revenue is ${moved >= 0 ? 'up' : 'down'} ${percent(moved)} on the period before (${formatINR(before.revenue)}), ${before.orders === now.orders ? 'on the same number of invoices' : `with ${plural(now.orders, 'invoice')} against ${before.orders}`}.`);

  const top = sales.products[0];
  if (top && now.revenue) lines.push(`${top.label} brought ${percent(top.value / now.revenue)} of it.`);

  if (now.grossProfit !== null && now.grossMargin !== null) {
    lines.push(
      `Gross profit is ${formatINR(now.grossProfit)}, a ${percent(now.grossMargin)} margin${now.coverage < 0.999 ? `, worked out on the ${percent(now.coverage)} of sales whose purchase cost is known` : ''}.`,
    );
  } else lines.push('Profit can’t be worked out: none of these items has a purchase entry.');

  if (receivable > 0) lines.push(`${formatINR(receivable)} including GST is still to be collected.`);
  return lines;
}

export function attention(
  records: Records,
  now: Summary,
  customers: ReturnType<typeof customersView>,
  stock: ReturnType<typeof stockView>,
  sales: ReturnType<typeof salesView>,
): Attention[] {
  const out: Attention[] = [];

  if (stock.short.length) {
    out.push({
      tone: 'bad',
      title: 'Stock shows less than zero',
      detail: `${stock.short.map((r) => `${r.name} (${r.remaining.toLocaleString('en-IN')} ${r.unit})`).join(', ')}. More was sold than purchased: enter the missing purchases, or delete invoices that were only tests.`,
      action: { label: 'Enter a purchase', module: 'new-purchase' },
    });
  }

  if (now.coverage < 0.999) {
    out.push({
      tone: 'warn',
      title: 'Profit is incomplete',
      detail: `${percent(1 - now.coverage)} of revenue is for items with no purchase entry in the same unit, so their cost is unknown.`,
      action: { label: 'Enter a purchase', module: 'new-purchase' },
    });
  }

  const owing = customers.rows.filter((r) => r.outstanding > 0);
  if (owing.length) {
    const late = customers.ageing.slice(1).reduce((s, b) => s + b.value, 0);
    out.push({
      tone: late > 0 ? 'bad' : 'warn',
      title: `${formatINR(customers.receivable)} to collect`,
      detail: `From ${plural(owing.length, 'customer')}${late > 0 ? `; ${formatINR(late)} of it is more than 30 days old` : ''}.`,
      action: { label: 'Record a receipt', module: 'new-receipt' },
    });
  }

  const over = customers.rows.filter((r) => r.outstanding > r.creditLimit);
  if (over.length) {
    out.push({
      tone: 'warn',
      title: 'Over the credit limit',
      detail: over.map((r) => `${r.name}: ${formatINR(r.outstanding)} against ${formatINR(r.creditLimit)}`).join('; '),
      action: { label: 'Open customer ledger', module: 'customer-ledger' },
    });
  }

  if (now.netCash < 0) {
    out.push({
      tone: 'warn',
      title: 'More went out than came in',
      detail: `Vouchers paid exceed receipts by ${formatINR(-now.netCash)} in this period.`,
      action: { label: 'Open voucher management', module: 'voucher-management' },
    });
  }

  if (sales.customers.length === 1 && records.customers.length > 1 && now.orders > 1) {
    out.push({ tone: 'info', title: 'All sales are to one customer', detail: `${sales.customers[0]!.label} is the only buyer in this period.`, action: { label: 'Open customer database', module: 'customer-database' } });
  }

  if (sales.pipelineNotes.awaitingApproval) {
    out.push({ tone: 'warn', title: 'Credit sales wait for your approval', detail: `${plural(sales.pipelineNotes.awaitingApproval, 'proforma')} to approve or reject.`, action: { label: 'Open proforma invoices', module: 'new-proforma' } });
  }

  if (sales.pipelineNotes.openQuotes) {
    out.push({
      tone: 'info',
      title: `${plural(sales.pipelineNotes.openQuotes, 'quotation')} still open`,
      detail: `Worth ${formatINR(sales.pipelineNotes.openQuoteValue)} before GST. Follow up and convert them.`,
      action: { label: 'Open quotations', module: 'new-estimate' },
    });
  }

  const noHsn = records.products.filter((p) => !p.hsn.trim()).length;
  if (noHsn) out.push({ tone: 'info', title: `${plural(noHsn, 'product')} without an HSN code`, detail: 'Tax invoices print a blank HSN column for these.', action: { label: 'Open products', module: 'new-products' } });

  return out;
}
