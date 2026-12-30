import type { CSSProperties, ReactNode } from 'react';
import { bankDetails } from '../../../data/bank';
import { proformasRepo } from '../../../data/repos';
import type { Invoice } from '../../../data/types';
import { LETTERHEAD } from '../../../lib/business';
import { amountInWords } from '../../../lib/format';
import { stateName } from '../../../lib/gstStates';
import { invoiceTotals, lineTax, taxLines } from '../../../lib/invoice';
import { hsnOf } from './SaleDocument';

/*
 * The printed tax invoice, laid out the way accounting software prints one:
 * the seller on top, the parties beside the delivery details, the goods with
 * their tax, the HSN summary, then declaration, bank account and signatures.
 */

const LINE = '1px solid #000';

const two = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const qtyFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 3 });
const paise = (n: number) => Math.round(n * 100) / 100;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** 2026-12-22 → 22-Dec-26 */
const shortDate = (iso?: string) => (iso ? `${Number(iso.slice(8, 10))}-${MONTHS[Number(iso.slice(5, 7)) - 1]}-${iso.slice(2, 4)}` : '');
const inr = (amount: number) => amountInWords(amount).replace(/^Rupees/, 'INR');
const unitName = (unit: string) => unit.charAt(0).toUpperCase() + unit.slice(1);

/** Sl No., description, HSN/SAC, quantity, rate, per, amount (per cent of the width). */
const ITEM_COLUMNS = [6, 39, 11, 13, 11, 5, 15];

