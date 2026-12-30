import { BILL_RECEIPT, VOUCHER_TYPES, type Invoice, type Purchase, type Receipt, type Voucher } from '../data/types';
import { summarise, type Summary } from './analytics/metrics';
import { inRange, netValue, stateOf, sum, unitCosts, unitKey, type Records } from './analytics/model';
import { buckets, type Grain, type Range } from './analytics/period';
import { formatDate, formatINR } from './format';
import { lineTax } from './invoice';
import { agentAccount, customerLedger } from './ledger';
import {
  agentBalanceReport,
  customerBalanceReport,
  dayOf,
  purchaseReport,
  receiptReport,
  salesReport,
  stockReport,
  voucherReport,
  type Cell,
  type Column,
  type Report,
} from './reports';
import { stockRows } from './stock';

/*
 * The ten report sections and the views inside each. Every view is worked out
 * from the live records; nothing on a report is typed in here.
 */

export interface ReportInput {
  records: Records;
  /** The period of a dated view. */
  range: Range;
  /** Low stock: warn at or below this quantity. */
  threshold: number;
  /** Cash and bank held before the first entry on this website. */
  opening: number;
}

export interface ReportView {
  id: string;
  label: string;
  /** Dated views ask for a period; the others are as of today. */
  dated: boolean;
  /** An extra figure the view asks for. */
  asks?: 'threshold' | 'opening';
  build: (input: ReportInput) => Report;
}

export interface ReportSection {
  id: string;
  label: string;
  views: ReportView[];
}

// ── helpers ─────────────────────────────────────────────────────
const text = (header: string, width = 24): Column => ({ header, width });
const money = (header: string, total = true): Column => ({ header, type: 'money', width: 16, total });
const number = (header: string, total = false): Column => ({ header, type: 'number', width: 12, total });
const date = (header = 'Date'): Column => ({ header, type: 'date', width: 14 });
const rupees = (label: string, value: number) => ({ label, value: formatINR(value) });
const count = (label: string, value: number) => ({ label, value: String(value) });

const within = <T extends { date: string }>(list: readonly T[], range: Range) => list.filter((r) => inRange(r.date, range));
const byDate = <T extends { date: string }>(list: readonly T[]) => [...list].sort((a, b) => dayOf(a.date).localeCompare(dayOf(b.date)));

function groupBy<T>(list: readonly T[], key: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of list) {
    const k = key(item);
    const group = groups.get(k);
    if (group) group.push(item);
    else groups.set(k, [item]);
  }
  return [...groups];
}

const productName = (records: Records, id: string, fallback: string) => records.products.find((p) => p.id === id)?.name ?? fallback;
const customerName = (records: Records, id: string | undefined, fallback: string) => records.customers.find((c) => c.id === id)?.companyName ?? fallback;

// ── Sales ───────────────────────────────────────────────────────
/** Sales added up by day, week or month; periods with no sale are left out. */
function salesBy(grain: Grain, heading: string) {
  return ({ records, range }: ReportInput): Report => {
    const invoices = within(records.invoices, range);
    const rows = buckets(range, grain).flatMap((b) => {
      const inside = within(invoices, b);
      return inside.length ? [[b.title, inside.length, sum(inside, (i) => i.subtotal), sum(inside, (i) => i.taxAmount), sum(inside, (i) => i.total)]] : [];
    });
    return {
      columns: [text(heading, 28), number('Invoices', true), money('Taxable value'), money('GST'), money('Total sales')],
      rows,
      summary: [count('Total invoices', invoices.length), rupees('Total sales', sum(invoices, (i) => i.total))],
    };
  };
}

