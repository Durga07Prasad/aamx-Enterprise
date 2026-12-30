import { totalsOf, type Cell, type Report } from '../reports';

/* CSV for spreadsheets: one block per table, headed by its name. */

export interface Section {
  heading: string;
  report: Report;
}

function field(value: Cell) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return String(value);
  // a spreadsheet would run text that starts like a formula
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(title: string, sections: Section[]) {
  const lines = [field(title), ''];
  for (const { heading, report } of sections) {
    lines.push(field(heading), report.columns.map((c) => field(c.header)).join(','));
    for (const row of report.rows) lines.push(row.map(field).join(','));
    const totals = totalsOf(report);
    if (totals) lines.push(totals.map(field).join(','));
    lines.push('');
  }
  // the mark at the start tells Excel the file is UTF-8, so ₹ survives
  return `\uFEFF${lines.join('\r\n')}`;
}

export function downloadCsv(fileName: string, title: string, sections: Section[]) {
  const url = URL.createObjectURL(new Blob([toCsv(title, sections)], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${fileName}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
