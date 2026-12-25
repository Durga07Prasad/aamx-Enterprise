# AamX Enterprises — business workspace

The private workspace for AamX Enterprises: purchases, vouchers, customers,
agents and ledgers, behind a time-of-day mango orchard sign-in.

React 19 · Vite 7 · TypeScript · Tailwind CSS 4 · Motion (Framer Motion) · GSAP (lazy) · three.js (lazy) · React Router 7 · Supabase (Postgres, Auth, Storage, Realtime)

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
the owner included, starts with **Request access** on the sign-in card.

**The first Super Admin** (once per project):

1. On the sign-in card choose *Request access* and register with the owner's
   email and a strong password (any account type).
2. Promote that account, in the Supabase dashboard's SQL Editor or with the CLI:

   ```sql
   select private.promote_super_admin('owner@example.com');
   ```

   ```bash
   npx supabase db query --remote=<project-ref> --yes "select private.promote_super_admin('owner@example.com')"
   ```

3. Sign in with **Super Admin** selected. The account gets employee ID
   `Amx-E-001` and lands on `/super-admin`.

After that, Admins and Team members use **Request access** and the Super Admin
approves them (see below). Pick the matching role on the sign-in card: a
correct email and password with the wrong role is rejected, with the same
message as any other failed sign-in. *Keep me signed in* keeps the session in
this browser; unticked, it ends when the tab closes.

## Account approval

New Admin and Team (User) accounts must be approved by the Super Admin before
they can sign in. Super Admin accounts can't be requested.

1. **Request** — on the sign-in card, *Request access*: name, work email,
   mobile, account type (Admin / User) and a password (8+ characters with an
   uppercase letter, a lowercase letter and a number). The account is saved as
   **pending**.
2. **Review** — the Super Admin sees a badge in the sidebar and an alert on
   the dashboard, then opens **Accounts & Approvals** (`/modules/accounts`).
   Each request can be **approved** (the Super Admin picks the final role and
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
| Reports, Business Analytics | ✓ | ✓ |   |
| Accounts & Approvals, Backup & Data, Settings | ✓ |   |   |

Opening another role's dashboard redirects to your own; signed-out visitors go
to `/login`. Voucher **edit** and **delete** rights for non-owners are set by
the Super Admin in *Voucher Management → Voucher settings*.

> **Security:** the checks in the browser only decide what the UI shows. The
> rules that matter are enforced by the database (row level security, below):
> only approved accounts can read anything, Team members can add entries but
> not edit or delete them, only Admins and the Super Admin can edit or delete
> customers, only the Super Admin can approve accounts or change voucher
> access, and invoices can't be edited or deleted by anyone.

## What is built

| Module | Status |
| ------ | ------ |
| New Customer (`Amx-C-001`…) | Built: credit limit, guarantor (company / staff / other customer), GST check |
| New Agent (`Amx-A-001`…) | Built: factory, GST, bank details |
| New Purchase Entry (`Amx-P-001`…) | Built: factory from agents, batch code, product sheet (qty × rate), Paid / Partial / Credit with balance payable, bill photo upload |
| New Invoice (`Amx-INV-001`…) | Built: active customer from the database, product sheet (qty × rate), GST 0/5/12/18/28 % as CGST + SGST (same state, or no GSTIN) or IGST (other state), round-off to the rupee, credit-limit warning, print / save as PDF. Each invoice posts to the Customer Ledger as a debit. Seller GSTIN and state are in `src/lib/business.ts` |
| New Voucher Entry | Built: voucher number typed by hand (unique, case-insensitive); "Paid to" changes with voucher type (factory list, purchase list, free text, particulars) |
| Voucher Management | Built: totals per type, search by number, view sheet, print / save as PDF, edit, delete, access settings |
| Customer Database | Built: active first then inactive, view, edit (incl. status), delete |
| Customer Ledger | Built: every customer from the database with credit limit, outstanding, available credit and a statement. Invoices post into it as debits; receipts will post as credits once that module exists (`src/lib/ledger.ts`) |
| Accounts & Approvals | Built: approve / reject access requests, choose the role, disable / restore accounts, audit of who decided |
| All other modules | "Coming soon" page listing what each will do |

New Products is still pending, so the database starts with a few products
(`Amx-PR-001`…`007`, seeded by the migration).

## Project layout

```
src/
  auth/        roles, Supabase auth service (sign-in, requests, approvals), context, route guards
  components/
    brand/     AamX Enterprises wordmark, mango mark, role icons (all hand-drawn SVG)
    motion/    Magnetic, TiltCard, SplitReveal (GSAP), ScrollProgress, MaskReveal, GoldWave
    three/     lazy-loaded 3D mango for the dashboard hero, with its device gate
    scene/     orchard: sky, trees, swinging mangoes, drifting leaves, fireflies
    effects/   mango-split + juice-wipe transition after sign-in
    layout/    app shell: sidebar, top bar, ⌘K command palette, ambient backdrop, page transitions
    dashboard/ stat cards, module grid, greeting banner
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
  `purchases`, `vouchers`, `invoices`, plus `settings`). The database issues
  every number (`Amx-C-001`, `Amx-INV-001`, `Amx-E-001`…) inside the save, so
  numbers never repeat and invoices have no gaps. It also sets `createdAt` and
  `createdBy` from the signed-in account; the browser can't forge them.
  Voucher numbers are typed by hand and unique regardless of case. A customer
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

- **⌘K / Ctrl+K** opens the command palette on any signed-in page: type to
  filter modules, ↑ ↓ to move, Enter to open, Esc to close.
- Dashboard headlines rise line by line (GSAP SplitText, lazy-loaded); on
  desktops a 3D mango floats in the hero and follows the pointer (three.js,
  lazy-loaded, SVG mango everywhere else).
- Stat cards and module tiles tilt towards the mouse with a soft glare; main
  buttons are magnetic; the sidebar's hover and active pills glide between items.
- A gold hairline at the top tracks scroll; the top bar lifts once you scroll.

## Performance

- Entry JavaScript is split into long-cached vendor chunks (`react`, `router`,
  `motion`, `supabase` ~60 kB gzip) plus the app; every route and module
  screen is lazy-loaded.
- Records are read once after sign-in and then kept current over Realtime, so
  moving between pages makes no further requests.
- GSAP and three.js are never in the first load. three.js (~145 kB gzip) is
  only fetched on idle by desktops ≥ 1024px with > 4 CPU cores, WebGL 2 and no
  reduced-motion or data-saver preference; its render loop stops off-screen
  and in background tabs.
- Fonts (Fraunces + Inter, variable) are self-hosted and preloaded — no
  third-party font requests — with a metric-matched fallback so text doesn't
  jump when they arrive.
- Animations change only `transform` and `opacity`. Ambient loops are CSS
  keyframes on a fixed layer, so scrolling never repaints the background.

## Accessibility & motion

- Keyboard: arrow keys move through the role selector; every control has a
  visible gold focus ring; sheets and the command palette trap focus and close on Esc.
- `prefers-reduced-motion`: no swinging, drifting, parallax, tilt, magnetism,
  3D or juice wipe; headlines appear without the line reveal. Fireflies stay
  still and glow softly; transitions become simple fades.
- Background animation pauses while the tab is hidden.
