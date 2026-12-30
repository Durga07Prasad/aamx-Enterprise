import { peekSeries } from '../../../data/db';
import { estimatesRepo, invoicesRepo, proformasRepo } from '../../../data/repos';

/* The three sale documents share one form and one printed layout. */

export interface SaleKind {
  repo: typeof invoicesRepo;
  /** Prefix for the form's element ids. */
  formId: string;
  /** "invoice", "estimate", … as used inside sentences. */
  noun: string;
  /** Printed at the top of the document. */
  heading: string;
  amountLabel: string;
  /** Label of the number on the printed page. */
  numberLabel: string;
  /** Code in the financial-year number (AMX/QO/…). */
  series: 'QO' | 'PI' | '';
  /** A tax invoice number has a 16-character limit, so its year is written 26-27. */
  shortYear?: boolean;
  /** Only a sale invoice is posted to the customer ledger. */
  ledger: boolean;
  /** What the ⋮ menu turns it into. */
  converts?: 'proforma' | 'sale';
}

/** Keyed by module slug. */
export const SALE_KINDS: Record<string, SaleKind> = {
  'new-invoice': {
    repo: invoicesRepo,
    formId: 'invoice',
    noun: 'invoice',
    heading: 'Tax Invoice',
    amountLabel: 'Amount payable',
    numberLabel: 'Invoice No.',
    series: '',
    shortYear: true,
    ledger: true,
  },
  'new-estimate': {
    repo: estimatesRepo,
    formId: 'estimate',
    noun: 'quotation',
    heading: 'Quotation',
    amountLabel: 'Quotation amount',
    numberLabel: 'Quotation No.',
    series: 'QO',
    ledger: false,
    converts: 'proforma',
  },
  'new-proforma': {
    repo: proformasRepo,
    formId: 'proforma',
    noun: 'proforma invoice',
    heading: 'Proforma Invoice',
    amountLabel: 'Amount payable',
    numberLabel: 'Proforma No.',
    series: 'PI',
    ledger: false,
    converts: 'sale',
  },
};

/** The number a document of this kind and date should receive. */
export const nextNumber = (kind: SaleKind, date: string, ids: string[]) => peekSeries(kind.series, date, ids, kind.shortYear);

export const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
