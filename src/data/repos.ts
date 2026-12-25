import { createCollection, createSetting } from './db';
import type { Agent, Customer, Invoice, Product, Purchase, PurchaseItem, Voucher, VoucherSettings } from './types';
import { todayISODate } from '../lib/format';

/*
 * Repositories for every record type. The first time the app runs in a
 * browser it is seeded with a little demo data so the dashboards aren't
 * empty. Clear it with:  localStorage.clear()  in the browser console.
 *
 * For real use, set VITE_DEMO_DATA=false (see .env.example): agents,
 * customers, purchases and vouchers then start empty. Products are always
 * seeded, because the New Products module is not built yet.
 */

const DEMO_DATA = import.meta.env.VITE_DEMO_DATA !== 'false';
/** Demo records only when demo data is on. */
const demo = <T,>(make: () => T[]) => (DEMO_DATA ? make : () => [] as T[]);

const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(10, 30, 0, 0);
  return d;
};
const iso = (n: number) => daysAgo(n).toISOString();
const isoDate = (n: number) => todayISODate(daysAgo(n));
const SYSTEM = 'Amx-E-001';

// ── Agents ────────────────────────────────────────────────────
export const agentsRepo = createCollection<Agent>({
  key: 'agents',
  prefix: 'Amx-A',
  seed: demo(() => [
    {
      id: 'Amx-A-001',
      factoryName: 'Sri Balaji Fruit Processors',
      name: 'Venkatesh R',
      mobile: '+91 98450 11201',
      email: 'accounts@sribalajifruits.in',
      factoryAddress: 'Plot 14, APIIC Industrial Area, Chittoor, Andhra Pradesh – 517001',
      gstNumber: '37AAKFS1234L1Z5',
      bankDetails: 'Canara Bank, Chittoor Main\nA/c 0412 2010 4455\nIFSC CNRB0000412',
      createdAt: iso(40),
      createdBy: SYSTEM,
    },
    {
      id: 'Amx-A-002',
      factoryName: 'Konkan Pulp Works',
      name: 'Sameer Desai',
      mobile: '+91 94220 56780',
      email: 'sameer@konkanpulp.com',
      factoryAddress: 'MIDC Zadgaon, Ratnagiri, Maharashtra – 415639',
      gstNumber: '27AAJFK5678M1Z2',
      bankDetails: 'Bank of Maharashtra, Ratnagiri\nA/c 6010 2233 1190\nIFSC MAHB0000120',
      createdAt: iso(32),
      createdBy: SYSTEM,
    },
    {
      id: 'Amx-A-003',
      factoryName: 'Krishnagiri Agro Foods',
      name: 'Murugan K',
      mobile: '+91 97890 44312',
      email: 'murugan@kgagro.in',
      factoryAddress: 'SIPCOT Phase II, Krishnagiri, Tamil Nadu – 635115',
      gstNumber: '33AACFK9012N1Z8',
      bankDetails: 'Indian Bank, Krishnagiri\nA/c 7781 0045 2290\nIFSC IDIB000K038',
      createdAt: iso(21),
      createdBy: SYSTEM,
    },
  ]),
});

// ── Products (seeded until the New Products module is built) ──
export const productsRepo = createCollection<Product>({
  key: 'products',
  prefix: 'Amx-PR',
  seed: () =>
    [
      'Alphonso Mango Pulp',
      'Totapuri Mango Pulp',
      'Kesar Mango Pulp',
      'Banganapalli Mango Pulp',
      'Mixed Fruit Concentrate',
      'Pineapple Crush',
      'Mango Juice 200 ml Tetra',
    ].map((name, i) => ({
      id: `Amx-PR-${String(i + 1).padStart(3, '0')}`,
      name,
      createdAt: iso(45),
      createdBy: SYSTEM,
    })),
});

// ── Customers ─────────────────────────────────────────────────
export const customersRepo = createCollection<Customer>({
  key: 'customers',
  prefix: 'Amx-C',
  seed: demo(() => [
    {
      id: 'Amx-C-001',
      companyName: 'Fresh Basket Retail',
      name: 'Nikhil Sharma',
      mobile: '+91 98860 23411',
      email: 'nikhil@freshbasket.in',
      billingAddress: '22, 80 Feet Road, Indiranagar, Bengaluru – 560038',
      gstNumber: '29AAFCF1122K1Z3',
      creditLimit: 150000,
      guarantorType: 'Company',
      guarantorRef: '',
      active: true,
      createdAt: iso(30),
      createdBy: SYSTEM,
    },
    {
      id: 'Amx-C-002',
      companyName: 'Juice Junction Café',
      name: 'Priya Menon',
      mobile: '+91 99001 77820',
      email: 'priya@juicejunction.in',
      billingAddress: '5th Block, Koramangala, Bengaluru – 560095',
      gstNumber: '',
      creditLimit: 75000,
      guarantorType: 'Company staff',
      guarantorRef: 'Ravi Kumar',
      active: true,
      createdAt: iso(24),
      createdBy: SYSTEM,
    },
    {
      id: 'Amx-C-003',
      companyName: 'Green Leaf Hotels',
      name: 'Arjun Reddy',
      mobile: '+91 90080 55432',
      email: 'purchase@greenleafhotels.com',
      billingAddress: 'ITPL Main Road, Whitefield, Bengaluru – 560066',
      gstNumber: '29AAGCG4455P1Z9',
      creditLimit: 200000,
      guarantorType: 'Other customer',
      guarantorRef: 'Amx-C-001',
      active: false,
      createdAt: iso(18),
      createdBy: SYSTEM,
    },
    {
      id: 'Amx-C-004',
      companyName: 'Sunrise Supermart',
      name: 'Fathima Begum',
      mobile: '+91 96200 31145',
      email: 'fathima@sunrisemart.in',
      billingAddress: 'Outer Ring Road, Bellandur, Bengaluru – 560103',
      gstNumber: '29AAKCS7788Q1Z1',
      creditLimit: 100000,
      guarantorType: 'Company',
      guarantorRef: '',
      active: true,
      createdAt: iso(9),
      createdBy: SYSTEM,
    },
  ]),
});

