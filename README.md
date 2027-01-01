# AamX Enterprises — business workspace

The private workspace for AamX Enterprises: purchases, vouchers, customers,
agents and ledgers, behind a time-of-day mango orchard sign-in.

React 19 · Vite 7 · TypeScript · Tailwind CSS 4 · Motion (Framer Motion) · GSAP (lazy) · React Router 7 · Supabase (Postgres, Auth, Storage, Realtime)

The look, motion and performance rules live in [`docs/MASTER_PROMPT.md`](docs/MASTER_PROMPT.md) —
read it (or paste it into an AI session) before changing the design.

## Run it

```bash
npm install
cp .env.example .env.local   # then fill in the Supabase URL and publishable key
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build
```

## Sign-in

Accounts live in Supabase Auth; there are no built-in logins. Everyone,
the owner included, starts with **Request access** on the sign-in card. Sign-in
asks only for email and password; the account's role decides which page opens.

**The first Super Admin** (once per project):

1. On the sign-in card choose *Request access* and register with the owner's
   email and a strong password.
2. Promote that account, in the Supabase dashboard's SQL Editor or with the CLI:

   ```sql
   select private.promote_super_admin('owner@example.com');
   ```

   ```bash
   npx supabase db query --remote=<project-ref> --yes "select private.promote_super_admin('owner@example.com')"
   ```

3. Sign in. The account gets employee ID
   `Amx-E-001` and lands on `/super-admin`.

After that, Admins and Users use **Request access** and the Super Admin
approves them (see below). *Keep me signed in* keeps the session in this
browser; unticked, it ends when the tab closes.

## Account approval

New Admin and Team (User) accounts must be approved by the Super Admin before
they can sign in. Super Admin accounts can't be requested.

1. **Request** — on the sign-in card, *Request access*: name, work email,
   mobile and a password (8+ characters with an
   uppercase letter, a lowercase letter and a number). The account is saved as
   **pending**.
2. **Review** — the Super Admin sees a badge in the sidebar and on the
   dashboard tile, then opens **Accounts & Approvals** (`/modules/accounts`).
   Each request can be **approved** (the Super Admin picks Admin or User and
   an employee ID `Amx-E-00N` is issued) or **rejected** with an optional
   reason.
3. **Sign in** — only approved accounts can sign in. A correct password on a
   pending account says it is awaiting approval; a rejected one shows the
   reason; a disabled one says access was removed. A wrong password always gets
   the same generic message, so the status is never revealed to a stranger.

The Super Admin can later **disable** an account (the person is signed out at
once and drops out of staff lists; their records stay), **restore** it, or
delete a pending/rejected request. Every decision stores who made it and when.

```
register ─▶ pending ─┬─ approve ─▶ approved ◀─ restore ─┐
                     │                 └── disable ─▶ disabled
                     └─ reject ──▶ rejected ── approve ─▶ approved
```

Requests, approvals and status changes are stored in Supabase and appear
live on every device. A disabled person is signed out within a moment, and
from then on the database refuses all their requests.

## Preview the orchard scenes

The sign-in scene follows the visitor's local clock:

| Scene   | Time          |
| ------- | ------------- |
| Dawn    | 05:00 – 11:59 |
| Day     | 12:00 – 16:59 |
| Evening | 17:00 – 19:29 |
| Night   | 19:30 – 04:59 |

Force one with a query parameter: `/login?scene=dawn`, `day`, `evening`,
`night`, or `cycle` (steps through all four every 6 seconds so you can watch
the 2-second colour fade). All scene colours live in `src/lib/scenes.ts`.

## Roles and access

| Module group        | Super Admin | Admin | User |
| ------------------- | :---------: | :---: | :--: |
| New entries (7)     | ✓ | ✓ | ✓ |
| Management (4)      | ✓ | ✓ |   |
| Ledgers & records (5) | ✓ | ✓ |   |
| Reports | ✓ | ✓ |   |
| Business Analytics, Accounts & Approvals, Backup & Data, Settings | ✓ |   |   |
| Edit records | ✓ | ✓ |   |
| Delete records | ✓ |   |   |

Opening another role's dashboard redirects to your own; signed-out visitors go
to `/login`. Every dashboard starts with New entries.

> **Security:** the checks in the browser only decide what the UI shows. The
> rules that matter are enforced by the database (row level security, below):
> only approved accounts can read anything and add entries, Admins and the
> Super Admin can edit records, and only the Super Admin can delete them,
> approve credit sales and manage accounts.

## What is built