function salesByCustomer({ records, range }: ReportInput): Report {
  const invoices = within(records.invoices, range);
  const groups = groupBy(invoices, (i) => i.customerId)
    .map(([id, list]) => ({ id, name: customerName(records, id, list[0]!.billTo.companyName), list }))
    .sort((a, b) => sum(b.list, (i) => i.total) - sum(a.list, (i) => i.total));
  return {
    columns: [text('Customer ID', 13), text('Customer', 30), number('Invoices', true), money('Taxable value'), money('GST'), money('Total sales')],
    rows: groups.map((g) => [g.id, g.name, g.list.length, sum(g.list, (i) => i.subtotal), sum(g.list, (i) => i.taxAmount), sum(g.list, (i) => i.total)]),
    summary: [count('Customers', groups.length), rupees('Total sales', sum(invoices, (i) => i.total))],
  };
}

/** One row for each product on these documents. */
function productRows(records: Records, documents: readonly (Invoice | Purchase)[], taxOf: (d: Invoice | Purchase) => number) {
  const lines = documents.flatMap((d) => d.items.map((item) => ({ item, doc: d.id, tax: lineTax(item, taxOf(d)) })));
  return groupBy(lines, (l) => l.item.productId)
    .map(([id, list]) => {
      const value = sum(list, (l) => l.item.total);
      const tax = sum(list, (l) => l.tax);
      return [id, productName(records, id, list[0]!.item.productName), new Set(list.map((l) => l.doc)).size, value, tax, sum([value, tax], (n) => n)];
    })
    .sort((a, b) => Number(b[3]) - Number(a[3]));
}
const invoiceRate = (d: Invoice | Purchase) => ('gstRate' in d ? (d.gstRate ?? 0) : 0);

function salesByProduct({ records, range }: ReportInput): Report {
  const invoices = within(records.invoices, range);
  const rows = productRows(records, invoices, invoiceRate);
  return {
    columns: [text('Product ID', 14), text('Product', 32), number('Invoices'), money('Value before GST'), money('GST'), money('Value with GST')],
    rows,
    summary: [count('Products sold', rows.length), rupees('Total before GST', sum(invoices, netValue))],
    note: 'Invoice totals are rounded to the rupee, so they can differ from these by a few paise.',
  };
}

// ── Purchases ───────────────────────────────────────────────────
const purchaseTotals = (purchases: readonly Purchase[]) => [
  count('Total purchases', purchases.length),
  rupees('Total amount', sum(purchases, (p) => p.totalAmount)),
  rupees('Amount paid', sum(purchases, (p) => p.amountPaid)),
  rupees('Amount balance', sum(purchases, (p) => p.balancePayable)),
];

function purchasesBySupplier({ records, range }: ReportInput): Report {
  const purchases = within(records.purchases, range);
  const groups = groupBy(purchases, (p) => p.agentId || p.factoryName).sort((a, b) => sum(b[1], (p) => p.totalAmount) - sum(a[1], (p) => p.totalAmount));
  return {
    columns: [text('Factory name', 28), number('Purchases', true), money('Total amount'), money('Amount paid'), money('Balance')],
    rows: groups.map(([, list]) => [list[0]!.factoryName, list.length, sum(list, (p) => p.totalAmount), sum(list, (p) => p.amountPaid), sum(list, (p) => p.balancePayable)]),
    summary: purchaseTotals(purchases),
    note: 'Paid and balance are as entered on each purchase.',
  };
}

function purchasesByProduct({ records, range }: ReportInput): Report {
  const purchases = within(records.purchases, range);
  return {
    columns: [text('Product ID', 14), text('Product', 32), number('Purchases'), money('Value before GST'), money('GST'), money('Value with GST')],
    rows: productRows(records, purchases, () => 0),
    summary: purchaseTotals(purchases),
  };
}

// ── Expenses ────────────────────────────────────────────────────
/** Everything but factory payments, which pay for goods already counted as purchases. */
const EXPENSE_TYPES = VOUCHER_TYPES.filter((t) => t !== 'Payment to factories');
const expensesIn = (vouchers: readonly Voucher[], range: Range) => within(vouchers, range).filter((v) => v.type !== 'Payment to factories');