// ── Purchases ─────────────────────────────────────────────────
const line = (key: string, productId: string, productName: string, qty: number, unit: PurchaseItem['unit'], rate: number): PurchaseItem => ({
  key,
  productId,
  productName,
  qty,
  unit,
  rate,
  total: qty * rate,
});

export const purchasesRepo = createCollection<Purchase>({
  key: 'purchases',
  prefix: 'Amx-P',
  seed: demo(() => {
    const p1 = [line('a', 'Amx-PR-001', 'Alphonso Mango Pulp', 40, 'tin', 1450), line('b', 'Amx-PR-005', 'Mixed Fruit Concentrate', 12, 'drum', 6200)];
    const p2 = [line('a', 'Amx-PR-002', 'Totapuri Mango Pulp', 60, 'tin', 980)];
    const p3 = [line('a', 'Amx-PR-003', 'Kesar Mango Pulp', 300, 'kg', 210), line('b', 'Amx-PR-007', 'Mango Juice 200 ml Tetra', 80, 'box', 540)];
    const sum = (items: PurchaseItem[]) => items.reduce((s, i) => s + i.total, 0);
    return [
      {
        id: 'Amx-P-001',
        date: iso(14),
        agentId: 'Amx-A-002',
        factoryName: 'Konkan Pulp Works',
        batchCode: '24071',
        gst: 'GST 12% included',
        items: p1,
        totalAmount: sum(p1),
        amountPaid: sum(p1),
        paymentStatus: 'Paid',
        balancePayable: 0,
        createdAt: iso(14),
        createdBy: SYSTEM,
      },
      {
        id: 'Amx-P-002',
        date: iso(6),
        agentId: 'Amx-A-001',
        factoryName: 'Sri Balaji Fruit Processors',
        batchCode: '24112',
        gst: 'GST 12% extra',
        items: p2,
        totalAmount: sum(p2),
        amountPaid: 30000,
        paymentStatus: 'Partial',
        balancePayable: sum(p2) - 30000,
        createdAt: iso(6),
        createdBy: 'Amx-E-002',
      },
      {
        id: 'Amx-P-003',
        date: iso(2),
        agentId: 'Amx-A-003',
        factoryName: 'Krishnagiri Agro Foods',
        batchCode: '24130',
        gst: 'GST 5%',
        items: p3,
        totalAmount: sum(p3),
        amountPaid: 0,
        paymentStatus: 'Credit',
        balancePayable: sum(p3),
        createdAt: iso(2),
        createdBy: 'Amx-E-003',
      },
    ];
  }),
});

// ── Vouchers ──────────────────────────────────────────────────
export const vouchersRepo = createCollection<Voucher>({
  key: 'vouchers',
  prefix: 'Amx-V',
  seed: demo(() => [
    { id: 'Amx-V-001', date: isoDate(13), type: 'Payment to factories', paidTo: 'Konkan Pulp Works', refId: 'Amx-A-002', amount: 132400, mode: 'Bank', createdAt: iso(13), createdBy: SYSTEM },
    { id: 'Amx-V-002', date: isoDate(13), type: 'Transportation charges', paidTo: 'Amx-P-001', refId: 'Amx-P-001', amount: 8500, mode: 'UPI', createdAt: iso(13), createdBy: 'Amx-E-002' },
    { id: 'Amx-V-003', date: isoDate(10), type: 'Rent', paidTo: 'SLV Complex — December shop rent', amount: 28000, mode: 'Bank', createdAt: iso(10), createdBy: SYSTEM },
    { id: 'Amx-V-004', date: isoDate(8), type: 'Electricity', paidTo: 'BESCOM — cold room meter', amount: 6240, mode: 'UPI', createdAt: iso(8), createdBy: 'Amx-E-002' },
    { id: 'Amx-V-005', date: isoDate(5), type: 'Salary', paidTo: 'Warehouse staff — November', amount: 54000, mode: 'Bank', createdAt: iso(5), createdBy: SYSTEM },
    { id: 'Amx-V-006', date: isoDate(4), type: 'Payment to factories', paidTo: 'Sri Balaji Fruit Processors', refId: 'Amx-A-001', amount: 30000, mode: 'Bank', createdAt: iso(4), createdBy: 'Amx-E-002' },
    { id: 'Amx-V-007', date: isoDate(3), type: 'Staff internal expenses', paidTo: 'Ayesha Khan', particulars: 'Tea and snacks for stock count', amount: 640, mode: 'Cash', createdAt: iso(3), createdBy: 'Amx-E-003' },
    { id: 'Amx-V-008', date: isoDate(1), type: 'Other business expenses', paidTo: 'Print Hub', particulars: 'Gift-box labels, 2,000 pcs', amount: 4800, mode: 'UPI', createdAt: iso(1), createdBy: SYSTEM },
  ]),
});

// ── Invoices ──────────────────────────────────────────────────
// Numbered automatically (Amx-INV-001, 002, …): GST invoices need an
// unbroken serial. Start empty; each one is posted to the customer ledger.
export const invoicesRepo = createCollection<Invoice>({
  key: 'invoices',
  prefix: 'Amx-INV',
});

// ── Voucher access settings ──────────────────────────────────
export const voucherSettings = createSetting<VoucherSettings>('voucher-settings', {
  editAccess: ['Amx-E-002'],
  deleteAccess: [],
});
