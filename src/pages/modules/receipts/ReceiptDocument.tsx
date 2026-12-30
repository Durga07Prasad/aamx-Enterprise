import type { Receipt } from '../../../data/types';
import { LETTERHEAD } from '../../../lib/business';
import { amountInWords, formatDate, formatINR } from '../../../lib/format';
import { REFERENCE_LABEL } from './ReceiptForm';

/** Printable receipt for money received, in the same house style as the voucher. */
export function ReceiptDocument({ receipt, preparedBy }: { receipt: Receipt; preparedBy: string }) {
  const rows: [string, string][] = [
    ['Receipt type', receipt.type],
    ['Received from', receipt.receivedFrom],
    ['Payment mode', receipt.mode],
    [REFERENCE_LABEL[receipt.mode], receipt.reference],
    ...(receipt.invoiceId ? ([['Against invoice', receipt.invoiceId]] as [string, string][]) : []),
  ];

  return (
    <article
      className="mx-auto max-w-[720px] overflow-hidden rounded-[18px] border border-[#C9A24B] text-[#2A1A0A]"
      style={{ background: '#FFFCF5', fontFamily: 'Manrope, system-ui, sans-serif' }}
    >
      <header className="flex items-center justify-between gap-6 px-8 py-6" style={{ background: 'linear-gradient(135deg,#1F4D2B,#143820)' }}>
        <div className="text-[#FFF8EC]">
          <div className="font-display text-[28px] font-semibold leading-none">
            Aam<span className="italic" style={{ color: '#EAD7A6' }}>X</span>
          </div>
          <div className="mt-1.5 text-[9.5px] font-bold uppercase tracking-[0.32em] text-[#EAD7A6]">Enterprises</div>
        </div>
        <div className="text-right">
          <div className="text-[11px] font-extrabold uppercase tracking-[0.34em] text-[#EAD7A6]">Receipt</div>
          <div className="mt-1 font-display text-[24px] font-semibold text-[#FFF8EC]">{receipt.id}</div>
        </div>
      </header>
      <div style={{ height: 4, background: 'linear-gradient(90deg,#C9A24B,#F4A300,#C9A24B)' }} />

      <div className="px-8 py-7">
        <div className="mb-6 flex flex-wrap justify-between gap-4 text-[13px]">
          <div>
            <div className="text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-[#8A6A1F]">Date</div>
            <div className="mt-0.5 text-[15px] font-bold">{formatDate(receipt.date)}</div>
          </div>
          <div className="text-right">
            <div className="text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-[#8A6A1F]">Prepared by</div>
            <div className="mt-0.5 text-[15px] font-bold">{preparedBy}</div>
          </div>
        </div>

        <table className="w-full border-collapse text-[14px]">
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k} style={{ borderBottom: '1px solid rgba(201,162,75,.35)' }}>
                <th scope="row" className="w-[34%] py-3 pr-4 text-left text-[11.5px] font-extrabold uppercase tracking-[0.14em] text-[#5C4632]">
                  {k}
                </th>
                <td className="py-3 font-semibold">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-7 rounded-[14px] px-6 py-5" style={{ background: '#FFF3D6', border: '1px solid rgba(201,162,75,.6)' }}>
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#8A6A1F]">Amount received</span>
            <span className="font-display text-[32px] font-semibold">{formatINR(receipt.amount)}</span>
          </div>
          <p className="mt-1 text-[13px] font-semibold italic text-[#5C4632]">{amountInWords(receipt.amount)}</p>
        </div>

        <div className="mt-14 grid grid-cols-2 gap-16 text-center text-[11.5px] font-bold uppercase tracking-[0.14em] text-[#5C4632]">
          {['Payer’s signature', 'Authorised signatory'].map((s) => (
            <div key={s} className="pt-2" style={{ borderTop: '1px solid #2A1A0A' }}>
              {s}
            </div>
          ))}
        </div>
      </div>

      <footer className="px-8 py-4 text-center text-[11px] font-semibold text-[#5C4632]" style={{ borderTop: '1px solid rgba(201,162,75,.45)', background: '#FFF8EC' }}>
        {LETTERHEAD.name} · {LETTERHEAD.address} · {LETTERHEAD.phone} · {LETTERHEAD.email}
      </footer>
    </article>
  );
}
