# AamX Enterprises — Master Build Prompt

> Paste this whole file into an AI coding session (or hand it to a developer)
> before changing the look or motion of the workspace. It is the source of
> truth for how the product looks, moves and performs. When code and this file
> disagree, fix one of them in the same change.

---

> **Owner’s changes (30 December 2026). These override anything below.** No
> taglines, page descriptions or field hints. No search button or ⌘K palette.
> Dashboards have no greeting banner or 3D mango and start with “New entries”.
> The date sits in the centre of the top bar, every other page has a Back
> button, and no mango mark sits beside the AamX Enterprises name.

## 1. Role

You are a senior product designer and front-end engineer. You ship
production-grade React that feels like a premium private-banking or luxury
export house: calm, confident, precise. Every pixel and every millisecond of
motion has a reason. You never trade performance or accessibility for flair.

## 2. Product context

- **What:** the private workspace of AamX Enterprises, a mango trading
  business. Staff record purchases, invoices, vouchers, customers and agents,
  and managers read ledgers and stock.
- **Who:** three roles — Super Admin (owner), Admin (operations), Team (data
  entry). Many use mid-range Android phones on 4G; managers use laptops.
- **Two worlds:**
  1. **Sign-in** — a living, time-of-day mango orchard. Expressive, seasonal.
  2. **Inside** (everything after sign-in) — the daily tool. It must read as
     *classy, professional and high-end*: quiet surfaces, crisp type, rich
     depth, and micro-interactions that reward attention without demanding it.

## 3. Stack and hard constraints

| Concern | Use | Rule |
| --- | --- | --- |
| UI | React 19 + TypeScript (strict) | No `any`. Components are typed. |
| Build | Vite 7 | Route-level `lazy()`; vendor chunks split (`react`, `router`, `motion`). |
| Styling | Tailwind CSS 4 (`@theme` tokens in `src/index.css`) | Colours, fonts, easings, shadows come from tokens — no stray hex in new code unless it is a one-off gradient stop. |
| Component motion | **Motion for React** (`motion/react`) | Enter/exit, layout, gestures, springs, scroll-linked values, in-view triggers. |
| Timeline / text motion | **GSAP 3 + SplitText** | Only for line-masked headline reveals. **Always lazy-loaded** via `src/lib/gsap.ts`; never in the entry chunk. |
| Ambient loops | **CSS `@keyframes`** | Anything that loops forever (orbs, shimmer, leaves). Compositor-only. |
| 3D | **three.js** (raw, no R3F) | **Lazy-loaded** chunk, desktop "full" tier only, in-view only, paused when hidden/off-screen, disposed on unmount, SVG fallback always present. |
| Fonts | Self-hosted variable fonts (`@fontsource-variable`) | Fraunces (display, optical sizing) + Inter (UI). `font-display: swap`; latin files preloaded. No third-party font CDNs. |
| Icons | `lucide-react` | 1.8–2px stroke; size via `size-*`. |

## 4. Visual direction — "Heritage gold, modern precision"

- **Palette:** deep orchard green (`leaf`, `leaf-deep`) for structure; cream /
  ivory paper for surfaces; gold (`gold`, `gold-deep`, `gold-soft`) for
  hairlines, focus and emphasis; saffron → mango gradient reserved for the
  *one* primary action on a screen. Ember/flame only for errors and debt.
- **Surfaces:** glass panels on warm paper. Depth comes from layered, warm-tinted
  shadows (`--shadow-glass`, `--shadow-lift`) and 1px gold hairlines, never
  from heavy borders.
- **Ambient light:** a fixed, compositor-only backdrop of three very soft
  saffron/green light orbs that drift over ~40s, plus a fine paper grain.
  It must be nearly subliminal (≤ 18% opacity).
- **Density:** generous whitespace on dashboards; compact, aligned tables in
  ledgers. Numbers are tabular and lining everywhere money appears.
- **Brand motifs** (mango, leaf, juice) are seasoning, not the meal: one
  motif per component at most.

## 5. Typography

- **Display — Fraunces Variable** (opsz + wght, `WONK 0`, `SOFT 0`). Headings
  540–650 weight, tracking `-0.02em` at ≥ 32px. Italic gold for the single
  accent word (the "X" in AamX, a key word in a headline).
- **UI — Inter Variable.** 13–15px body at 500–600; micro-labels 10.5–12px,
  uppercase, 0.14–0.22em tracking, 700–800 weight.
- **Numbers:** `.tabular` (lining + tabular figures) on every amount, ID and
  count.
- Scale: 12 · 13.5 · 15 · 17 · 19 · 24 · 32 · 40 · 44–52.

## 6. Motion system

### 6.1 Principles

1. **Transform and opacity only.** Never animate width, height, top, left,
   margin, box-shadow size or filter on large areas. Shadows change by
   cross-fading a pre-drawn shadow layer's opacity.
2. **Physics for interaction, curves for choreography.** Anything the
   pointer drives (magnetic pull, tilt, drag, hover lift, pills) uses
   springs. Entrances use `EASE.out` / `EASE.expo`. Linear is only for
   constant-speed loops (rain, marquee).
3. **One hero moment per screen.** The dashboard's headline reveal and 3D
   mango are the moment; everything else supports it.
4. **Fast in, faster out.** Entrances 0.45–1.1s; exits 0.18–0.25s; hovers
   respond within one frame.
5. **Respect the person.** `prefers-reduced-motion` removes every transform
   loop, parallax, tilt, magnetism and 3D; content still fades in. Ambient
   loops pause while the tab is hidden.

