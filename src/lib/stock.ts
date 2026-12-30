import type { Invoice, Product, Purchase, SampleIssue, Unit } from '../data/types';

/*
 * Stock is worked out from the records, never typed: what purchases brought
 * in, minus what sale invoices sold and what was issued as samples.
 * Quotations and proforma invoices move nothing. Quantities are kept apart
 * by unit (kg, box, …).
 */

export interface StockRow {
  key: string;
  productId: string;
  name: string;
  hsn: string;
  categories: string[];
  /** Empty for an item that has never been bought or sold. */
  unit: string;
  purchased: number;
  sold: number;
  sampled: number;
  remaining: number;
}

/** One product of one purchase: what a stock ID still holds. */
export interface LotRow {
  key: string;
  stockId: string;
  date: string;
  productId: string;
  name: string;
  unit: Unit;
  purchased: number;
  sold: number;
  sampled: number;
  remaining: number;
}

const round = (n: number) => Math.round(n * 1000) / 1000;

export function stockRows(
  products: readonly Product[],
  purchases: readonly Purchase[],
  invoices: readonly Invoice[],
  samples: readonly SampleIssue[],
): StockRow[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const rows = new Map<string, StockRow>();
  const rowFor = (productId: string, unit: string, lineName: string) => {
    const key = `${productId}|${unit}`;
    let row = rows.get(key);
    if (!row) {
      const p = byId.get(productId);
      row = {
        key,
        productId,
        // an item deleted since keeps the name it was bought or sold under
        name: p?.name ?? lineName,
        hsn: p?.hsn ?? '',
        categories: p?.categories ?? [],
        unit,
        purchased: 0,
        sold: 0,
        sampled: 0,
        remaining: 0,
      };
      rows.set(key, row);
    }
    return row;
  };

  for (const purchase of purchases) for (const i of purchase.items) rowFor(i.productId, i.unit, i.productName).purchased += i.qty;
  for (const invoice of invoices) for (const i of invoice.items) rowFor(i.productId, i.unit, i.productName).sold += i.qty;
  for (const sample of samples) for (const i of sample.items) rowFor(i.productId, i.unit, i.productName).sampled += i.qty;

  const moved = new Set([...rows.values()].map((r) => r.productId));
  for (const p of products) if (!moved.has(p.id)) rowFor(p.id, '', p.name);

  return [...rows.values()]
    .map((r) => ({ ...r, purchased: round(r.purchased), sold: round(r.sold), sampled: round(r.sampled), remaining: round(r.purchased - r.sold - r.sampled) }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.unit.localeCompare(b.unit));
}

/**
 * Stock by stock ID, oldest first. A sample names its stock ID; a sale
 * invoice does not, so what was sold comes out of the oldest stock first.
 */
export function lotRows(
  products: readonly Product[],
  purchases: readonly Purchase[],
  invoices: readonly Invoice[],
  samples: readonly SampleIssue[],
): LotRow[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const lots = new Map<string, LotRow>();
  const oldestFirst = [...purchases].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  for (const purchase of oldestFirst) {
    for (const i of purchase.items) {
      const key = `${purchase.id}|${i.productId}|${i.unit}`;
      const lot = lots.get(key);
      if (lot) lot.purchased += i.qty;
      else {
        lots.set(key, {
          key,
          stockId: purchase.id,
          date: purchase.date,
          productId: i.productId,
          name: byId.get(i.productId)?.name ?? i.productName,
          unit: i.unit,
          purchased: i.qty,
          sold: 0,
          sampled: 0,
          remaining: 0,
        });
      }
    }
  }

  for (const sample of samples) {
    for (const i of sample.items) {
      const lot = lots.get(`${i.stockId}|${i.productId}|${i.unit}`);
      if (lot) lot.sampled += i.qty;
    }
  }

  const toSell = new Map<string, number>();
  for (const invoice of invoices) for (const i of invoice.items) toSell.set(`${i.productId}|${i.unit}`, (toSell.get(`${i.productId}|${i.unit}`) ?? 0) + i.qty);

  return [...lots.values()].map((lot) => {
    const product = `${lot.productId}|${lot.unit}`;
    const available = Math.max(0, lot.purchased - lot.sampled);
    const sold = Math.min(available, toSell.get(product) ?? 0);
    toSell.set(product, (toSell.get(product) ?? 0) - sold);
    return { ...lot, purchased: round(lot.purchased), sampled: round(lot.sampled), sold: round(sold), remaining: round(available - sold) };
  });
}
