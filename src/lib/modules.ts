import {
  Banknote,
  BookOpen,
  BookUser,
  Boxes,
  Building,
  ChartColumn,
  ChartLine,
  ClipboardList,
  DatabaseBackup,
  Factory,
  FileText,
  HandCoins,
  PackagePlus,
  Receipt,
  ReceiptText,
  ScrollText,
  Settings,
  ShoppingCart,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '../auth/roles';

export type ModuleGroupId = 'entries' | 'management' | 'records' | 'control';

export interface ModuleGroup {
  id: ModuleGroupId;
  title: string;
  caption: string;
}

export interface ModuleDef {
  slug: string;
  label: string;
  description: string;
  group: ModuleGroupId;
  icon: LucideIcon;
  /** Roles that may open the module (UI only — enforce on the server too). */
  roles: Role[];
  status: 'ready' | 'soon';
  /** What a "soon" module will do — shown on its preview page. */
  plan?: string[];
}

export const MODULE_GROUPS: ModuleGroup[] = [
  { id: 'entries', title: 'New entries', caption: 'Add customers, agents, purchases, invoices and vouchers' },
  { id: 'management', title: 'Management', caption: 'Review, edit and print every record' },
  { id: 'records', title: 'Ledgers & records', caption: 'Every customer, agent and crate in one place' },
  { id: 'control', title: 'Insights & control', caption: 'Reports, backups and the master settings' },
];

const EVERYONE: Role[] = ['super_admin', 'admin', 'user'];
const MANAGERS: Role[] = ['super_admin', 'admin'];
const OWNER: Role[] = ['super_admin'];

export const MODULES: ModuleDef[] = [
  // ── New entries ─────────────────────────────────────────────
  {
    slug: 'new-customer',
    label: 'New Customer',
    description: 'Add a buyer with credit limit and guarantor',
    group: 'entries',
    icon: UserPlus,
    roles: EVERYONE,
    status: 'ready',
  },
  {
    slug: 'new-agent',
    label: 'New Agent',
    description: 'Register a factory, GST and bank details',
    group: 'entries',
    icon: Factory,
    roles: EVERYONE,
    status: 'ready',
  },
  {
    slug: 'new-products',
    label: 'New Products',
    description: 'Add products to the catalogue',
    group: 'entries',
    icon: PackagePlus,
    roles: EVERYONE,
    status: 'soon',
    plan: ['Product name, unit and category', 'Feeds the product list in purchase and sales entries'],
  },
  {
    slug: 'new-purchase',
    label: 'New Purchase Entry',
    description: 'Log factory purchases, batches and bills',
    group: 'entries',
    icon: ShoppingCart,
    roles: EVERYONE,
    status: 'ready',
  },
  {
    slug: 'new-voucher',
    label: 'New Voucher Entry',
    description: 'Record a payment voucher',
    group: 'entries',
    icon: HandCoins,
    roles: EVERYONE,
    status: 'ready',
  },
  {
    slug: 'new-invoice',
    label: 'New Invoice',
    description: 'Generate a GST invoice for a customer',
    group: 'entries',
    icon: FileText,
    roles: EVERYONE,
    status: 'ready',
  },
  {
    slug: 'new-sales',
    label: 'New Sales Entry',
    description: 'Bill a customer for a sale',
    group: 'entries',
    icon: ReceiptText,
    roles: EVERYONE,
    status: 'soon',
    plan: ['Pick a customer from the customer database', 'Products, quantity and rate per line', 'Posts to the customer ledger and stock'],
  },
  {
    slug: 'new-receipt',
    label: 'New Receipt Entry',
    description: 'Record a payment received from a customer',
    group: 'entries',
    icon: Wallet,
    roles: EVERYONE,
    status: 'soon',
    plan: ['Payments received from customers', 'Cash, UPI or bank', 'Reduces the customer’s outstanding balance'],
  },

  // ── Management ──────────────────────────────────────────────
  {
    slug: 'purchase-management',
    label: 'Purchase Management',
    description: 'Every purchase, batch and bill',
    group: 'management',
    icon: ClipboardList,
    roles: MANAGERS,
    status: 'soon',
    plan: ['All purchases with batch codes and bills', 'Filter by factory, payment status and date', 'Settle partial and credit purchases'],
  },
  {
    slug: 'voucher-management',
    label: 'Voucher Management',
    description: 'Every voucher, by category',
    group: 'management',
    icon: Banknote,
    roles: MANAGERS,
    status: 'ready',
  },
  {
    slug: 'sales-management',
    label: 'Sales Management',
    description: 'Every sale and invoice',
    group: 'management',
    icon: ScrollText,
    roles: MANAGERS,
    status: 'soon',
    plan: ['All sales with totals per customer', 'View, edit, print and delete', 'Filter by customer and date'],
  },
  {
    slug: 'receipts-management',
    label: 'Receipts Management',
    description: 'Every receipt, by customer',
    group: 'management',
    icon: Receipt,
    roles: MANAGERS,
    status: 'soon',
    plan: ['Totals by payment mode', 'Search by receipt number', 'View, print, edit and delete'],
  },

  // ── Ledgers & records ───────────────────────────────────────
  {
    slug: 'customer-ledger',
    label: 'Customer Ledger',
    description: 'Running balance per customer',
    group: 'records',
    icon: BookUser,
    roles: MANAGERS,
    status: 'ready',
  },
  {
    slug: 'agent-ledger',
    label: 'Agent Ledger',
    description: 'Running balance per factory',
    group: 'records',
    icon: BookOpen,
    roles: MANAGERS,
    status: 'soon',
    plan: ['Purchases against payment vouchers for each factory', 'Outstanding balance payable'],
  },
  {
    slug: 'inventory',
    label: 'Inventory Management',
    description: 'Stock in, stock out, stock on hand',
    group: 'records',
    icon: Boxes,
    roles: MANAGERS,
    status: 'soon',
    plan: ['Stock in from purchases, stock out from sales', 'Low-stock alerts per product and unit'],
  },
  {
    slug: 'customer-database',
    label: 'Customer Database',
    description: 'Every customer, active first',
    group: 'records',
    icon: Users,
    roles: MANAGERS,
    status: 'ready',
  },
  {
    slug: 'agent-database',
    label: 'Agent Database',
    description: 'Every factory and its details',
    group: 'records',
    icon: Building,
    roles: MANAGERS,
    status: 'soon',
    plan: ['Every factory with status, GST and bank details', 'View, edit, activate or deactivate'],
  },

  // ── Insights & control ──────────────────────────────────────
  {
    slug: 'reports',
    label: 'Reports',
    description: 'Day book, purchases and expenses',
    group: 'control',
    icon: ChartColumn,
    roles: MANAGERS,
    status: 'soon',
    plan: ['Day book, purchase and expense reports', 'Export any report to PDF'],
  },
  {
    slug: 'business-analytics',
    label: 'Business Analytics',
    description: 'Trends, margins and top sellers',
    group: 'control',
    icon: ChartLine,
    roles: MANAGERS,
    status: 'soon',
    plan: ['Sales and purchase trends', 'Top customers, products and factories'],
  },
  {
    slug: 'accounts',
    label: 'Accounts & Approvals',
    description: 'Approve sign-ups, manage admins and staff',
    group: 'control',
    icon: UserCheck,
    roles: OWNER,
    status: 'ready',
  },
  {
    slug: 'backup',
    label: 'Backup & Data',
    description: 'Download and restore your data',
    group: 'control',
    icon: DatabaseBackup,
    roles: OWNER,
    status: 'soon',
    plan: ['Download a full backup file', 'Restore from a backup'],
  },
  {
    slug: 'settings',
    label: 'Settings',
    description: 'Business details and numbering',
    group: 'control',
    icon: Settings,
    roles: OWNER,
    status: 'soon',
    plan: ['Business name, GST and address on documents', 'ID prefixes and numbering'],
  },
];

export const MODULES_BY_SLUG: Record<string, ModuleDef> = Object.fromEntries(MODULES.map((m) => [m.slug, m]));

export const canOpenModule = (role: Role, mod: ModuleDef) => mod.roles.includes(role);

export const modulesFor = (role: Role) => MODULES.filter((m) => canOpenModule(role, m));

export const modulePath = (slug: string) => `/modules/${slug}`;