| Module | Status |
| ------ | ------ |
| New Customer (`Amx-C-001`…) | Built: credit limit, guarantor (company / staff / other customer), GST check |
| New Agent (`Amx-A-001`…) | Built: factory, GST; bank name, branch, account number and IFSC (`src/lib/agentBank.ts`) |
| New Purchase Entry | Built: numbered by financial year as the stock ID (`AMX/ST/001/26-27`), editable date, factory from agents, product sheet (batch code for each product, qty × rate + GST %), Paid / Partial / Credit with balance payable, bill photo upload |
| Estimate / Quotation (`AMX/QO/001/2026-27`) and Proforma Invoice (`AMX/PI/001/2026-27`) | Built: listed with who made them, open from the right, edited by Admins and the Super Admin, deleted by the Super Admin, printed on the same ruled sheet as sale invoices. ⋮ converts a quotation to a proforma (the quotation is removed), and a proforma to a sale invoice: paid (with its UTR number) or on credit (after the Super Admin approves). Converting asks for the invoice date, consignee, dispatch and delivery details |
| New Products | Built: item name, HSN, categories (search, add new, rename, tick boxes), product ID issued by the database (`AMX/ID/001`…) |
| New Sale Invoice (`AMX/001/26-27`…) | Built: active customer from the database, product sheet (qty × rate + GST % typed per line), GST worked out as CGST + SGST (same state, or no GSTIN) or IGST (other state), round-off to the rupee, credit-limit warning, print / save as PDF. Each invoice posts to the Customer Ledger as a debit. The form also takes the proforma invoice it refers to (which fills the customer and products and marks that proforma as invoiced), consignee (ship to), dispatch from, e-Way bill and the delivery details. A sale invoice prints as a tax invoice (`TaxInvoiceDocument.tsx`); quotations and proformas print on a ruled sheet (`SaleDocument.tsx`). The letterhead is `LETTERHEAD` in `src/lib/business.ts`; the bank account printed on tax invoices is entered on this page by the Super Admin and kept in the database, not in the code |
| New Receipt Entry | Built: entry form only. Receipt number typed by hand, transaction date, receipt type (Payment from bills, or Others and type it), "received from", Bank (reference number) / UPI (UTR number) / Cash (received by); a saved customer’s receipt is credited to their ledger |
| New Voucher Entry | Built: voucher number issued by the database (`V-001`…); "Paid to" changes with voucher type (factory list, purchase list, free text, particulars) |
| Purchase Management | Built: search by stock ID, factory or batch, view with bill photo; edit (Admin, Super Admin) and delete (Super Admin); the same stock view as Inventory Management |
| Sample Issue | Built: several products to one customer, each from a stock ID, with the member who issued them; can't sample more than a stock brought in; edit (Admin, Super Admin) and delete (Super Admin) |
| Inventory Management | Built: purchased, sold, samples and remaining, by product or by stock ID (`src/lib/stock.ts`); sales come out of the oldest stock first |
| Sales Management | Built: every sale invoice with search, view and print / save as PDF; edit (Admin, Super Admin) and delete (Super Admin), which the ledger and stock follow |
| Voucher Management | Built: money credited (receipts), debited (vouchers) and the balance; totals per type, search by number, view sheet, print / save as PDF; edit (Admin, Super Admin) and delete (Super Admin) |
| Receipts Management | Built: the same money bar; totals for bill payments and others, search, view sheet, print / save as PDF; edit (Admin, Super Admin) and delete (Super Admin) |
| Customer Database | Built: active first then inactive, view; edit incl. status (Admin, Super Admin) and delete (Super Admin); export to Excel (.xlsx) |
| Agent Database | Built: every agent from New Agent with search and view; edit (Admin, Super Admin) and delete (Super Admin); export to Excel (.xlsx) |
| Reports | Built: ten sections — Sales, Purchases, Expenses, Payments, Customer Outstanding, Supplier Outstanding, Stock, Profit & Loss, GST, Cash & Bank — each with its own views (`src/lib/reportSections.ts`). Period views ask for the financial year and from/to dates, then Generate. Purchase reports total the amount, amount paid and balance. Each prints on the letterhead (A4 landscape) and exports to Excel (`src/lib/reports.ts`, `src/lib/excel.ts`). The Daily closing balance takes an opening balance you type; it is not saved |
| Business Analytics | Built (Super Admin, also at `/analytics`): Overview, Sales, Customers, Suppliers, Stock and Finance, worked out live from the records, with period / product / customer / state filters, compare, drill-down, light and dark, CSV and PDF. Each formula is in `src/lib/analytics/metrics.ts`; the data comes in through `src/data/analytics.ts`. No sample data. Not recorded on the site, so not shown: marketing, acquisition cost, targets, fulfilment time, returns, wastage, bank balance |
| Backup & Data | Built (Super Admin, also at `/data`): a count and last change for every kind of record, and a JSON download of everything (bill photos included) or of one kind (`src/data/backup.ts`). The file carries a SHA-256 of its data. No schedule, restore or import yet; the file is not encrypted, and passwords are never in it. **Clear all data from website** deletes every business record and restarts the numbering (accounts and settings stay): it asks for `DELETE ALL DATA` and the password, and downloads a full backup first |
| Customer Ledger | Built: every customer with credit limit, outstanding and available credit. Open splits the page: details on the small side; Print ledger and the statement on the big side: date, description, and Total balance over Debit and Credit, with the gross totals at the foot. The statement lists sale invoices only, as credit to the company; outstanding in the list still counts receipts (`src/lib/ledger.ts`) |
| Agent Ledger | Built: the same for factories. The statement lists purchases only, as debit from the company |
| Accounts & Approvals | Built: approve / reject access requests, choose the role and switch it later, Active (signed in now) / Inactive (logged out), disable / restore accounts, audit of who decided |
| All other modules | "Coming soon" page |

