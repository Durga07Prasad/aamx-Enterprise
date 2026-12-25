import { Briefcase, Coffee, Factory, House, Truck, Users, Zap, type LucideIcon } from 'lucide-react';
import type { Voucher, VoucherType } from '../../../data/types';

export const VOUCHER_ICON: Record<VoucherType, LucideIcon> = {
  'Payment to factories': Factory,
  'Transportation charges': Truck,
  Rent: House,
  Electricity: Zap,
  Salary: Users,
  'Staff internal expenses': Coffee,
  'Other business expenses': Briefcase,
};

export const VOUCHER_ACCENT: Record<VoucherType, string> = {
  'Payment to factories': '#1F4D2B',
  'Transportation charges': '#C9A24B',
  Rent: '#FF8C1A',
  Electricity: '#F4A300',
  Salary: '#2F6B3A',
  'Staff internal expenses': '#B7791F',
  'Other business expenses': '#8A6A1F',
};

/** One-line description for lists. */
export const describeVoucher = (v: Voucher) =>
  [v.type, v.paidTo, v.particulars].filter(Boolean).join(' · ');