function expensesByCategory({ records, range }: ReportInput): Report {
  const vouchers = expensesIn(records.vouchers, range);
  return {
    columns: [text('Expense', 30), number('Vouchers', true), money('Amount')],
    rows: EXPENSE_TYPES.map((type) => {
      const list = vouchers.filter((v) => v.type === type);
      return [type, list.length, sum(list, (v) => v.amount)];
    }),
    summary: [count('Total vouchers', vouchers.length), rupees('Total expenses', sum(vouchers, (v) => v.amount))],
    note: '“Payment to factories” vouchers are not expenses; they are under Payment Reports.',
  };
}

function allExpenses({ records, range }: ReportInput): Report {
  const vouchers = expensesIn(records.vouchers, range);
  return { ...voucherReport(vouchers), summary: [count('Total vouchers', vouchers.length), rupees('Total expenses', sum(vouchers, (v) => v.amount))] };
}

// ── Payments ────────────────────────────────────────────────────
const fromCustomers = (receipts: readonly Receipt[]) => receipts.filter((r) => r.customerId || r.type === BILL_RECEIPT);

function customerPayments(sortByName: boolean) {
  return ({ records, range }: ReportInput): Report => {
    const list = byDate(fromCustomers(within(records.receipts, range))).map((r) => ({ r, name: customerName(records, r.customerId, r.receivedFrom) }));
    if (sortByName) list.sort((a, b) => a.name.localeCompare(b.name));
    return {
      columns: [date(), text('Customer', 28), text('Receipt no.', 20), text('Mode', 9), text('Reference / UTR / taken by', 28), money('Amount received')],
      rows: list.map(({ r, name }) => [r.date, name, r.id, r.mode, r.reference, r.amount]),
      summary: [count('Payments', list.length), rupees('Total received', sum(list, (x) => x.r.amount))],
    };
  };
}

/** Money paid to factories: on the purchase entry, and by voucher. */
function paidToSuppliers(records: Records) {
  const factory = (agentId: string | undefined, fallback: string) => records.agents.find((a) => a.id === agentId)?.factoryName ?? fallback;
  return [
    ...records.purchases
      .filter((p) => p.amountPaid > 0)
      .map((p) => ({ date: dayOf(p.date), name: factory(p.agentId, p.factoryName), how: 'Purchase entry', ref: p.id, mode: '', amount: p.amountPaid })),
    ...records.vouchers
      .filter((v) => v.type === 'Payment to factories')
      .map((v) => ({ date: v.date, name: factory(v.refId, v.paidTo), how: 'Voucher', ref: v.id, mode: v.mode as string, amount: v.amount })),
  ];
}

const SUPPLIER_NOTE =
  'Counts money marked paid on a purchase entry and “Payment to factories” vouchers. If both were recorded for the same money, it shows twice.';

function supplierPayments(sortByName: boolean) {
  return ({ records, range }: ReportInput): Report => {
    const list = byDate(within(paidToSuppliers(records), range));
    if (sortByName) list.sort((a, b) => a.name.localeCompare(b.name));
    return {
      columns: [date(), text('Factory name', 28), text('Recorded on', 16), text('Reference', 20), text('Mode', 9), money('Amount paid')],
      rows: list.map((p) => [p.date, p.name, p.how, p.ref, p.mode, p.amount]),
      summary: [count('Payments', list.length), rupees('Total paid', sum(list, (p) => p.amount))],
      note: SUPPLIER_NOTE,
    };
  };
}

/** What each customer and each factory stands at today. */
function standing(records: Records) {
  return {
    customers: records.customers.map((c) => ({ id: c.id, name: c.companyName, balance: customerLedger(c, records.invoices, records.receipts).outstanding })),
    suppliers: records.agents.map((a) => ({ id: a.id, name: a.factoryName, balance: agentAccount(a.id, records.purchases, records.vouchers).balance })),
  };
}