## Project layout

```
src/
  auth/        roles, Supabase auth service (sign-in, requests, approvals), context, route guards
  components/
    brand/     AamX Enterprises wordmark, mango mark, role icons (all hand-drawn SVG)
    motion/    Magnetic, TiltCard, SplitReveal (GSAP), ScrollProgress, MaskReveal
    scene/     orchard: sky, trees, swinging mangoes, drifting leaves, fireflies
    effects/   mango-split + juice-wipe transition after sign-in
    layout/    app shell: sidebar, top bar, back button, ambient backdrop, page transitions
    dashboard/ module grid
    ui/        AamwalaButton, form fields, sheet, dialogs, toasts, print
  data/        record types, repositories (one Supabase table each), workspace loader + live sync, bill photos
  lib/         supabase.ts (client), motion.ts (tokens), gsap.ts (lazy loader), scenes.ts, modules.ts, formatting, validation
  pages/       login, dashboards, profile, modules/*
supabase/
  config.jsonc auth settings pushed to the project (password rules, no confirmation email, site URL)
  migrations/  the database: tables, row level security, numbering, account functions, storage, realtime
docs/          MASTER_PROMPT.md — design, motion and performance spec
```

## Backend (Supabase)

The data lives in the Supabase project **aamx-enterprise** (region Mumbai,
`ap-south-1`).

- **Settings:** `.env.local` (never committed) holds `VITE_SUPABASE_URL` and
  `VITE_SUPABASE_PUBLISHABLE_KEY`, from the dashboard's *Project Settings → API
  Keys*. The publishable key is meant for browsers; the data is protected by
  row level security, not by hiding the key. Never put a `sb_secret_…` or
  `service_role` key in this app.
- **Auth:** email and password (8+ characters with upper and lower case and a
  number). There is no confirmation email: an account can't do anything until
  the Super Admin approves it. Sign-up creates a `profiles` row with status
  `pending`; approving, rejecting, disabling, restoring and deleting requests
  run as database functions that check the caller is the Super Admin and that
  the account is still in the expected state.
- **Records:** one table per record type (`customers`, `agents`, `products`,
  `purchases`, `vouchers`, `invoices`). The database issues
  customer, agent, product, voucher, invoice and employee numbers (`Amx-C-001`, `AMX/ID/001`, `V-001`, `AMX/001/26-27`, `Amx-E-001`…) inside the save, so
  numbers never repeat and invoices have no gaps. It also sets `createdAt` and
  `createdBy` from the signed-in account; the browser can't forge them.
  Receipt numbers are typed by hand and unique regardless of case. A customer
  with invoices, or an agent with purchases, can't be deleted.
- **Bill photos** go to the private `bills` Storage bucket (signed-in staff
  only); a purchase keeps the photo's path.
- **Live updates:** after sign-in the app reads every table once
  (`src/data/workspace.ts`) and keeps it current over Realtime, so a record saved
  on one device appears on the others without a reload.
- **Changing the schema:** add a migration with `npx supabase migration new <name>`,
  write the SQL, then `npx supabase db push --remote=<project-ref> --dry-run` and,
  once it looks right, the same without `--dry-run`. Never edit a migration that
  has already been pushed.

## Deploying

This is a single-page app: configure the host to serve `index.html` for every
path (e.g. Netlify `_redirects`: `/* /index.html 200`).

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` as build-time
environment variables on the host. Then add the live address to
`site_url` / `additional_redirect_urls` in `supabase/config.jsonc` and run
`npx supabase config push --remote=<project-ref>`.

## Inside the workspace

- The top bar shows the date; every page except the dashboard has a **Back**
  button.
- Page headings rise line by line (GSAP SplitText, lazy-loaded).
- Module tiles tilt towards the mouse with a soft glare; main
  buttons are magnetic; the sidebar's hover and active pills glide between items.
- A gold hairline at the top tracks scroll; the top bar lifts once you scroll.

## Performance

- Entry JavaScript is split into long-cached vendor chunks (`react`, `router`,
  `motion`, `supabase` ~60 kB gzip) plus the app; every route and module
  screen is lazy-loaded.
- Records are read once after sign-in and then kept current over Realtime, so
  moving between pages makes no further requests.
- GSAP is never in the first load.
- Fonts (Fraunces + Inter, variable) are self-hosted and preloaded — no
  third-party font requests — with a metric-matched fallback so text doesn't
  jump when they arrive.
- Animations change only `transform` and `opacity`. Ambient loops are CSS
  keyframes on a fixed layer, so scrolling never repaints the background.

## Accessibility & motion

- Keyboard: arrow keys move through the role selector; every control has a
  visible gold focus ring; sheets trap focus and close on Esc.
- `prefers-reduced-motion`: no swinging, drifting, parallax, tilt, magnetism,
  juice wipe; headlines appear without the line reveal. Fireflies stay
  still and glow softly; transitions become simple fades.
- Background animation pauses while the tab is hidden.
