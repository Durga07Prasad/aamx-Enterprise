import { LETTERHEAD } from '../../../lib/business';
import { formatDate, todayISODate } from '../../../lib/format';
import { display, totalsOf, type Report } from '../../../lib/reports';

interface Props {
  title: string;
  /** "01 Apr 2026 to 30 Dec 2026", or "As on …". */
  period: string;
  report: Report;
  preparedBy: string;
  /** Name of the first table, when there are more below it. */
  heading?: string;
  more?: { heading: string; report: Report }[];
}

const LINE = '1px solid #000';

/** A report on paper: the company's letterhead, the headline figures, then every record. A4 landscape. */
/** One ruled table with its totals; the headings repeat on every page. */
function Grid({ report: { columns, rows, note }, heading, totals }: { report: Report; heading?: string; totals: ReturnType<typeof totalsOf> }) {
  const right = (i: number) => columns[i]!.type === 'money' || columns[i]!.type === 'number';
  const cell = (i: number) => ({ border: LINE, padding: '4px 5px', textAlign: right(i) ? ('right' as const) : ('left' as const), whiteSpace: right(i) || columns[i]!.type === 'date' ? ('nowrap' as const) : ('normal' as const) });
  return (
    <div style={{ marginTop: 8 }}>
      {heading && <div style={{ fontSize: 11.5, fontWeight: 800, margin: '6px 0 4px', breakAfter: 'avoid' }}>{heading}</div>}
      {rows.length === 0 ? (
        <p style={{ border: LINE, padding: 12, textAlign: 'center' }}>No records in this period.</p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              {columns.map((c, i) => (
                <th key={c.header} style={{ ...cell(i), background: '#eee', fontWeight: 800 }}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r} style={{ breakInside: 'avoid' }}>
                {columns.map((c, i) => (
                  <td key={c.header} style={{ ...cell(i), verticalAlign: 'top' }}>
                    {display(row[i], c)}
                  </td>
                ))}
              </tr>
            ))}
            {totals && (
              <tr style={{ breakInside: 'avoid', fontWeight: 800 }}>
                {columns.map((c, i) => (
                  <td key={c.header} style={cell(i)}>
                    {totals[i] === '' ? '' : display(totals[i], c)}
                  </td>
                ))}
              </tr>
            )}
          </tbody>
        </table>
      )}
      {note && <p style={{ marginTop: 6, fontSize: 9.5 }}>{note}</p>}
    </div>
  );
}

export function ReportDocument({ title, period, report, preparedBy, heading, more = [] }: Props) {
  const { summary } = report;

  return (
    <article style={{ fontFamily: 'Manrope, system-ui, sans-serif', color: '#000', fontSize: 10.5 }}>
      {/* this sheet only is wide; the style leaves with it */}
      <style>{'@page { size: A4 landscape; margin: 0; }'}</style>

      <header style={{ border: LINE, textAlign: 'center', padding: '8px 10px' }}>
        <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '0.04em' }}>{LETTERHEAD.name}</div>
        <div style={{ marginTop: 2 }}>{LETTERHEAD.address}</div>
        <div>
          Phone: {LETTERHEAD.phone} · Email: {LETTERHEAD.email} · GSTIN: {LETTERHEAD.gstNumber}
        </div>
      </header>
      <div style={{ border: LINE, borderTop: 0, textAlign: 'center', padding: '5px 10px' }}>
        <div style={{ fontSize: 14, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.14em' }}>{title}</div>
        <div style={{ fontWeight: 600 }}>{period}</div>
      </div>

      <div style={{ display: 'flex', borderLeft: LINE, borderBottom: LINE }}>
        {summary.map((s) => (
          <div key={s.label} style={{ flex: 1, borderRight: LINE, padding: '5px 8px', textAlign: 'center' }}>
            <div style={{ fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{s.label}</div>
            <div style={{ fontSize: 13, fontWeight: 800 }}>{s.value}</div>
          </div>
        ))}
      </div>

      <Grid report={report} heading={heading} totals={totalsOf(report)} />
      {more.map((section) => (
        <Grid key={section.heading} report={section.report} heading={section.heading} totals={totalsOf(section.report)} />
      ))}

      <p style={{ marginTop: 6, fontSize: 9.5 }}>
        Prepared by {preparedBy} on {formatDate(todayISODate())}
      </p>
    </article>
  );
}
