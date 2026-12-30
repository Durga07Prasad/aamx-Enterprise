import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { Navigate, useParams } from 'react-router';
import { useUser } from '../../auth/AuthContext';
import { ROLE_HOME } from '../../auth/roles';
import { MODULES_BY_SLUG, canOpenModule } from '../../lib/modules';
import type { ModuleProps } from './types';
import ComingSoonPage from './ComingSoonPage';

/** Screens that are built. Everything else shows the "coming soon" page. */
const READY: Record<string, LazyExoticComponent<ComponentType<ModuleProps>>> = {
  'new-customer': lazy(() => import('./customers/NewCustomerPage')),
  'customer-database': lazy(() => import('./customers/CustomerDatabasePage')),
  'customer-ledger': lazy(() => import('./customers/CustomerLedgerPage')),
  'new-agent': lazy(() => import('./agents/NewAgentPage')),
  'new-purchase': lazy(() => import('./purchases/NewPurchasePage')),
  'new-invoice': lazy(() => import('./invoices/NewInvoicePage')),
  'new-voucher': lazy(() => import('./vouchers/NewVoucherPage')),
  'purchase-management': lazy(() => import('./purchases/PurchaseManagementPage')),
  'voucher-management': lazy(() => import('./vouchers/VoucherManagementPage')),
  accounts: lazy(() => import('./accounts/AccountsPage')),
};

/**
 * /modules/:slug — checks the role may open the module (UI only; the server
 * must check again), then renders the module or its preview page.
 */
export default function ModulePage() {
  const { slug = '' } = useParams();
  const user = useUser();
  const mod = MODULES_BY_SLUG[slug];

  if (!mod) return <Navigate to="/not-found" replace />;
  if (!canOpenModule(user.role, mod)) return <Navigate to={ROLE_HOME[user.role]} replace />;

  const Screen = mod.status === 'ready' ? READY[slug] : undefined;
  return Screen ? <Screen mod={mod} /> : <ComingSoonPage mod={mod} />;
}
