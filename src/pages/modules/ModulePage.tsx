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
  'agent-ledger': lazy(() => import('./agents/AgentLedgerPage')),
  'new-agent': lazy(() => import('./agents/NewAgentPage')),
  'new-purchase': lazy(() => import('./purchases/NewPurchasePage')),
  'new-products': lazy(() => import('./products/NewProductPage')),
  'sample-issue': lazy(() => import('./samples/SampleIssuePage')),
  inventory: lazy(() => import('./inventory/InventoryPage')),
  'new-invoice': lazy(() => import('./invoices/NewInvoicePage')),
  'new-estimate': lazy(() => import('./invoices/DocumentListPage')),
  'new-proforma': lazy(() => import('./invoices/DocumentListPage')),
  'new-voucher': lazy(() => import('./vouchers/NewVoucherPage')),
  'new-receipt': lazy(() => import('./receipts/NewReceiptPage')),
  'purchase-management': lazy(() => import('./purchases/PurchaseManagementPage')),
  'voucher-management': lazy(() => import('./vouchers/VoucherManagementPage')),
  'sales-management': lazy(() => import('./invoices/SalesManagementPage')),
  'receipts-management': lazy(() => import('./receipts/ReceiptsManagementPage')),
  'agent-database': lazy(() => import('./agents/AgentDatabasePage')),
  reports: lazy(() => import('./reports/ReportsPage')),
  'business-analytics': lazy(() => import('./analytics/BusinessAnalyticsPage')),
  backup: lazy(() => import('./backup/BackupPage')),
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
  // keyed, so one screen shared by several modules starts afresh for each
  return Screen ? <Screen key={slug} mod={mod} /> : <ComingSoonPage mod={mod} />;
}
