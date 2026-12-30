import { LETTERHEAD } from '../../../lib/business';
import { formatDate, formatINR, todayISODate } from '../../../lib/format';
import type { StatementLine } from '../../../lib/ledger';

interface Props {
  title: string;
  /** Who the statement is for. */
  details: { label: string; value: string }[];
  lines: StatementLine[];
  balanceLabel: string;
  balance: number;
  preparedBy: string;
}

const LINE = '1px solid #000';
const cell = (right = false) => ({ border: LINE, padding: '4px 6px', textAlign: right ? ('right' as const) : ('left' as const), verticalAlign: 'top' as const, whiteSpace: right ? ('nowrap' as const) : ('normal' as const) });
const amount = (n: number) => (n ? formatINR(n) : '—');

/** A ledger on paper (A4 portrait): letterhead, the party, every entry, the balance. */
export function LedgerDocument({ title, details, lines, balanceLabel, balance, preparedBy }: Props) {
  const total = (key: 'debit' | 'credit') => formatINR(Math.round(lines.reduce((s, l) => s + l[key], 0) * 100) / 100);
  return (
    <article style={{ fontFamily: 'Manrope, system-ui, sans-serif', color: '#000', fontSize: 11 }}>
      <header style={{ border: LINE, textAlign: 'center', padding: '8px 10px' }}>
        <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '0.04em' }}>{LETTERHEAD.name}</div>
        <div style={{ marginTop: 2 }}>{LETTERHEAD.address}</div>
        <div>
          Phone: {LETTERHEAD.phone} · Email: {LETTERHEAD.email} · GSTIN: {LETTERHEAD.gstNumber}
        </div>
      </header>
      <div style={{ border: LINE, borderTop: 0, textAlign: 'center', padding: '5px 10px' }}>
        <div style={{ fontSize: 14, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.14em' }}>{title}</div>
        <div style={{ fontWeight: 600 }}>As on {formatDate(todayISODate())}</div>
      </div>
      <div style={{ border: LINE, borderTop: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 16px', padding: '6px 10px' }}>
        {details.map((d) => (
          <div key={d.label}>
            <strong>{d.label}:</strong> {d.value || '—'}
          </div>
        ))}
      </div>

      <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 8 }}>
        <thead>
          <tr style={{ background: '#eee' }}>
            <th style={cell()} rowSpan={2}>
              Date
            </th>
            <th style={cell()} rowSpan={2}>
              Description
            </th>
            <th style={{ ...cell(), textAlign: 'center', fontSize: 12.5 }} colSpan={2}>
              Total balance: {formatINR(Math.abs(balance))}
              <div style={{ fontSize: 9.5, fontWeight: 600 }}>{balanceLabel}</div>
            </th>
          </tr>
          <tr style={{ background: '#eee' }}>
            <th style={cell(true)}>Debit</th>
            <th style={cell(true)}>Credit</th>
          </tr>
        </thead>
        <tbody>
          {lines.length === 0 && (
            <tr>
              <td style={{ ...cell(), textAlign: 'center' }} colSpan={4}>
                No entries yet.
              </td>
            </tr>
          )}
          {lines.map((l) => (
            <tr key={l.key} style={{ breakInside: 'avoid' }}>
              <td style={{ ...cell(), whiteSpace: 'nowrap' }}>{formatDate(l.date)}</td>
              <td style={cell()}>
                <strong>{l.particulars}</strong> · {l.description}
              </td>
              <td style={cell(true)}>{amount(l.debit)}</td>
              <td style={cell(true)}>{amount(l.credit)}</td>
            </tr>
          ))}
          <tr style={{ fontWeight: 800, breakInside: 'avoid', fontSize: 12 }}>
            <td style={cell()} colSpan={2}>
              Gross total
            </td>
            <td style={cell(true)}>{total('debit')}</td>
            <td style={cell(true)}>{total('credit')}</td>
          </tr>
        </tbody>
      </table>

      <p style={{ marginTop: 6, fontSize: 9.5 }}>
        Prepared by {preparedBy} on {formatDate(todayISODate())}
      </p>
    </article>
  );
}
