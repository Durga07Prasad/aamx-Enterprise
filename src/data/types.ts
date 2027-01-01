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

// ── Items (the product catalogue; the id is typed by hand) ─────
export interface Product extends Stamped {
  name: string;
  hsn: string;
  categories: string[];
}

/** A category's id is its name. */
export type ProductCategory = Stamped;

// ── Purchases ──────────────────────────────────────────────────
export const UNITS = ['kg', 'box', 'packet', 'tin', 'can', 'drum'] as const;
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
  /** Quantity × rate, before GST. */
  total: number;
  /** The item's HSN code when the line was added. */
  hsn?: string;
  /** GST percentage typed for this line (older lines have none). */
  gstRate?: number;
  /** Purchase lines: the batch this product came in. */
  batchCode?: string;
}

// ── Samples ────────────────────────────────────────────────────
export interface SampleItem {
  key: string;
  /** The purchase it came from. */
  stockId: string;
  productId: string;
  productName: string;
  qty: number;
  unit: Unit;
}

/** Samples given to one customer. */
export interface SampleIssue extends Stamped {
  date: string; // yyyy-mm-dd
  /** Set when the name is a saved customer. */
  customerId?: string;
  customerName: string;
  /** The member who issued them. */
  issuedBy: string;
  items: SampleItem[];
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

// ── Receipts (money received) ──────────────────────────────────
/** The first choice of receipt type; anything else is typed under "Others". */
export const BILL_RECEIPT = 'Payment from bills';
export const RECEIPT_TYPES = [BILL_RECEIPT, 'Others'] as const;
export type ReceiptTypeChoice = (typeof RECEIPT_TYPES)[number];
export interface Receipt extends Stamped {
  /** Transaction date, yyyy-mm-dd. */
  date: string;
  /** "Payment from bills", or what was typed under "Others". */
  type: string;
  receivedFrom: string;
  /** Set when "received from" is a saved customer; it then posts to their ledger. */
  customerId?: string;
  amount: number;
  mode: PaymentMode;
  /** Bank: reference number. UPI: UTR number. Cash: who took the cash. */
  reference: string;
  /** Set on the payment recorded when a proforma was sold as paid. */
  invoiceId?: string;
}

// ── Sale invoices, estimates and proforma invoices ─────────────
/** Intra-state supply is taxed as CGST + SGST; inter-state as IGST. */
export type SupplyType = 'intra' | 'inter';

/** Same shape as a purchase line: product, quantity, unit and rate. */
export type InvoiceItem = PurchaseItem;

/** Where goods are delivered, when that isn't the buyer's own address. */
export interface Consignee {
  name: string;
  address: string;
  phone: string;
  gstin: string;
}

/** What a tax invoice prints about delivery and references. Only filled fields are kept. */
export interface Dispatch {
  ewayBillNo?: string;
  deliveryNote?: string;
  deliveryNoteDate?: string;
  paymentTerms?: string;
  /** The proforma invoice chosen as the reference on the New Sale Invoice form. */
  proforma?: string;
  otherReferences?: string;
  buyerOrderNo?: string;
  buyerOrderDate?: string;
  dispatchDocNo?: string;
  dispatchedThrough?: string;
  destination?: string;
  billOfLading?: string;
  vehicleNo?: string;
  termsOfDelivery?: string;
  /** Left out when the goods go to the buyer. */
  consignee?: Consignee;
  /** Left out when the goods leave from our own address. */
  dispatchFrom?: string;
}

export interface Invoice extends Stamped {
  date: string; // yyyy-mm-dd
  /** Sale invoices only. */
  dispatch?: Dispatch;
  // The next six are on proforma invoices only, and are set by the database.
  /** The quotation it was converted from. */
  sourceQuotation?: string;
  /** The sale invoice made from it. */
  invoiceId?: string;
  saleType?: 'payment' | 'credit';
  utr?: string;
  creditStatus?: 'pending' | 'rejected';
  creditRequestedBy?: string;
  /** The date and details asked for while a credit sale waits. */
  saleDetails?: { date?: string | null; dispatch?: Dispatch };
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
  /** The single GST rate of the document; empty when its lines differ. */
  gstRate?: number;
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
