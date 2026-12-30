import { useMemo, useState } from 'react';
import { useCollection } from '../../../data/db';
import { invoicesRepo, productsRepo, purchasesRepo, samplesRepo } from '../../../data/repos';
import { Segmented } from '../../../components/ui/form';
import { EmptyState, Panel, StatusPill } from '../../../components/ui/layout';
import { formatDate, formatNumber } from '../../../lib/format';
import { lotRows, stockRows } from '../../../lib/stock';
import { cn } from '../../../lib/cn';

const th = 'px-4 py-2.5';
const qty = 'px-4 py-3 text-right font-semibold tabular text-ink';
const left = (n: number) => cn('px-4 py-3 text-right font-bold tabular', n < 0 ? 'text-ember' : n > 0 ? 'text-leaf' : 'text-ink-soft');

/** What was purchased, sold, issued as samples and what remains: by product or by stock ID. */
export function StockPanel({ query }: { query: string }) {
  const products = useCollection(productsRepo);
  const purchases = useCollection(purchasesRepo);
  const invoices = useCollection(invoicesRepo);
  const samples = useCollection(samplesRepo);
  const [by, setBy] = useState<'product' | 'stock'>('product');
  const all = useMemo(() => stockRows(products, purchases, invoices, samples), [products, purchases, invoices, samples]);
  // newest stock on top
  const lots = useMemo(() => lotRows(products, purchases, invoices, samples).reverse(), [products, purchases, invoices, samples]);

  const q = query.trim().toLowerCase();
  const matches = (values: string[]) => !q || values.some((v) => v.toLowerCase().includes(q));
  const rows = all.filter((r) => matches([r.productId, r.name, r.hsn, ...r.categories]));
  const lotList = lots.filter((r) => matches([r.stockId, r.productId, r.name]));
  const inStock = all.filter((r) => r.remaining > 0).length;
  const short = all.filter((r) => r.remaining < 0).length;
  const empty = by === 'product' ? rows.length === 0 : lotList.length === 0;

  return (
    <Panel bodyClassName="p-2 sm:p-3">
      <div className="mb-3 flex flex-col gap-3 px-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
        <Segmented
          id="stock-by"
          label="Stock by"
          value={by}
          onChange={setBy}
          options={[
            { value: 'product', label: 'By product' },
            { value: 'stock', label: 'By stock ID' },
          ]}
        />
        <div className="flex flex-wrap gap-2">
          <StatusPill tone="green">{inStock} in stock</StatusPill>
          {short > 0 && <StatusPill tone="red">{short} sold more than purchased</StatusPill>}
        </div>
      </div>
      {empty ? (
        <EmptyState title={q ? 'No matching items' : by === 'product' ? 'No items yet' : 'No purchases yet'} />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-gold/30 bg-white/60">
          <table className="w-full min-w-[720px] text-left text-[13.5px]">
            <thead>
              <tr className="border-b border-gold/25 text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink-soft">
                <th scope="col" className={th}>{by === 'product' ? 'Product ID' : 'Stock ID'}</th>
                <th scope="col" className={th}>Item</th>
                <th scope="col" className={th}>Unit</th>
                <th scope="col" className={cn(th, 'text-right')}>Purchased</th>
                <th scope="col" className={cn(th, 'text-right')}>Sold</th>
                <th scope="col" className={cn(th, 'text-right')}>Samples</th>
                <th scope="col" className={cn(th, 'text-right')}>Remaining stock</th>
              </tr>
            </thead>
            <tbody>
              {by === 'product'
                ? rows.map((r) => (
                    <tr key={r.key} className="border-b border-gold/15 last:border-0">
                      <td className="whitespace-nowrap px-4 py-3 font-display font-semibold tabular text-leaf">{r.productId}</td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-ink">{r.name}</p>
                        {(r.hsn || r.categories.length > 0) && (
                          <p className="text-[12px] font-semibold text-ink-soft">
                            {[r.hsn && `HSN ${r.hsn}`, r.categories.join(', ')].filter(Boolean).join(' · ')}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold text-ink-soft">{r.unit || '—'}</td>
                      <td className={qty}>{formatNumber(r.purchased)}</td>
                      <td className={qty}>{formatNumber(r.sold)}</td>
                      <td className={qty}>{formatNumber(r.sampled)}</td>
                      <td className={left(r.remaining)}>{formatNumber(r.remaining)}</td>
                    </tr>
                  ))
                : lotList.map((r) => (
                    <tr key={r.key} className="border-b border-gold/15 last:border-0">
                      <td className="whitespace-nowrap px-4 py-3">
                        <p className="font-display font-semibold tabular text-leaf">{r.stockId}</p>
                        <p className="text-[12px] font-semibold text-ink-soft">{formatDate(r.date)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-ink">{r.name}</p>
                        <p className="text-[12px] font-semibold text-ink-soft">{r.productId}</p>
                      </td>
                      <td className="px-4 py-3 font-semibold text-ink-soft">{r.unit}</td>
                      <td className={qty}>{formatNumber(r.purchased)}</td>
                      <td className={qty}>{formatNumber(r.sold)}</td>
                      <td className={qty}>{formatNumber(r.sampled)}</td>
                      <td className={left(r.remaining)}>{formatNumber(r.remaining)}</td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      )}
      {by === 'stock' && !empty && (
        <p className="px-3 pt-3 text-[12.5px] font-semibold text-ink-soft">Sales are taken from the oldest stock first.</p>
      )}
    </Panel>
  );
}