function pendingPayments({ records }: ReportInput): Report {
  const { customers, suppliers } = standing(records);
  const collect = customers.filter((c) => c.balance > 0).sort((a, b) => b.balance - a.balance);
  const pay = suppliers.filter((s) => s.balance > 0).sort((a, b) => b.balance - a.balance);
  return {
    columns: [text('Pending', 22), text('ID', 13), text('Name', 30), money('Amount', false)],
    rows: [...collect.map((c) => ['To receive from customer', c.id, c.name, c.balance]), ...pay.map((s) => ['To pay to factory', s.id, s.name, s.balance])],
    summary: [rupees('To receive', sum(collect, (c) => c.balance)), rupees('To pay', sum(pay, (s) => s.balance))],
  };
}

function advances({ records }: ReportInput): Report {
  const { customers, suppliers } = standing(records);
  const received = customers.filter((c) => c.balance < 0);
  const given = suppliers.filter((s) => s.balance < 0);
  return {
    columns: [text('Advance', 26), text('ID', 13), text('Name', 30), money('Amount', false)],
    rows: [...received.map((c) => ['Received from customer', c.id, c.name, -c.balance]), ...given.map((s) => ['Paid to factory', s.id, s.name, -s.balance])],
    summary: [rupees('Advances received', sum(received, (c) => -c.balance)), rupees('Advances paid', sum(given, (s) => -s.balance))],
    note: SUPPLIER_NOTE,
  };
}

function customerCredit({ records }: ReportInput): Report {
  const list = [...records.customers]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((c) => ({ c, ledger: customerLedger(c, records.invoices, records.receipts) }));
  const over = list.filter((x) => x.ledger.outstanding > x.c.creditLimit);
  return {
    columns: [text('Customer ID', 13), text('Company name', 28), money('Credit limit'), money('Outstanding'), money('Available credit'), text('Used', 8), text('Status', 14), date('Last sale')],
    rows: list.map(({ c, ledger }) => [
      c.id,
      c.companyName,
      c.creditLimit,
      ledger.outstanding,
      ledger.available,
      c.creditLimit > 0 ? `${Math.round(Math.max(0, ledger.utilisation) * 100)}%` : '',
      ledger.outstanding > c.creditLimit ? 'Over limit' : 'Within limit',
      records.invoices.filter((i) => i.customerId === c.id).reduce((last, i) => (i.date > last ? i.date : last), ''),
    ]),
    summary: [rupees('Outstanding', sum(list, (x) => x.ledger.outstanding)), count('Over credit limit', over.length)],
  };
}

// ── Stock ───────────────────────────────────────────────────────
/** What is on hand today, with its value at the average purchase rate. */
function onHand(records: Records, threshold: number) {
  const costs = unitCosts(records.purchases);
  return stockRows(records.products, records.purchases, records.invoices, records.samples)
    .filter((r) => r.unit)
    .map((r) => {
      const rate = costs.get(unitKey(r));
      return {
        ...r,
        value: rate === undefined ? null : Math.round(Math.max(0, r.remaining) * rate * 100) / 100,
        status: r.remaining < 0 ? 'Below zero' : r.remaining === 0 ? 'Out of stock' : r.remaining <= threshold ? 'Low' : 'OK',
      };
    });
}

const stockColumns: Column[] = [text('Product ID', 14), text('Product', 30), text('Unit', 8), number('Bought'), number('Sold'), number('Samples'), number('In stock'), money('Value at cost'), text('Status', 14)];
const stockCells = (rows: ReturnType<typeof onHand>): Cell[][] => rows.map((r) => [r.productId, r.name, r.unit, r.purchased, r.sold, r.sampled, r.remaining, r.value, r.status]);

