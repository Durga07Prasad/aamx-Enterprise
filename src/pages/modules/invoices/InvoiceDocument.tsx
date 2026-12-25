import type { Invoice } from '../../../data/types';
import { MangoMark } from '../../../components/brand/MangoMark';
import { BUSINESS } from '../../../lib/business';
import { amountInWords, formatDate, formatINR, formatNumber } from '../../../lib/format';
import { taxBreakup } from '../../../lib/invoice';

const label = 'text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-[#8A6A1F]';
const rule = { borderBottom: '1px solid rgba(201,162,75,.35)' };

/** Printable tax invoice in the house style (green band, gold rules, cream paper). */
export function InvoiceDocument({ invoice, preparedBy }: { invoice: Invoice; preparedBy: string }) {
  const { cgst, sgst, igst } = taxBreakup(invoice);
  const half = invoice.gstRate / 2;
  const b = invoice.billTo;

  const totals: [string, number][] = [
    ['Taxable value', invoice.subtotal],
    ...(invoice.gstRate === 0
      ? ([['GST (0%)', 0]] as [string, number][])
      : invoice.supplyType === 'intra'
        ? ([
            [`CGST @ ${half}%`, cgst],
            [`SGST @ ${half}%`, sgst],
          ] as [string, number][])
        : ([[`IGST @ ${invoice.gstRate}%`, igst]] as [string, number][])),
    ...(invoice.roundOff ? ([['Round off', invoice.roundOff]] as [string, number][]) : []),
  ];

  return (
    <article
      className="mx-auto max-w-[760px] overflow-hidden rounded-[18px] border border-[#C9A24B] text-[#2A1A0A]"
      style={{ background: '#FFFCF5', fontFamily: 'Manrope, system-ui, sans-serif' }}
    >
      <header className="flex items-center justify-between gap-6 px-8 py-6" style={{ background: 'linear-gradient(135deg,#1F4D2B,#143820)' }}>
        <div className="flex items-center gap-3 text-[#FFF8EC]">
          <MangoMark className="size-12" tone="cream" />
          <div>
            <div className="font-display text-[28px] font-semibold leading-none">
              Aam<span className="italic" style={{ color: '#EAD7A6' }}>X</span>
            </div>
            <div className="mt-1.5 text-[9.5px] font-bold uppercase tracking-[0.32em] text-[#EAD7A6]">Enterprises</div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[11px] font-extrabold uppercase tracking-[0.34em] text-[#EAD7A6]">Tax invoice</div>
          <div className="mt-1 font-display text-[24px] font-semibold text-[#FFF8EC]">{invoice.id}</div>
        </div>
      </header>
      <div style={{ height: 4, background: 'linear-gradient(90deg,#C9A24B,#F4A300,#C9A24B)' }} />

      <div className="px-8 py-7">
        <div className="grid grid-cols-2 gap-6 text-[13px]">
          <section>
            <div className={label}>Billed by</div>
            <div className="mt-1 text-[15px] font-bold">{BUSINESS.company}</div>
            <div className="mt-0.5 font-semibold leading-snug text-[#5C4632]">{BUSINESS.address}</div>
            {BUSINESS.gstNumber && <div className="mt-1 font-bold">GSTIN {BUSINESS.gstNumber}</div>}
            <div className="mt-0.5 font-semibold text-[#5C4632]">
              State: {BUSINESS.state} ({BUSINESS.stateCode})
            </div>
          </section>
          <section className="text-right">
            <div className={label}>Invoice date</div>
            <div className="mt-0.5 text-[15px] font-bold">{formatDate(invoice.date)}</div>
            <div className={`${label} mt-3`}>Supply</div>
            <div className="mt-0.5 font-bold">{invoice.supplyType === 'intra' ? 'Within state (CGST + SGST)' : 'Inter-state (IGST)'}</div>
          </section>
        </div>

        <section className="mt-6 rounded-[14px] px-5 py-4" style={{ background: '#FFF8EC', border: '1px solid rgba(201,162,75,.45)' }}>
          <div className={label}>Bill to</div>
          <div className="mt-1 text-[16px] font-bold">{b.companyName}</div>
          <div className="text-[13px] font-semibold text-[#5C4632]">
            {b.name} · {b.mobile} · Customer {invoice.customerId}
          </div>
          <div className="mt-1 whitespace-pre-line text-[13px] font-semibold leading-snug text-[#5C4632]">{b.billingAddress}</div>
          <div className="mt-1 text-[13px] font-bold">{b.gstNumber ? `GSTIN ${b.gstNumber}` : 'Unregistered buyer (no GSTIN)'}</div>
        </section>

        <table className="mt-6 w-full border-collapse text-[13px]">
          <thead>
            <tr style={{ borderBottom: '1.5px solid #C9A24B' }} className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-[#5C4632]">
              <th scope="col" className="py-2 pr-2 text-left">#</th>
              <th scope="col" className="py-2 pr-2 text-left">Product</th>
              <th scope="col" className="py-2 pr-2 text-right">Qty</th>
              <th scope="col" className="py-2 pr-2 text-left">Unit</th>
              <th scope="col" className="py-2 pr-2 text-right">Rate</th>
              <th scope="col" className="py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((i, n) => (
              <tr key={i.key} style={rule}>
                <td className="py-2.5 pr-2 font-semibold text-[#5C4632]">{n + 1}</td>
                <td className="py-2.5 pr-2 font-bold">{i.productName}</td>
                <td className="py-2.5 pr-2 text-right font-semibold tabular">{formatNumber(i.qty)}</td>
                <td className="py-2.5 pr-2 font-semibold">{i.unit}</td>
                <td className="py-2.5 pr-2 text-right font-semibold tabular">{formatINR(i.rate)}</td>
                <td className="py-2.5 text-right font-bold tabular">{formatINR(i.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-5 flex justify-end">
          <table className="w-[320px] border-collapse text-[13px]">
            <tbody>
              {totals.map(([k, v]) => (
                <tr key={k} style={rule}>
                  <th scope="row" className="py-2 pr-4 text-left font-bold text-[#5C4632]">
                    {k}
                  </th>
                  <td className="py-2 text-right font-semibold tabular">{formatINR(v)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-5 rounded-[14px] px-6 py-5" style={{ background: '#FFF3D6', border: '1px solid rgba(201,162,75,.6)' }}>
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#8A6A1F]">Amount payable</span>
            <span className="font-display text-[32px] font-semibold">{formatINR(invoice.total)}</span>
          </div>
          <p className="mt-1 text-[13px] font-semibold italic text-[#5C4632]">{amountInWords(invoice.total)}</p>
        </div>

        {invoice.notes && (
          <div className="mt-5 text-[13px]">
            <div className={label}>Notes</div>
            <p className="mt-1 whitespace-pre-line font-semibold text-[#5C4632]">{invoice.notes}</p>
          </div>
        )}

        <div className="mt-14 grid grid-cols-2 gap-10 text-center text-[11.5px] font-bold uppercase tracking-[0.14em] text-[#5C4632]">
          <div className="pt-2" style={{ borderTop: '1px solid #2A1A0A' }}>
            Prepared by · {preparedBy}
          </div>
          <div className="pt-2" style={{ borderTop: '1px solid #2A1A0A' }}>
            For {BUSINESS.company} · Authorised signatory
          </div>
        </div>
      </div>

      <footer className="px-8 py-4 text-center text-[11px] font-semibold text-[#5C4632]" style={{ borderTop: '1px solid rgba(201,162,75,.45)', background: '#FFF8EC' }}>
        {BUSINESS.company} · {BUSINESS.address} · {BUSINESS.email}
      </footer>
    </article>
  );
}