const table: CSSProperties = { width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' };
/** Each block after the first shares its top rule with the one above. */
const joined: CSSProperties = { ...table, marginTop: -1 };
/** The same for a block that isn't a table. */
const ruled: CSSProperties = { border: LINE, marginTop: -1, breakInside: 'avoid' };
const boxed: CSSProperties = { border: LINE, padding: '3px 5px', verticalAlign: 'top', overflowWrap: 'break-word' };
/** An item row: ruled between the columns only. */
const upright: CSSProperties = { borderLeft: LINE, borderRight: LINE, padding: '2px 5px', verticalAlign: 'top', overflowWrap: 'break-word' };
const right: CSSProperties = { textAlign: 'right' };
const centre: CSSProperties = { textAlign: 'center' };
const bold: CSSProperties = { fontWeight: 700 };

const Columns = ({ widths }: { widths: number[] }) => (
  <colgroup>
    {widths.map((w, i) => (
      <col key={i} style={{ width: `${w}%` }} />
    ))}
  </colgroup>
);

/** One labelled box of the delivery details. */
function Detail({ label, value, style }: { label: string; value?: ReactNode; style?: CSSProperties }) {
  return (
    <div style={{ padding: '2px 5px', minHeight: 31, overflowWrap: 'break-word', minWidth: 0, ...style }}>
      <div style={{ fontSize: 10 }}>{label}</div>
      <div style={{ ...bold, whiteSpace: 'pre-line' }}>{value}</div>
    </div>
  );
}

function Party({ title, name, address, phone, gstin }: { title: string; name: string; address: string; phone: string; gstin: string }) {
  const code = (gstin.trim() || LETTERHEAD.stateCode).slice(0, 2);
  return (
    <div style={{ padding: '2px 5px 4px', borderBottom: LINE }}>
      <div style={{ fontSize: 10 }}>{title}</div>
      <div style={bold}>{name}</div>
      {address && <div style={{ whiteSpace: 'pre-line' }}>{address}</div>}
      {phone && <div>Phone no : {phone}</div>}
      <div>GSTIN/UIN : {gstin || 'Unregistered'}</div>
      <div>
        State Name : {stateName(code)}, Code : {code}
      </div>
    </div>
  );
}

export function TaxInvoiceDocument({ invoice }: { invoice: Invoice }) {
  const d = invoice.dispatch ?? {};
  const b = invoice.billTo;
  const buyer = { name: b.companyName, address: b.billingAddress, phone: b.mobile, gstin: b.gstNumber };
  const inter = invoice.supplyType === 'inter';
  const fallback = invoice.gstRate ?? 0;
  const items = invoice.items;
  const bank = bankDetails.get();
  // the reference is the proforma chosen on the form, or the one it was converted from
  const proforma = d.proforma ? proformasRepo.get(d.proforma) : proformasRepo.list().find((p) => p.invoiceId === invoice.id);
  const reference = proforma ? (
    <>
      {proforma.id} <span style={{ whiteSpace: 'nowrap' }}>dt. {shortDate(proforma.date)}</span>
    </>
  ) : (
    d.proforma
  );

  const { rows } = invoiceTotals(items, invoice.supplyType, fallback);
  const taxes = taxLines(rows, invoice.supplyType);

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
  const summary = [...byHsn.values()];
  const taxableTotal = paise(summary.reduce((s, r) => s + r.taxable, 0));
  const taxTotal = paise(summary.reduce((s, r) => s + r.tax, 0));
  const share = (tax: number) => (inter ? tax : tax / 2);

  // "120 Kg", or "120 Kg, 4 Box" when the units differ
  const byUnit = new Map<string, number>();
  for (const i of items) byUnit.set(i.unit, (byUnit.get(i.unit) ?? 0) + i.qty);
  const totalQty = [...byUnit].map(([unit, qty]) => `${qtyFormat.format(qty)} ${unitName(unit)}`).join(', ');

  // empty space that keeps the total low on a short invoice
  const filler = Math.max(16, 190 - items.length * 20 - taxes.length * 17 - summary.length * 17);

  return (
    <article
      style={{
        maxWidth: 760,
        margin: '0 auto',
        color: '#000',
        background: '#fff',
        fontFamily: "Arial, 'Segoe UI', sans-serif",
        fontVariantNumeric: 'lining-nums tabular-nums',
        fontSize: 11,
        lineHeight: 1.3,
      }}
    >
      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'baseline', marginBottom: 4 }}>
        <span />
        <h1 style={{ fontSize: 15, fontWeight: 700, margin: 0, fontFamily: 'inherit' }}>Tax Invoice</h1>
        <span style={{ ...right, fontSize: 10, fontStyle: 'italic' }}>(ORIGINAL FOR RECIPIENT)</span>
      </div>

      <div style={{ ...centre, marginBottom: 6 }}>
        <div style={{ fontSize: 14, fontWeight: 700 }}>{LETTERHEAD.name}</div>
        <div style={{ maxWidth: 440, margin: '0 auto' }}>{LETTERHEAD.address}</div>
        <div>Phone : {LETTERHEAD.phone}</div>
        <div>GSTIN/UIN : {LETTERHEAD.gstNumber}</div>
        <div>
          State Name : {stateName(LETTERHEAD.stateCode)}, Code : {LETTERHEAD.stateCode}
        </div>
        <div>E-Mail : {LETTERHEAD.email}</div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', border: LINE, breakInside: 'avoid' }}>
        <div style={{ borderRight: LINE, minWidth: 0 }}>
          <Party title="Consignee (Ship to)" {...(d.consignee ?? buyer)} />
          <Party title="Buyer (Bill to)" {...buyer} />
          <div style={{ padding: '2px 5px 4px' }}>
            <div style={{ fontSize: 10 }}>Dispatch From</div>
            <div style={{ whiteSpace: 'pre-line' }}>{d.dispatchFrom || LETTERHEAD.address}</div>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          {(
            [
              [
                <div key="numbers" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
                  <Detail label="Invoice No." value={invoice.id} />
                  <Detail label="e-Way Bill No." value={d.ewayBillNo} />
                </div>,
                <Detail label="Dated" value={shortDate(invoice.date)} />,
              ],
              [<Detail label="Delivery Note" value={d.deliveryNote} />, <Detail label="Mode/Terms of Payment" value={d.paymentTerms} />],
              [<Detail label="Reference No. & Date." value={reference} />, <Detail label="Other References" value={d.otherReferences} />],
              [<Detail label="Buyer’s Order No." value={d.buyerOrderNo} />, <Detail label="Dated" value={shortDate(d.buyerOrderDate)} />],
              [<Detail label="Dispatch Doc No." value={d.dispatchDocNo} />, <Detail label="Delivery Note Date" value={shortDate(d.deliveryNoteDate)} />],
              [<Detail label="Dispatched through" value={d.dispatchedThrough} />, <Detail label="Destination" value={d.destination} />],
              [<Detail label="Bill of Lading/LR-RR No." value={d.billOfLading} />, <Detail label="Motor Vehicle No." value={d.vehicleNo} />],
            ] as [ReactNode, ReactNode][]
          ).map(([first, second], n) => (
            <div key={n} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', borderBottom: LINE }}>
              <div style={{ borderRight: LINE, minWidth: 0 }}>{first}</div>
              <div style={{ minWidth: 0 }}>{second}</div>
            </div>
          ))}
          <Detail label="Terms of Delivery" value={d.termsOfDelivery} style={{ flex: 1 }} />
        </div>
      </div>

      <table style={joined}>
        <Columns widths={ITEM_COLUMNS} />
        {/* repeats on every page of a long invoice */}
        <thead>
          <tr>
            {['Sl No.', 'Description of Goods', 'HSN/SAC', 'Quantity', 'Rate', 'per', 'Amount'].map((name) => (
              <th key={name} style={{ ...boxed, ...centre, fontWeight: 400 }}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((i, n) => (
            <tr key={i.key} style={{ breakInside: 'avoid' }}>
              <td style={{ ...upright, ...centre }}>{n + 1}</td>
              <td style={{ ...upright, ...bold }}>{i.productName}</td>
              <td style={{ ...upright, ...centre }}>{hsnOf(i)}</td>
              <td style={{ ...upright, ...right, ...bold }}>
                {qtyFormat.format(i.qty)} {unitName(i.unit)}
              </td>
              <td style={{ ...upright, ...right }}>{two.format(i.rate)}</td>
              <td style={{ ...upright, ...centre }}>{unitName(i.unit)}</td>
              <td style={{ ...upright, ...right, ...bold }}>{two.format(i.total)}</td>
            </tr>
          ))}
          <tr>
            {ITEM_COLUMNS.map((_, c) => (
              <td key={c} style={{ ...upright, ...right }}>
                {c === 6 && <div style={{ borderTop: LINE, paddingTop: 2 }}>{two.format(invoice.subtotal)}</div>}
              </td>
            ))}
          </tr>
          {taxes.map(([name, value]) => (
            <tr key={name} style={{ breakInside: 'avoid' }}>
              <td style={upright} />
              <td style={{ ...upright, ...right, ...bold, fontStyle: 'italic' }}>Output {name}</td>
              <td style={upright} />
              <td style={upright} />
              <td style={{ ...upright, ...right }}>{/@ ([\d.]+)%/.exec(name)?.[1]}</td>
              <td style={{ ...upright, ...centre }}>%</td>
              <td style={{ ...upright, ...right, ...bold }}>{two.format(value)}</td>
            </tr>
          ))}
          {invoice.roundOff !== 0 && (
            <tr>
              <td style={upright} />
              <td style={{ ...upright, ...right, ...bold, fontStyle: 'italic' }}>Round Off</td>
              <td style={upright} />
              <td style={upright} />
              <td style={upright} />
              <td style={upright} />
              <td style={{ ...upright, ...right, ...bold }}>{two.format(invoice.roundOff)}</td>
            </tr>
          )}
          <tr>
            {ITEM_COLUMNS.map((_, c) => (
              <td key={c} style={{ ...upright, height: filler }} />
            ))}
          </tr>
          <tr style={{ breakInside: 'avoid' }}>
            <td style={boxed} />
            <td style={{ ...boxed, ...right }}>Total</td>
            <td style={boxed} />
            <td style={{ ...boxed, ...right, ...bold }}>{totalQty}</td>
            <td style={boxed} />
            <td style={boxed} />
            <td style={{ ...boxed, ...right, ...bold, fontSize: 13 }}>₹ {two.format(invoice.total)}</td>
          </tr>
        </tbody>
      </table>

      <div style={{ ...ruled, padding: '2px 5px 6px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>Amount Chargeable (in words)</span>
          <i>E. &amp; O.E</i>
        </div>
        <div style={{ ...bold, fontSize: 12 }}>{inr(invoice.total)}</div>
      </div>

      <table style={{ ...joined, breakInside: 'avoid' }}>
        <Columns widths={inter ? [46, 18, 8, 13, 15] : [34, 16, 7, 12, 7, 12, 12]} />
        <tbody>
          <tr style={centre}>
            <td style={boxed} rowSpan={2}>HSN/SAC</td>
            <td style={boxed} rowSpan={2}>Taxable Value</td>
            {(inter ? ['IGST'] : ['CGST', 'SGST/UTGST']).map((name) => (
              <td key={name} style={boxed} colSpan={2}>{name}</td>
            ))}
            <td style={boxed} rowSpan={2}>Total Tax Amount</td>
          </tr>
          <tr style={centre}>
            {(inter ? [0] : [0, 1]).map((half) => [
              <td key={`r${half}`} style={boxed}>Rate</td>,
              <td key={`a${half}`} style={boxed}>Amount</td>,
            ])}
          </tr>
          {summary.map((r) => (
            <tr key={`${r.hsn}|${r.rate}`} style={right}>
              <td style={{ ...boxed, textAlign: 'left' }}>{r.hsn}</td>
              <td style={boxed}>{two.format(r.taxable)}</td>
              {(inter ? [0] : [0, 1]).map((half) => [
                <td key={`r${half}`} style={boxed}>{inter ? r.rate : r.rate / 2}%</td>,
                <td key={`a${half}`} style={boxed}>{two.format(share(r.tax))}</td>,
              ])}
              <td style={boxed}>{two.format(r.tax)}</td>
            </tr>
          ))}
          <tr style={{ ...right, ...bold }}>
            <td style={boxed}>Total</td>
            <td style={boxed}>{two.format(taxableTotal)}</td>
            {(inter ? [0] : [0, 1]).map((half) => [
              <td key={`r${half}`} style={boxed} />,
              <td key={`a${half}`} style={boxed}>{two.format(share(taxTotal))}</td>,
            ])}
            <td style={boxed}>{two.format(taxTotal)}</td>
          </tr>
        </tbody>
      </table>

      <div style={ruled}>
        <div style={{ padding: '3px 5px 14px' }}>
          Tax Amount (in words) : <b>{inr(taxTotal)}</b>
        </div>
        {invoice.notes && <div style={{ padding: '0 5px 8px', whiteSpace: 'pre-line' }}>Remarks : {invoice.notes}</div>}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, padding: '0 5px 5px', alignItems: 'end' }}>
          <div>
            <div style={{ textDecoration: 'underline' }}>Declaration</div>
            <div>We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.</div>
          </div>
          {bank && (
            <div>
              <div>Company’s Bank Details</div>
              {[
                ['Bank Name', bank.bankName],
                ['A/c No.', bank.accountNo],
                ['Branch & IFS Code', [bank.branch, bank.ifsc].filter(Boolean).join(' & ')],
              ].map(([label, value]) => (
                <div key={label} style={{ display: 'grid', gridTemplateColumns: '108px 1fr' }}>
                  <span>{label}</span>
                  <b>: {value}</b>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div style={{ ...ruled, display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
        <div style={{ borderRight: LINE, padding: '3px 5px', minHeight: 68 }}>Customer’s Seal and Signature</div>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '3px 5px' }}>
          <div style={{ ...right, ...bold }}>for {LETTERHEAD.name}</div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Prepared by</span>
            <span>Verified by</span>
            <span>Authorised Signatory</span>
          </div>
        </div>
      </div>

      <div style={{ ...centre, marginTop: 4, fontSize: 10 }}>This is a Computer Generated Invoice</div>
    </article>
  );
}
