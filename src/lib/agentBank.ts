/*
 * A factory's bank account. The database keeps it as one piece of text, one
 * detail per line, so printouts, ledgers and the Excel export read it as is.
 */

export interface AgentBank {
  bankName: string;
  branch: string;
  accountNumber: string;
  ifsc: string;
}

const LABELS: Record<keyof AgentBank, string> = {
  bankName: 'Bank name',
  branch: 'Branch',
  accountNumber: 'Account number',
  ifsc: 'IFSC code',
};

export const bankText = (bank: AgentBank) =>
  (Object.keys(LABELS) as (keyof AgentBank)[]).map((k) => `${LABELS[k]}: ${bank[k]}`).join('\n');

/** Reads the text back. Older free-typed details are picked apart as far as possible. */
export function parseBank(text: string): AgentBank {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const labelled = (label: string) => {
    const line = lines.find((l) => l.toLowerCase().startsWith(`${label.toLowerCase()}:`));
    return line?.slice(label.length + 1).trim();
  };
  if (labelled(LABELS.bankName) !== undefined) {
    return {
      bankName: labelled(LABELS.bankName) ?? '',
      branch: labelled(LABELS.branch) ?? '',
      accountNumber: labelled(LABELS.accountNumber) ?? '',
      ifsc: labelled(LABELS.ifsc) ?? '',
    };
  }
  const account = /(?:acc(?:ount)?|a\/?c)\s*(?:no\.?|number)?\s*[:\-]?\s*(\d[\d ]{4,24}\d)/i.exec(text);
  const ifsc = /\b[A-Z]{4}0[A-Z0-9]{6}\b/i.exec(text);
  const first = lines.find((l) => !/ifsc|acc|a\/c|\d{6}/i.test(l)) ?? '';
  const [bankName = '', ...branch] = first.split(',').map((p) => p.trim());
  return {
    bankName,
    branch: branch.filter(Boolean).join(', '),
    accountNumber: account?.[1]?.replace(/ /g, '') ?? '',
    ifsc: ifsc?.[0]?.toUpperCase() ?? '',
  };
}
