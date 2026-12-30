export const required = (v: string) => v.trim().length > 0;

/** Indian mobile number, with or without +91 / spaces / dashes. */
export const isMobile = (v: string) => /^(?:\+?91)?[6-9]\d{9}$/.test(v.replace(/[\s-]/g, ''));

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

/** 15-character GSTIN, e.g. 29AAFCF1122K1Z3. */
export const isGST = (v: string) => /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v.trim().toUpperCase());

export type Errors<T> = Partial<Record<keyof T, string>>;

/** Moves focus to the first field with an error. Field ids are `${prefix}-${key}`. */
export function focusFirstError<T>(prefix: string, errors: Errors<T>, order: Array<keyof T>) {
  const first = order.find((k) => errors[k]);
  if (first) {
    const el = document.getElementById(`${prefix}-${String(first)}`);
    el?.focus();
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

/** A record number typed by hand, e.g. from a voucher book: letters, digits, - / . */
export const isRecordNumber = (v: string) => /^[A-Za-z0-9][A-Za-z0-9\-/.]{0,29}$/.test(v);
