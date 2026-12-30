import type { CSSProperties, ReactNode } from 'react';
import { productsRepo } from '../../../data/repos';
import type { Invoice, InvoiceItem } from '../../../data/types';
import { LETTERHEAD } from '../../../lib/business';
import { amountInWords } from '../../../lib/format';
import { stateLabel } from '../../../lib/gstStates';
import { lineAmount, lineTax } from '../../../lib/invoice';
import type { SaleKind } from './saleKinds';
import { TaxInvoiceDocument } from './TaxInvoiceDocument';

/*
 * The printed quotation and proforma invoice (a sale invoice prints as
 * TaxInvoiceDocument): one ruled
 * sheet with the letterhead, the items with their HSN codes and a tax
 * summary by HSN. It is a stack of full-width tables, so every line meets.
 * The vertical rules of the sections stand on the item columns (ITEM_COLUMNS).
 */

const INK = '#3a3a52';
const LINE = '1px solid #6e6e7e';
const SHADE = '#f3f3f5';

/** #, item, HSN, quantity, unit, price, GST, amount (per cent of the width). */
const ITEM_COLUMNS = [4, 24, 11, 10, 7, 13, 16, 15];
const upTo = (column: number) => ITEM_COLUMNS.slice(0, column).reduce((a, b) => a + b, 0);
const LOGO_WIDTH = upTo(3); // ends where HSN ends
const HALF = upTo(4); // the parties and the signature split here
const SUMMARY_WIDTH = upTo(6); // the tax summary ends where the price ends

const two = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const qtyFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 3 });
const rupee = (n: number) => `${n < 0 ? '- ' : ''}₹ ${two.format(Math.abs(n))}`;
const paise = (n: number) => Math.round(n * 100) / 100;
/** 2026-12-25 → 25/12/2026 */
const slashDate = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

/** "Six Thousand Five Hundred Eight Rupees only" */
const inWords = (total: number) => `${amountInWords(total).replace(/^Rupees /, '').replace(/ Only$/, '')} Rupees only`;

export const hsnOf = (item: InvoiceItem) => item.hsn || productsRepo.get(item.productId)?.hsn || '';

function Cell({
  children,
  right,
  center,
  bold,
  head,
  colSpan,
  rowSpan,
}: {
  children?: ReactNode;
  right?: boolean;
  center?: boolean;
  bold?: boolean;
  head?: boolean;
  colSpan?: number;
  rowSpan?: number;
}) {
  const style: CSSProperties = {
    border: LINE,
    padding: '5px 5px',
    textAlign: center ? 'center' : right ? 'right' : 'left',
    fontWeight: bold || head ? 700 : 400,
    verticalAlign: 'middle',
    background: head ? SHADE : undefined,
    overflowWrap: 'break-word',
  };
  const Tag = head ? 'th' : 'td';
  return (
    <Tag style={style} colSpan={colSpan} rowSpan={rowSpan}>
      {children}
    </Tag>
  );
}

