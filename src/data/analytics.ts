import { useMemo } from 'react';
import type { Records } from '../lib/analytics/model';
import { useCollection } from './db';
import { agentsRepo, customersRepo, estimatesRepo, invoicesRepo, productsRepo, proformasRepo, purchasesRepo, receiptsRepo, samplesRepo, vouchersRepo } from './repos';

/*
 * Where Business Analytics gets its records: the workspace's own live
 * collections. Another source only has to return the same shape.
 */
export function useAnalyticsData(): Records {
  const customers = useCollection(customersRepo);
  const agents = useCollection(agentsRepo);
  const products = useCollection(productsRepo);
  const invoices = useCollection(invoicesRepo);
  const estimates = useCollection(estimatesRepo);
  const proformas = useCollection(proformasRepo);
  const purchases = useCollection(purchasesRepo);
  const vouchers = useCollection(vouchersRepo);
  const receipts = useCollection(receiptsRepo);
  const samples = useCollection(samplesRepo);
  return useMemo(
    () => ({ customers, agents, products, invoices, estimates, proformas, purchases, vouchers, receipts, samples }),
    [customers, agents, products, invoices, estimates, proformas, purchases, vouchers, receipts, samples],
  );
}
