export interface Stamped {
  id: string;
  createdAt: string;
  createdBy: string; // employee id
  updatedAt?: string;
}

// ── Customers ───────────────────────────────────────────────────
export const GUARANTOR_TYPES = ['Company', 'Company staff', 'Other customer'] as const;
export type GuarantorType = (typeof GUARANTOR_TYPES)[number];

export interface Customer extends Stamped {
  companyName: string;
  name: string;
  mobile: string;
  email: string;
  billingAddress: string;
  gstNumber: string;
  creditLimit: number;
  guarantorType: GuarantorType;
  /** Staff name, or the guarantor customer's id, depending on the type. */
  guarantorRef: string;
  active: boolean;
}

// ── Agents (factories) ─────────────────────────────────────────
export interface Agent extends Stamped {
  factoryName: string;
  name: string;
  mobile: string;
  email: string;
  factoryAddress: string;
  gstNumber: string;
  bankDetails: string;
}

// ── Products (catalogue — the New Products module is pending) ──
export interface Product extends Stamped {
  name: string;
}

// ── Purchases ──────────────────────────────────────────────────
export const UNITS = ['kg', 'box', 'packet', 'tin', 'drum'] as const;
export type Unit = (typeof UNITS)[number];

export const PAYMENT_STATUSES = ['Paid', 'Partial', 'Credit'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface PurchaseItem {
  key: string;
  productId: string;
  productName: string;
  qty: number;
  unit: Unit;
  rate: number;
  total: number;
}

export interface Purchase extends Stamped {
  date: string; // ISO
  agentId: string;
  factoryName: string;
  batchCode: string;
  gst: string;
  items: PurchaseItem[];
  totalAmount: number;
  amountPaid: number;
  paymentStatus: PaymentStatus;
  balancePayable: number;
  /** Path of the supplier bill photo in the private "bills" Storage bucket. */
  invoiceImage?: string;
}

// ── Vouchers (payments made) ───────────────────────────────────
export const VOUCHER_TYPES = [
  'Payment to factories',
  'Transportation charges',
  'Rent',
  'Electricity',
  'Salary',
  'Staff internal expenses',
  'Other business expenses',
] as const;
export type VoucherType = (typeof VOUCHER_TYPES)[number];

export const PAYMENT_MODES = ['Cash', 'UPI', 'Bank'] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];

export interface Voucher extends Stamped {
  date: string; // yyyy-mm-dd
  type: VoucherType;
  /** Display text of who was paid (factory name, purchase id, or free text). */
  paidTo: string;
  /** Linked record: agent id for factories, purchase id for transport. */
  refId?: string;
  particulars?: string;
  amount: number;
  mode: PaymentMode;
}

// ── Invoices (sales billed to customers) ───────────────────────
export const GST_RATES = [0, 5, 12, 18, 28] as const;
export type GstRate = (typeof GST_RATES)[number];

/** Intra-state supply is taxed as CGST + SGST; inter-state as IGST. */
export type SupplyType = 'intra' | 'inter';

/** Same shape as a purchase line: product, quantity, unit and rate. */
export type InvoiceItem = PurchaseItem;

export interface Invoice extends Stamped {
  date: string; // yyyy-mm-dd
  customerId: string;
  /** Customer details as they were when the invoice was made. */
  billTo: {
    companyName: string;
    name: string;
    mobile: string;
    billingAddress: string;
    gstNumber: string;
  };
  items: InvoiceItem[];
  gstRate: GstRate;
  supplyType: SupplyType;
  subtotal: number;
  /** Total GST (CGST + SGST, or IGST). */
  taxAmount: number;
  /** Rounding to the nearest rupee, between −0.50 and +0.50. */
  roundOff: number;
  /** Amount payable: subtotal + tax + round-off. */
  total: number;
  notes?: string;
}

export interface VoucherSettings {
  editAccess: string[]; // employee ids
  deleteAccess: string[];
}