function currentStock({ records, threshold }: ReportInput): Report {
  const rows = onHand(records, threshold);
  return {
    columns: stockColumns,
    rows: stockCells(rows),
    summary: [
      count('Stock items', rows.length),
      count('Low or out', rows.filter((r) => r.status === 'Low' || r.status === 'Out of stock').length),
      count('Below zero', rows.filter((r) => r.status === 'Below zero').length),
      rupees('Stock value at cost', sum(rows, (r) => r.value ?? 0)),
    ],
  };
}

function lowStock({ records, threshold }: ReportInput): Report {
  const rows = onHand(records, threshold)
    .filter((r) => r.status !== 'OK')
    .sort((a, b) => a.remaining - b.remaining);
  return {
    columns: stockColumns,
    rows: stockCells(rows),
    summary: [count('Items to act on', rows.length), count('Alert at or below', threshold)],
    note: 'Products never bought or sold are not listed.',
  };
}

function stockMovement({ records, range }: ReportInput): Report {
  const moves = [
    ...records.purchases.flatMap((p) => p.items.map((i) => ({ date: dayOf(p.date), i, kind: 'Purchased', ref: p.id, party: p.factoryName, into: i.qty, out: 0 }))),
    ...records.invoices.flatMap((d) => d.items.map((i) => ({ date: d.date, i, kind: 'Sold', ref: d.id, party: d.billTo.companyName, into: 0, out: i.qty }))),
    ...records.samples.flatMap((s) => s.items.map((i) => ({ date: s.date, i, kind: 'Sample', ref: s.id, party: s.customerName, into: 0, out: i.qty }))),
  ];
  const list = byDate(within(moves, range));
  return {
    columns: [date(), text('Product', 30), text('Unit', 8), text('Movement', 12), text('Reference', 20), text('Party', 26), number('In'), number('Out')],
    rows: list.map((m) => [m.date, productName(records, m.i.productId, m.i.productName), m.i.unit, m.kind, m.ref, m.party, m.into || '', m.out || '']),
    summary: [count('Movements', list.length)],
  };
}

// ── Profit and loss ─────────────────────────────────────────────
const wholeCompany = (range: Range) => ({ ...range, productId: '', customerId: '', state: '' });
const uncosted = (s: Summary) =>
  s.coverage < 0.999
    ? ` ${Math.round((1 - s.coverage) * 100)}% of revenue is for items with no purchase entry in the same unit, so it is left out of profit.`
    : '';
const PROFIT_NOTE = 'Purchase cost is what the goods sold in the period cost to buy (average purchase rate, before GST). Profit is before income tax.';

function profitAndLoss({ records, range }: ReportInput): Report {
  const s = summarise(records, wholeCompany(range), unitCosts(records.purchases));
  const vouchers = expensesIn(records.vouchers, range);
  const purchases = within(records.purchases, range);
  return {
    columns: [text('Particulars', 40), money('Amount', false)],
    rows: [
      ['Total revenue (sales before GST)', s.revenue],
      ['Less: purchase cost of goods sold', s.costOfGoods],
      ['Gross profit', s.grossProfit],
      ...EXPENSE_TYPES.map((t) => [`Less: ${t}`, sum(vouchers.filter((v) => v.type === t), (v) => v.amount)]),
      ['Less: samples given, at cost', s.sampleCost],
      ['Net profit', s.netProfit],
      ['For information: purchases made in this period, with GST', sum(purchases, (p) => p.totalAmount)],
    ],
    summary: [
      rupees('Total revenue', s.revenue),
      rupees('Purchase costs', s.costOfGoods),
      rupees('Expenses', s.expenses),
      { label: 'Net profit', value: s.netProfit === null ? 'Not available' : formatINR(s.netProfit) },
    ],
    note: PROFIT_NOTE + uncosted(s),
  };
}