const sheet: CSSProperties = { width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' };
/** Each table after the first shares its top rule with the one above. */
const joined: CSSProperties = { ...sheet, marginTop: -1 };
const box: CSSProperties = { border: LINE, padding: '6px 7px', verticalAlign: 'top' };
const band: CSSProperties = { border: LINE, background: SHADE, padding: '5px 7px', fontWeight: 700, textAlign: 'left' };

const Columns = ({ widths }: { widths: number[] }) => (
  <colgroup>
    {widths.map((w, i) => (
      <col key={i} style={{ width: `${w}%` }} />
    ))}
  </colgroup>
);

export function SaleDocument({ invoice, kind }: { invoice: Invoice; kind: SaleKind }) {
  // a sale invoice is the tax invoice, with its own layout
  return kind.ledger ? <TaxInvoiceDocument invoice={invoice} /> : <OfferDocument invoice={invoice} kind={kind} />;
}

/** A quotation or proforma invoice. */
function OfferDocument({ invoice, kind }: { invoice: Invoice; kind: SaleKind }) {
  const b = invoice.billTo;
  const fallback = invoice.gstRate ?? 0;
  const inter = invoice.supplyType === 'inter';
  const items = invoice.items;
  const subTotal = paise(invoice.subtotal + invoice.taxAmount);
  const totalQty = items.reduce((s, i) => s + i.qty, 0);
  const totalGst = paise(items.reduce((s, i) => s + lineTax(i, fallback), 0));

  // one row of the tax summary for each HSN code and rate
  const byHsn = new Map<string, { hsn: string; rate: number; taxable: number; tax: number }>();
  for (const i of items) {
    const rate = i.gstRate ?? fallback;
    const hsn = hsnOf(i);
    const key = `${hsn}|${rate}`;
    const row = byHsn.get(key) ?? { hsn, rate, taxable: 0, tax: 0 };
    row.taxable = paise(row.taxable + i.total);
    row.tax = paise(row.tax + lineTax(i, fallback));
    byHsn.set(key, row);
  }
  const taxRows = [...byHsn.values()];
  const taxableTotal = paise(taxRows.reduce((s, r) => s + r.taxable, 0));
  const taxTotal = paise(taxRows.reduce((s, r) => s + r.tax, 0));

  // HSN, taxable value, the tax columns, total tax and the totals box
  const summaryColumns = inter ? [10, 15, 8, 22, 14] : [9, 15, 5.5, 11, 5.5, 11, 12];
  const amounts: [string, string, boolean][] = [
    ['Sub Total', rupee(subTotal), false],
    ['Round off', rupee(invoice.roundOff), false],
    ['Total', rupee(invoice.total), true],
  ];

  const totals = (
    <>
      {amounts.map(([name, value, strong]) => (
        <div
          key={name}
          style={{ display: 'flex', justifyContent: 'space-between', gap: 6, padding: '5px 7px', fontWeight: strong ? 700 : 400, borderTop: strong ? LINE : undefined }}
        >
          <span>{name} :</span>
          <span style={{ textAlign: 'right' }}>{value}</span>
        </div>
      ))}
      <div style={{ borderTop: LINE, borderBottom: LINE, background: SHADE, padding: '5px 7px', fontWeight: 700 }}>
        {kind.heading} Amount in Words:
      </div>
      <div style={{ padding: '5px 7px' }}>{inWords(invoice.total)}</div>
    </>
  );

  return (
    <article
      style={{
        maxWidth: 760,
        margin: '0 auto',
        color: INK,
        background: '#fff',
        fontFamily: "Optima, Candara, 'Segoe UI', sans-serif",
        fontVariantNumeric: 'lining-nums tabular-nums',
        fontSize: 12,
        lineHeight: 1.35,
      }}
    >
      <h1 style={{ textAlign: 'center', fontSize: 22, fontWeight: 700, margin: '0 0 14px', fontFamily: 'inherit' }}>{kind.heading}</h1>

      <table style={sheet}>
        <Columns widths={[LOGO_WIDTH, 100 - LOGO_WIDTH]} />
        <tbody>
          <tr>
            <td style={{ border: LINE, borderRight: 'none', textAlign: 'center', padding: 14 }}>
              <img src="/aamx-logo.png" alt="AamX" style={{ width: '86%', height: 'auto', margin: '0 auto', display: 'block' }} />
            </td>
            <td style={{ border: LINE, borderLeft: 'none', padding: '8px 10px', verticalAlign: 'top' }}>
              <div style={{ fontSize: 25, fontWeight: 700, lineHeight: 1.2 }}>{LETTERHEAD.name}</div>
              <div style={{ margin: '6px 0' }}>{LETTERHEAD.address}</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '3px 12px' }}>
                <span>
                  Phone: <b>{LETTERHEAD.phone}</b>
                </span>
                <span>
                  Email: <b>{LETTERHEAD.email}</b>
                </span>
                <span>
                  GSTIN: <b>{LETTERHEAD.gstNumber}</b>
                </span>
                <span>
                  State: <b>{stateLabel(LETTERHEAD.stateCode)}</b>
                </span>
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      <table style={joined}>
        <Columns widths={[HALF, 100 - HALF]} />
        <tbody>
          <tr>
            <td style={band}>{kind.heading} For:</td>
            <td style={band}>{kind.heading} Details:</td>
          </tr>
          <tr>
            <td style={box}>
              <b>{b.companyName}</b>
              {b.billingAddress && <div style={{ whiteSpace: 'pre-line' }}>{b.billingAddress}</div>}
              {b.mobile && <div>Contact No.: {b.mobile}</div>}
              {b.gstNumber && <div>GSTIN: {b.gstNumber}</div>}
              <div>State: {stateLabel(b.gstNumber || LETTERHEAD.stateCode)}</div>
            </td>
            <td style={box}>
              <div>
                {kind.numberLabel}: <b>{invoice.id}</b>
              </div>
              <div>
                Date: <b>{slashDate(invoice.date)}</b>
              </div>
              <div>
                Place of Supply: <b>{stateLabel(b.gstNumber || LETTERHEAD.stateCode)}</b>
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      <table style={joined}>
        <Columns widths={ITEM_COLUMNS} />
        {/* repeats on every page of a long document */}
        <thead>
          <tr>
            <Cell head center>#</Cell>
            <Cell head>Item name</Cell>
            <Cell head center>HSN/ SAC</Cell>
            <Cell head right>Quantity</Cell>
            <Cell head center>Unit</Cell>
            <Cell head right>Price/ Unit(₹)</Cell>
            <Cell head right>GST(₹)</Cell>
            <Cell head right>Amount(₹)</Cell>
          </tr>
        </thead>
        <tbody>
          {items.map((i, n) => (
            <tr key={i.key} style={{ breakInside: 'avoid' }}>
              <Cell center>{n + 1}</Cell>
              <Cell bold>{i.productName}</Cell>
              <Cell center>{hsnOf(i)}</Cell>
              <Cell right>{qtyFormat.format(i.qty)}</Cell>
              <Cell center>{i.unit.charAt(0).toUpperCase() + i.unit.slice(1)}</Cell>
              <Cell right>{rupee(i.rate)}</Cell>
              <Cell right>
                {rupee(lineTax(i, fallback))} ({i.gstRate ?? fallback}%)
              </Cell>
              <Cell right>{rupee(lineAmount(i, fallback))}</Cell>
            </tr>
          ))}
          <tr style={{ breakInside: 'avoid' }}>
            <Cell />
            <Cell bold>Total</Cell>
            <Cell />
            <Cell right bold>{qtyFormat.format(totalQty)}</Cell>
            <Cell />
            <Cell />
            <Cell right bold>{rupee(totalGst)}</Cell>
            <Cell right bold>{rupee(subTotal)}</Cell>
          </tr>
        </tbody>
      </table>

      {/* tax summary on the left; totals and the amount in words in the last column */}
      <table style={{ ...joined, breakInside: 'avoid', fontSize: 11.5 }}>
        <Columns widths={[...summaryColumns, 100 - SUMMARY_WIDTH]} />
        <tbody>
          <tr>
            <Cell head colSpan={summaryColumns.length}>Tax Summary:</Cell>
            <td style={{ border: LINE, padding: 0, verticalAlign: 'top' }} rowSpan={taxRows.length + 4}>
              {totals}
            </td>
          </tr>
          <tr>
            <Cell head center rowSpan={2}>HSN/ SAC</Cell>
            <Cell head center rowSpan={2}>Taxable amount (₹)</Cell>
            {inter ? (
              <Cell head center colSpan={2}>IGST</Cell>
            ) : (
              <>
                <Cell head center colSpan={2}>CGST</Cell>
                <Cell head center colSpan={2}>SGST</Cell>
              </>
            )}
            <Cell head center rowSpan={2}>Total Tax (₹)</Cell>
          </tr>
          <tr>
            <Cell head center>Rate (%)</Cell>
            <Cell head center>Amt (₹)</Cell>
            {!inter && (
              <>
                <Cell head center>Rate (%)</Cell>
                <Cell head center>Amt (₹)</Cell>
              </>
            )}
          </tr>
          {taxRows.map((r) => (
            <tr key={`${r.hsn}|${r.rate}`}>
              <Cell center>{r.hsn}</Cell>
              <Cell right>{two.format(r.taxable)}</Cell>
              <Cell right>{inter ? r.rate : r.rate / 2}</Cell>
              <Cell right>{two.format(inter ? r.tax : r.tax / 2)}</Cell>
              {!inter && (
                <>
                  <Cell right>{r.rate / 2}</Cell>
                  <Cell right>{two.format(r.tax / 2)}</Cell>
                </>
              )}
              <Cell right>{two.format(r.tax)}</Cell>
            </tr>
          ))}
          <tr>
            <Cell right bold>TOTAL</Cell>
            <Cell right bold>{two.format(taxableTotal)}</Cell>
            <Cell />
            <Cell right bold>{two.format(inter ? taxTotal : taxTotal / 2)}</Cell>
            {!inter && (
              <>
                <Cell />
                <Cell right bold>{two.format(taxTotal / 2)}</Cell>
              </>
            )}
            <Cell right bold>{two.format(taxTotal)}</Cell>
          </tr>
        </tbody>
      </table>

      {invoice.notes && (
        <table style={{ ...joined, breakInside: 'avoid' }}>
          <tbody>
            <tr>
              <td style={band}>Description:</td>
            </tr>
            <tr>
              <td style={{ ...box, whiteSpace: 'pre-line' }}>{invoice.notes}</td>
            </tr>
          </tbody>
        </table>
      )}

      <table style={{ ...joined, breakInside: 'avoid' }}>
        <Columns widths={[HALF, 100 - HALF]} />
        <tbody>
          <tr>
            <td style={box} rowSpan={2} />
            <td style={band}>For {LETTERHEAD.name}:</td>
          </tr>
          <tr>
            <td style={{ border: LINE, height: 96, verticalAlign: 'bottom', textAlign: 'center', paddingBottom: 8, fontSize: 13 }}>Authorized Signatory</td>
          </tr>
        </tbody>
      </table>
    </article>
  );
}
