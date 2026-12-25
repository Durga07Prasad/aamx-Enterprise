# AamX Enterprises — business workspace

The private workspace for AamX Enterprises: purchases, vouchers, customers,
agents and ledgers, behind a time-of-day mango orchard sign-in.

React 19 · Vite 7 · TypeScript · Tailwind CSS 4 · Motion (Framer Motion) · GSAP (lazy) · three.js (lazy) · React Router 7

The look, motion and performance rules live in [`docs/MASTER_PROMPT.md`](docs/MASTER_PROMPT.md) —
read it (or paste it into an AI session) before changing the design.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build
```

## Demo sign-in (development only)

The app has no backend yet. A mock auth service accepts these accounts.
**Remove them before going live** (`src/auth/mockAccounts.ts`).

| Role        | Email                | Password       | Lands on       |
| ----------- | -------------------- | -------------- | -------------- |
| Super Admin | superadmin@aamx.in   | Mango@Super1   | `/super-admin` |
| Admin       | admin@aamx.in        | Mango@Admin1   | `/admin`       |
| User (team) | staff@aamx.in        | Mango@Staff1   | `/dashboard`   |

Pick the matching role on the sign-in card. A correct email and password with
the wrong role is rejected, with the same message as any other failed sign-in.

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

> Until a backend exists, accounts live in the browser's `localStorage`, so a
> request is only visible to a Super Admin using the **same browser**. Connect
> the API (below) before relying on this across devices.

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

> **Security:** every check in this app runs in the browser and only decides
> what the UI shows. The server must verify the session and the user's role on
> every request.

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

New Products is still pending, so the purchase product list is seeded with a
few products (`src/data/repos.ts`).

## Project layout

```
src/
  auth/        roles, mock auth service (swap for your API), context, route guards
  components/
    brand/     AamX Enterprises wordmark, mango mark, role icons (all hand-drawn SVG)
    motion/    Magnetic, TiltCard, SplitReveal (GSAP), ScrollProgress, MaskReveal, GoldWave
    three/     lazy-loaded 3D mango for the dashboard hero, with its device gate
    scene/     orchard: sky, trees, swinging mangoes, drifting leaves, fireflies
    effects/   mango-split + juice-wipe transition after sign-in
    layout/    app shell: sidebar, top bar, ⌘K command palette, ambient backdrop, page transitions
    dashboard/ stat cards, module grid, greeting banner
    ui/        AamwalaButton, form fields, sheet, dialogs, toasts, print
  data/        record types + local repositories (swap for API calls)
  lib/         motion.ts (tokens), gsap.ts (lazy loader), scenes.ts, modules.ts, formatting, validation
docs/          MASTER_PROMPT.md — design, motion and performance spec
  pages/       login, dashboards, profile, modules/*
```

## Connecting a real backend

- **Auth:** implement the `AuthService` interface in `src/auth/authService.ts`
  with HTTP calls and export it as `authService`. The server must own the
  account table and enforce, on every request:
  - `POST /auth/register` creates a `pending` account (roles `admin` / `user`
    only; email unique; hash passwords with Argon2id or bcrypt).
  - `POST /auth/login` refuses anything but `approved` accounts.
  - `GET /accounts`, `POST /accounts/:id/approve|reject|disable|restore`,
    `DELETE /accounts/:id` are Super Admin only, and check the account's
    current status before changing it.
  - Disabling an account revokes its existing sessions.
  Then delete `src/auth/mockAccounts.ts`, `accountStore.ts` and
  `passwordHash.ts`.
- **Data:** `src/data/db.ts` stores records in the browser (`localStorage`).
  Replace `createCollection` with API calls; pages use `list / get / create /
  update / remove / peekNextId` only. Record IDs should be issued by the server.
- **Demo data:** seeded on first run. Clear it in the browser console with
  `localStorage.clear()`.

## Deploying

This is a single-page app: configure the host to serve `index.html` for every
path (e.g. Netlify `_redirects`: `/* /index.html 200`).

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
  `motion`) plus the app; every route and module screen is lazy-loaded.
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
