import type { Consignee, Dispatch } from '../../../data/types';
import { LETTERHEAD } from '../../../lib/business';

/* The delivery details of a sale invoice, as the form holds them. */

export interface DispatchDraft {
  ewayBillNo: string;
  deliveryNote: string;
  deliveryNoteDate: string;
  paymentTerms: string;
  otherReferences: string;
  buyerOrderNo: string;
  buyerOrderDate: string;
  dispatchDocNo: string;
  dispatchedThrough: string;
  destination: string;
  billOfLading: string;
  vehicleNo: string;
  termsOfDelivery: string;
  dispatchFrom: string;
  /** The goods go somewhere other than the buyer's address. */
  shipElsewhere: boolean;
  shipName: string;
  shipAddress: string;
  shipPhone: string;
  shipGstin: string;
}

const TEXT = [
  'ewayBillNo', 'deliveryNote', 'deliveryNoteDate', 'paymentTerms', 'otherReferences', 'buyerOrderNo',
  'buyerOrderDate', 'dispatchDocNo', 'dispatchedThrough', 'destination', 'billOfLading', 'vehicleNo', 'termsOfDelivery',
] as const;

export function dispatchDraft(saved: Dispatch = {}): DispatchDraft {
  const c = saved.consignee;
  return {
    ...(Object.fromEntries(TEXT.map((k) => [k, saved[k] ?? ''])) as Record<(typeof TEXT)[number], string>),
    dispatchFrom: saved.dispatchFrom ?? LETTERHEAD.address,
    shipElsewhere: !!c,
    shipName: c?.name ?? '',
    shipAddress: c?.address ?? '',
    shipPhone: c?.phone ?? '',
    shipGstin: c?.gstin ?? '',
  };
}

/** What gets saved: only the filled fields. */
export function toDispatch(d: DispatchDraft, proforma: string): Dispatch {
  const out: Dispatch = {};
  for (const k of TEXT) {
    const value = d[k].trim();
    if (value) out[k] = value;
  }
  if (out.ewayBillNo) out.ewayBillNo = out.ewayBillNo.replace(/\s/g, '');
  if (out.vehicleNo) out.vehicleNo = out.vehicleNo.toUpperCase();
  if (proforma) out.proforma = proforma;
  const from = d.dispatchFrom.trim();
  if (from && from !== LETTERHEAD.address) out.dispatchFrom = from;
  if (d.shipElsewhere) {
    const consignee: Consignee = {
      name: d.shipName.trim(),
      address: d.shipAddress.trim(),
      phone: d.shipPhone.trim(),
      gstin: d.shipGstin.trim().toUpperCase(),
    };
    out.consignee = consignee;
  }
  return out;
}

export type DispatchErrors = Partial<Record<keyof DispatchDraft, string>>;

export function dispatchErrors(d: DispatchDraft): DispatchErrors {
  const e: DispatchErrors = {};
  const eway = d.ewayBillNo.replace(/\s/g, '');
  if (eway && !/^\d{12}$/.test(eway)) e.ewayBillNo = 'An e-Way bill number has 12 digits.';
  if (d.shipElsewhere) {
    if (!d.shipName.trim()) e.shipName = 'Enter who receives the goods.';
    if (!d.shipAddress.trim()) e.shipAddress = 'Enter the delivery address.';
    const gstin = d.shipGstin.trim();
    if (gstin && !/^\d{2}[A-Za-z0-9]{13}$/.test(gstin)) e.shipGstin = 'A GSTIN has 15 characters and starts with the state code.';
  }
  return e;
}

/** Form fields in the order they appear, for moving to the first mistake. */
export const DISPATCH_ORDER: Array<keyof DispatchDraft> = ['shipName', 'shipAddress', 'shipGstin', 'ewayBillNo'];