function monthlyProfit({ records, range }: ReportInput): Report {
  const costs = unitCosts(records.purchases);
  const months = buckets(range, 'month').map((b) => ({ title: b.title, s: summarise(records, wholeCompany(b), costs) }));
  const whole = summarise(records, wholeCompany(range), costs);
  return {
    columns: [text('Month', 16), money('Revenue'), money('Purchase cost'), money('Gross profit'), money('Expenses'), money('Samples'), money('Net profit')],
    rows: months.map(({ title, s }) => [title, s.revenue, s.costOfGoods, s.grossProfit, s.expenses, s.sampleCost, s.netProfit]),
    summary: [rupees('Total revenue', whole.revenue), { label: 'Net profit', value: whole.netProfit === null ? 'Not available' : formatINR(whole.netProfit) }],
    note: PROFIT_NOTE + uncosted(whole),
  };
}

// ── GST ─────────────────────────────────────────────────────────
const GST_NOTE = 'Worked out from the records on this website, to check against your GST return. It is not a return.';
const half = (n: number) => Math.round(n * 50) / 100;
const gstOf = (p: Purchase) => Math.round((p.totalAmount - sum(p.items, (i) => i.total)) * 100) / 100;

function gstSales({ records, range }: ReportInput): Report {
  const list = byDate(within(records.invoices, range));
  const intra = (i: Invoice) => i.supplyType === 'intra';
  return {
    columns: [date(), text('Invoice no.', 18), text('Customer', 26), text('GSTIN', 18), text('Place of supply', 16), money('Taxable value'), money('CGST'), money('SGST'), money('IGST'), money('Invoice total')],
    rows: list.map((i) => [
      i.date,
      i.id,
      i.billTo.companyName,
      i.billTo.gstNumber,
      i.billTo.gstNumber ? stateOf(i.billTo.gstNumber) : '',
      i.subtotal,
      intra(i) ? half(i.taxAmount) : 0,
      intra(i) ? half(i.taxAmount) : 0,
      intra(i) ? 0 : i.taxAmount,
      i.total,
    ]),
    summary: [count('Invoices', list.length), rupees('Taxable value', sum(list, (i) => i.subtotal)), rupees('GST on sales', sum(list, (i) => i.taxAmount))],
    note: GST_NOTE,
  };
}

function gstPurchases({ records, range }: ReportInput): Report {
  const list = byDate(within(records.purchases, range));
  return {
    columns: [date(), text('Stock ID', 18), text('Factory name', 28), text('Factory GSTIN', 18), money('Taxable value'), money('Input tax credit'), money('Total amount')],
    rows: list.map((p) => [dayOf(p.date), p.id, p.factoryName, records.agents.find((a) => a.id === p.agentId)?.gstNumber, sum(p.items, (i) => i.total), gstOf(p), p.totalAmount]),
    summary: [count('Purchases', list.length), rupees('Input tax credit', sum(list, gstOf))],
    note: `${GST_NOTE} Whether credit can be claimed depends on the supplier’s tax invoice and GSTIN.`,
  };
}

function gstTaxSummary({ records, range }: ReportInput): Report {
  const sold = within(records.invoices, range).flatMap((d) => d.items.map((i) => ({ rate: i.gstRate ?? d.gstRate ?? 0, value: i.total, tax: lineTax(i, d.gstRate) })));
  const bought = within(records.purchases, range).flatMap((p) => p.items.map((i) => ({ rate: i.gstRate ?? 0, value: i.total, tax: lineTax(i) })));
  const rates = [...new Set([...sold, ...bought].map((l) => l.rate))].sort((a, b) => a - b);
  const output = sum(sold, (l) => l.tax);
  const input = sum(bought, (l) => l.tax);
  return {
    columns: [text('GST rate', 12), money('Taxable sales'), money('GST on sales'), money('Taxable purchases'), money('Input tax credit'), money('Difference')],
    rows: rates.map((rate) => {
      const s = sold.filter((l) => l.rate === rate);
      const b = bought.filter((l) => l.rate === rate);
      return [`${rate}%`, sum(s, (l) => l.value), sum(s, (l) => l.tax), sum(b, (l) => l.value), sum(b, (l) => l.tax), sum([sum(s, (l) => l.tax), -sum(b, (l) => l.tax)], (n) => n)];
    }),
    summary: [
      rupees('GST on sales', output),
      rupees('Input tax credit', input),
      rupees(output >= input ? 'GST to pay' : 'Credit carried forward', Math.abs(Math.round((output - input) * 100) / 100)),
    ],
    note: GST_NOTE,
  };
}

