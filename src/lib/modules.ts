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
  FileCheck,
  FileText,
  HandCoins,
  NotebookPen,
  PackageOpen,
  PackagePlus,
  Receipt,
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
}

export interface ModuleDef {
  slug: string;
  label: string;
  group: ModuleGroupId;
  icon: LucideIcon;
  /** Roles that may open the module (UI only — enforce on the server too). */
  roles: Role[];
  status: 'ready' | 'soon';
}

export const MODULE_GROUPS: ModuleGroup[] = [
  { id: 'entries', title: 'New entries' },
  { id: 'management', title: 'Management' },
  { id: 'records', title: 'Ledgers & records' },
  { id: 'control', title: 'Insights & control' },
];

const EVERYONE: Role[] = ['super_admin', 'admin', 'user'];
const MANAGERS: Role[] = ['super_admin', 'admin'];
const OWNER: Role[] = ['super_admin'];

export const MODULES: ModuleDef[] = [
  // ── New entries ─────────────────────────────────────────────
  {
    slug: 'new-customer',
    label: 'New Customer',
    group: 'entries',
    icon: UserPlus,
    roles: EVERYONE,
    status: 'ready',
  },
  {
    slug: 'new-agent',
    label: 'New Agent',
    group: 'entries',
    icon: Factory,
    roles: EVERYONE,
    status: 'ready',
  },
  {
    slug: 'new-products',
    label: 'New Products',
    group: 'entries',
    icon: PackagePlus,
    roles: EVERYONE,
    status: 'ready',
  },
  {
    slug: 'new-purchase',
    label: 'New Purchase Entry',
    group: 'entries',
    icon: ShoppingCart,
    roles: EVERYONE,
    status: 'ready',
  },
  {
    slug: 'sample-issue',
    label: 'Sample Issue',
    group: 'entries',
    icon: PackageOpen,
    roles: EVERYONE,
    status: 'ready',
  },
  {
    slug: 'new-voucher',
    label: 'New Voucher Entry',
    group: 'entries',
    icon: HandCoins,
    roles: EVERYONE,
    status: 'ready',
  },
  {
    slug: 'new-receipt',
    label: 'New Receipt Entry',
    group: 'entries',
    icon: Wallet,
    roles: EVERYONE,
    status: 'ready',
  },
  {
    slug: 'new-estimate',
    label: 'Estimate / Quotation',
    group: 'entries',
    icon: NotebookPen,
    roles: EVERYONE,
    status: 'ready',
  },
  {
    slug: 'new-proforma',
    label: 'Proforma Invoice',
    group: 'entries',
    icon: FileCheck,
    roles: EVERYONE,
    status: 'ready',
  },
  {
    slug: 'new-invoice',
    label: 'New Sale Invoice',
    group: 'entries',
    icon: FileText,
    roles: EVERYONE,
    status: 'ready',
  },

  // ── Management ──────────────────────────────────────────────
  {
    slug: 'purchase-management',
    label: 'Purchase Management',
    group: 'management',
    icon: ClipboardList,
    roles: MANAGERS,
    status: 'ready',
  },
  {
    slug: 'voucher-management',
    label: 'Voucher Management',
    group: 'management',
    icon: Banknote,
    roles: MANAGERS,
    status: 'ready',
  },
  {
    slug: 'sales-management',
    label: 'Sales Management',
    group: 'management',
    icon: ScrollText,
    roles: MANAGERS,
    status: 'ready',
  },
  {
    slug: 'receipts-management',
    label: 'Receipts Management',
    group: 'management',
    icon: Receipt,
    roles: MANAGERS,
    status: 'ready',
  },

  // ── Ledgers & records ───────────────────────────────────────
  {
    slug: 'customer-ledger',
    label: 'Customer Ledger',
    group: 'records',
    icon: BookUser,
    roles: MANAGERS,
    status: 'ready',
  },
  {
    slug: 'agent-ledger',
    label: 'Agent Ledger',
    group: 'records',
    icon: BookOpen,
    roles: MANAGERS,
    status: 'ready',
  },
  {
    slug: 'inventory',
    label: 'Inventory Management',
    group: 'records',
    icon: Boxes,
    roles: MANAGERS,
    status: 'ready',
  },
  {
    slug: 'customer-database',
    label: 'Customer Database',
    group: 'records',
    icon: Users,
    roles: MANAGERS,
    status: 'ready',
  },
  {
    slug: 'agent-database',
    label: 'Agent Database',
    group: 'records',
    icon: Building,
    roles: MANAGERS,
    status: 'ready',
  },

  // ── Insights & control ──────────────────────────────────────
  {
    slug: 'reports',
    label: 'Reports',
    group: 'control',
    icon: ChartColumn,
    roles: MANAGERS,
    status: 'ready',
  },
  {
    slug: 'business-analytics',
    label: 'Business Analytics',
    group: 'control',
    icon: ChartLine,
    roles: OWNER,
    status: 'ready',
  },
  {
    slug: 'accounts',
    label: 'Accounts & Approvals',
    group: 'control',
    icon: UserCheck,
    roles: OWNER,
    status: 'ready',
  },
  {
    slug: 'backup',
    label: 'Backup & Data',
    group: 'control',
    icon: DatabaseBackup,
    roles: OWNER,
    status: 'ready',
  },
  {
    slug: 'settings',
    label: 'Settings',
    group: 'control',
    icon: Settings,
    roles: OWNER,
    status: 'soon',
  },
];

export const MODULES_BY_SLUG: Record<string, ModuleDef> = Object.fromEntries(MODULES.map((m) => [m.slug, m]));

export const canOpenModule = (role: Role, mod: ModuleDef) => mod.roles.includes(role);

export const modulesFor = (role: Role) => MODULES.filter((m) => canOpenModule(role, m));

export const modulePath = (slug: string) => `/modules/${slug}`;