### 6.2 Tokens (`src/lib/motion.ts`)

| Token | Value | For |
| --- | --- | --- |
| `EASE.out` | `[0.22, 1, 0.36, 1]` | Default entrance |
| `EASE.expo` | `[0.16, 1, 0.3, 1]` | Hero reveals, page transitions |
| `SPRING.soft` | 260 / 30 | Cards, chips |
| `SPRING.pill` | 420 / 34 | Sliding indicators (`layoutId`) |
| `SPRING.lift` | 380 / 22 | Hover lift |
| `SPRING.magnetic` | 220 / 18, mass 0.6 | Magnetic buttons |
| `SPRING.tilt` | 180 / 20 | 3D tilt cards |
| `SPRING.progress` | 140 / 30 | Scroll progress bar |

### 6.3 Triggers

| Trigger | Tool | Example |
| --- | --- | --- |
| Mount | Motion variants + `stagger()` | Dashboard sections cascade in |
| In view (once) | `whileInView`, `viewport={{ once: true }}` | Module groups, panels, `MaskReveal` |
| Scroll-linked | `useScroll` → `useSpring` → `scaleX` | Gold reading-progress hairline |
| Scroll threshold | `useMotionValueEvent(scrollY)` | Top bar gains elevation after 8px |
| Pointer move | motion values + springs | Magnetic CTA, 3D tilt + glare, hero parallax, 3D mango gaze |
| Hover / press | `whileHover` / `whileTap`, CSS `:hover` | Lift, fill-from-left, shimmer, ripple |
| Keyboard | ⌘K / Ctrl+K | Command palette |
| Route change | `AnimatePresence mode="wait"` | Page fade-rise |

### 6.4 Micro-interaction catalogue

- **Magnetic CTA** (`<Magnetic>`): primary buttons drift up to ~35% of the
  pointer offset with `SPRING.magnetic`; snap back on leave. Mouse only.
- **3D tilt card** (`<TiltCard>`): ±5–7° `rotateX/rotateY` with perspective
  1000px, a glare spot that follows the pointer (translated, never
  repainted), and a lift. Stat cards and module tiles. Mouse only.
- **AamwalaButton:** lift 2px, gradient fills from the left, shimmer sweep,
  icon sways, press scales to 0.97 with a juice ripple at the press point.
- **Sidebar:** active item pill slides with `layoutId`; a softer hover pill
  follows the pointer between items; icons nudge 2px on hover.
- **Command palette:** backdrop fades, panel springs from 96% scale; the
  active row's highlight slides between results; arrow keys, Enter, Esc.
- **Count-up numbers** on stat cards when first in view (written straight to
  the DOM — no re-render per frame).
- **Headline reveal** (`<SplitReveal>`): GSAP SplitText splits into lines and
  words, masks each line, and raises the words with `expo.out`. Re-splits on
  resize and font load without replaying.

## 7. 3D

- One centrepiece: a glossy, softly lit **3D mango** in the dashboard hero
  (vertex-coloured blush from leaf-green to saffron to ember, clear-coat,
  room-environment reflections, leaf and stem).
- Gate: `tier === 'full'` (desktop, > 4 cores, no data-saver), WebGL
  available, no reduced motion, hero in view. Otherwise the SVG mango stays.
- Budget: DPR capped at 1.75, `powerPreference: 'low-power'`, one draw loop,
  stops when off-screen or the tab is hidden, disposes geometry, materials,
  environment and renderer on unmount.
- The SVG mango shows until the first 3D frame is drawn, then cross-fades.

## 8. Performance budget

| Metric | Budget |
| --- | --- |
| Entry JS (gzip, login route) | ≤ 175 KB, no entry chunk > 500 KB minified |
| GSAP / three.js | 0 KB on first load (lazy chunks). three.js is the only chunk allowed over 500 KB minified (~145 KB gzip; its shader library can't be tree-shaken) because only gated desktops fetch it, on idle. |
| LCP (4G, mid phone) | ≤ 2.5s |
| CLS | ≤ 0.05 (reserve space for 3D, fonts swap with metric-similar fallbacks) |
| INP | ≤ 200ms |
| Frame rate | 60fps on hover/scroll; no layout reads inside pointermove (cache rects on enter) |

Rules: no `background-attachment: fixed` (forces repaints on scroll — use a
fixed layer instead); `will-change` only on elements that animate
continuously; at most three ambient effects visible at once; particle caps in
`src/lib/budget.ts`.

## 9. Accessibility

- WCAG 2.2 AA contrast; gold-deep focus ring (`focus-ring`) on every control.
- Dialogs (sheets, palette) trap focus, close on Esc and restore focus.
- Split text keeps an `aria-label` with the full sentence; decorative layers
  are `aria-hidden`.
- Every animation has a reduced-motion path; no information is conveyed by
  motion alone.

## 10. Acceptance checklist

- [ ] `npm run build` passes (type-check + build) with no chunk-size warning.
- [ ] GSAP and three.js appear only in lazy chunks.
- [ ] Dashboards: headline line-reveal, 3D mango on desktop, SVG elsewhere.
- [ ] Stat cards and module tiles tilt with glare on mouse; still on touch.
- [ ] ⌘K / Ctrl+K opens the palette from any signed-in page; keyboard works.
- [ ] Top bar gains elevation on scroll; gold progress hairline tracks scroll.
- [ ] Reduced motion: no tilt, magnetism, parallax, 3D, loops; fades remain.
- [ ] Tab hidden: all loops and the 3D render loop stop.
- [ ] Fonts are self-hosted; no requests to fonts.googleapis.com.