// ── Cash and bank ───────────────────────────────────────────────
/** Money in by receipt and out by voucher: the two places money is recorded. */
function transactions(records: Records) {
  return byDate([
    ...records.receipts.map((r) => ({ date: r.date, ref: r.id, what: `${r.type} · ${r.receivedFrom}`, mode: r.mode, detail: r.reference, into: r.amount, out: 0 })),
    ...records.vouchers.map((v) => ({ date: v.date, ref: v.id, what: `${v.type} · ${v.paidTo}`, mode: v.mode, detail: '', into: 0, out: v.amount })),
  ]);
}
const CASH_NOTE = 'Money in is from receipts, money out from vouchers. Money marked paid on a purchase entry is not here unless a voucher was made for it.';
type Move = ReturnType<typeof transactions>[number];
const moneyTotals = (list: readonly Move[]) => {
  const into = sum(list, (t) => t.into);
  const out = sum(list, (t) => t.out);
  return [rupees('Money in', into), rupees('Money out', out), rupees('Net flow', Math.round((into - out) * 100) / 100)];
};

function cashFlowReport({ records, range }: ReportInput): Report {
  const list = within(transactions(records), range);
  return {
    columns: [text('Month', 16), money('Money in'), money('Money out'), money('Net flow')],
    rows: buckets(range, 'month').map((b) => {
      const inside = within(list, b);
      const into = sum(inside, (t) => t.into);
      const out = sum(inside, (t) => t.out);
      return [b.title, into, out, Math.round((into - out) * 100) / 100];
    }),
    summary: moneyTotals(list),
    note: CASH_NOTE,
  };
}

function transactionList(modes: readonly string[]) {
  return ({ records, range }: ReportInput): Report => {
    const list = within(transactions(records), range).filter((t) => modes.includes(t.mode));
    return {
      columns: [date(), text('Receipt / voucher no.', 20), text('Particulars', 40), text('Mode', 9), text('Reference / UTR', 24), money('Money in'), money('Money out')],
      rows: list.map((t) => [t.date, t.ref, t.what, t.mode, t.detail, t.into || '', t.out || '']),
      summary: moneyTotals(list),
      note: CASH_NOTE,
    };
  };
}

function dailyClosing({ records, range, opening }: ReportInput): Report {
  const all = transactions(records);
  let balance = Math.round((opening + sum(all.filter((t) => dayOf(t.date) < range.from), (t) => t.into - t.out)) * 100) / 100;
  const start = balance;
  const list = within(all, range);
  const rows = groupBy(list, (t) => dayOf(t.date)).map(([day, moves]) => {
    const into = sum(moves, (t) => t.into);
    const out = sum(moves, (t) => t.out);
    const from = balance;
    balance = Math.round((balance + into - out) * 100) / 100;
    return [day, from, into, out, balance];
  });
  return {
    columns: [date(), money('Opening balance', false), money('Money in'), money('Money out'), money('Closing balance', false)],
    rows,
    summary: [rupees(`Opening on ${formatDate(range.from)}`, start), rupees('Money in', sum(list, (t) => t.into)), rupees('Money out', sum(list, (t) => t.out)), rupees('Closing balance', balance)],
    note: `Days with no money moving are left out. The opening balance you type is what you held before the first entry here; it is not saved. ${CASH_NOTE}`,
  };
}

// ── The sections ────────────────────────────────────────────────
const dated = (id: string, label: string, build: ReportView['build']): ReportView => ({ id, label, dated: true, build });
const today = (id: string, label: string, build: ReportView['build'], asks?: ReportView['asks']): ReportView => ({ id, label, dated: false, build, asks });

export const SECTIONS = [
  {
    id: 'sales',
    label: 'Sales',
    views: [
      dated('all', 'All sales', ({ records, range }) => salesReport(within(records.invoices, range))),
      dated('daily', 'Daily', salesBy('day', 'Day')),
      dated('weekly', 'Weekly', salesBy('week', 'Week')),
      dated('monthly', 'Monthly', salesBy('month', 'Month')),
      dated('customer', 'Customer-wise', salesByCustomer),
      dated('product', 'Product-wise', salesByProduct),
    ],
  },
  {
    id: 'purchase',
    label: 'Purchases',
    views: [
      dated('history', 'Purchase history', ({ records, range }) => purchaseReport(within(records.purchases, range))),
      dated('supplier', 'Supplier-wise', purchasesBySupplier),
      dated('product', 'Product purchases', purchasesByProduct),
    ],
  },
  {
    id: 'expense',
    label: 'Expenses',
    views: [
      dated('category', 'By category', expensesByCategory),
      dated('list', 'All expenses', allExpenses),
      dated('vouchers', 'All vouchers', ({ records, range }) => voucherReport(within(records.vouchers, range))),
    ],
  },
  {
    id: 'payment',
    label: 'Payments',
    views: [
      dated('customer', 'Customer payments', customerPayments(false)),
      dated('supplier', 'Supplier payments', supplierPayments(false)),
      today('pending', 'Pending payments', pendingPayments),
      today('advances', 'Advances', advances),
      dated('receipts', 'All receipts', ({ records, range }) => receiptReport(within(records.receipts, range))),
    ],
  },
  {
    id: 'customer-due',
    label: 'Customer Outstanding',
    views: [
      today('balances', 'Pending balances', ({ records }) => customerBalanceReport(records.customers, records.invoices, records.receipts)),
      today('credit', 'Credit', customerCredit),
      dated('history', 'Payment history', customerPayments(true)),
    ],
  },
  {
    id: 'supplier-due',
    label: 'Supplier Outstanding',
    views: [
      today('balances', 'Pending balances', ({ records }) => agentBalanceReport(records.agents, records.purchases, records.vouchers)),
      dated('history', 'Payment history', supplierPayments(true)),
    ],
  },
  {
    id: 'stock',
    label: 'Stock',
    views: [
      today('current', 'Current stock', currentStock, 'threshold'),
      dated('movement', 'Stock movement', stockMovement),
      dated('product', 'Product-wise', ({ records, range }) => stockReport(records, range.from, range.to)),
      today('low', 'Low-stock alerts', lowStock, 'threshold'),
    ],
  },
  {
    id: 'profit',
    label: 'Profit & Loss',
    views: [dated('statement', 'Statement', profitAndLoss), dated('monthly', 'Month by month', monthlyProfit)],
  },
  {
    id: 'gst',
    label: 'GST',
    views: [dated('sales', 'GST sales', gstSales), dated('purchase', 'Purchase tax & input credit', gstPurchases), dated('summary', 'Tax summary', gstTaxSummary)],
  },
  {
    id: 'cash',
    label: 'Cash & Bank',
    views: [
      dated('flow', 'Cash flow', cashFlowReport),
      dated('bank', 'Bank transactions', transactionList(['Bank', 'UPI'])),
      dated('all', 'All transactions', transactionList(['Cash', 'UPI', 'Bank'])),
      { ...dated('closing', 'Daily closing balance', dailyClosing), asks: 'opening' },
    ],
  },
] as const satisfies readonly ReportSection[];

export type SectionId = (typeof SECTIONS)[number]['id'];
