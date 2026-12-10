# UI Redesign Plan: LG Energy Monitoring

> Status: **APPROVED 2026-12-10.** Decisions recorded in §10. **Phase 1 done** (branch `redesign/phase-1`); Phase 2 next.
> Reference system: `D:\Personal Projects\Anern_Monitoring` (Solar Monitor, Next.js + Tailwind v4 + shadcn).

---

## 1. Goal

Make the whole app look and feel like one modern, professional product, using the same design language as Solar Monitor:

- One consistent shell: sticky glass header, navigation drawer on desktop, fixed bottom tab bar on phones.
- One design system: shared colors, type, spacing, radius, shadows, and components. No per-page one-off styles.
- Light **and** dark mode.
- Clear data presentation: big figures with units, consistent charts, skeleton loading, friendly empty and error states.
- Works well from a 360 px phone to a 1920 px monitor.

**Out of scope:** server logic (`server/`), LG API behaviour, Firebase/Supabase data shapes, and billing math. The redesign only changes the frontend, plus small API helpers where a page needs them.

---

## 2. What we have today

| Area | File(s) | Notes |
|---|---|---|
| Framework | Vue 3 + Quasar 2 + Pinia, hash routing | Quasar's default Material look; `$primary #1976d2` |
| Layout | `layouts/MainLayout.vue` | Empty shell. Every page builds its own header bar. |
| Sign in | `pages/SignInPage.vue` (171 lines) | FirebaseUI card + PAT/country setup step |
| Device list | `pages/DeviceListPage.vue` (404) | Custom header, device cards, empty/error states |
| Device dashboard | `pages/DeviceDashboard.vue` (1138) | 4 status tiles, date picker, daily/monthly/hourly energy, list + SVG charts, bill calculator button, AI button |
| Bill history | `pages/BillHistoryPage.vue` (658) | Summary, list/card toggle, SVG bar chart, PNG/CSV export, delete |
| AI insights | `pages/AIRecommendationsPage.vue` (1533) | CopilotKit (React island), chat history drawer, settings dialog (Gemini key, model, knowledge base) |
| Dialogs | `BillCalculatorModal.vue`, `LgAccountDialog.vue`, `MonthRangePicker.vue`, `ProfileMenu.vue` | Each styled differently |
| Global CSS | `css/app.scss` | **Hides all scrollbars** (bad for accessibility and mouse users) |
| Dead code | `pages/AIRecommendationsPage copy.vue`, `pages/IndexPage.vue`, `components/EssentialLink.vue`, `assets/quasar-logo-vertical.svg` | To delete |

Main problems:
1. **No shared shell.** Each page has its own colored top bar, back button and icons, so moving between pages feels like moving between apps.
2. **No shared design tokens.** Colors like blue, teal, purple and orange are hard-coded per page; the AI page uses purple, everything else uses blue.
3. **Navigation is hidden** behind small icon buttons on the dashboard header (AI, history, bill, refresh).
4. **Very large page files** (1100–1500 lines) mixing data fetching, chart math and markup.
5. No dark mode, generic spinners, and hidden scrollbars.

---

## 3. What we take from Solar Monitor

| Pattern | In Solar Monitor | Use here |
|---|---|---|
| App shell | `components/app-shell.tsx` | Sky-gradient backdrop, sticky blurred header with logo + device subtitle, max width `max-w-7xl 2xl:max-w-[1680px]` |
| Sections | `components/sections.ts` | One list of sections drives both the drawer and the phone nav |
| Nav drawer | `components/nav-drawer.tsx` | Left slide-in drawer with icon tiles, active state, profile row at the bottom |
| Phone nav | `components/mobile-nav.tsx` | **Not copied.** Solar Monitor uses a floating button that fans out the sections; here we use a bottom tab bar instead (§5.4) |
| Panel surface | `dashboard/panels.tsx` → `panel` | `rounded-3xl`, soft blue-tinted shadow, `bg-surface` |
| Figures | `Figure` component | Big tabular number + smaller muted unit |
| Series colors | `globals.css` `--energy-*` | Validated chart palette, separate light/dark values |
| Status | `StatusPill`, `.live-pulse` | "Live / Stale / Offline" pill with pulsing dot |
| Loading | `ui/skeleton.tsx` | Skeletons shaped like the final content |
| Sign in | `app/login/page.tsx` | Split screen: illustrated brand panel + form |
| Dark mode | `.dark` overrides + `theme-sync.tsx` | Flip the slate/sky/… ramps so the same classes work in both themes |
| What's new | `components/whats-new.tsx` | Release-notes popup after updates (optional, Phase 6) |

We are **not** copying Solar Monitor's branding (sun logo, orange). This app gets its own identity, below.

---

## 4. Design system

### 4.1 Brand

- **Name:** "AirCon Monitor" (or keep "LG ThinQ Energy Monitor", see §10).
- **Logo tile:** rounded square, gradient `sky-400 → blue-600`, white snowflake/fan icon (`lucide: Snowflake` or `AirVent`).
- **Accent:** cool blue/cyan instead of Solar Monitor's orange. Focus rings `ring-sky-400/50`.

### 4.2 Color tokens (CSS variables, light + dark)

Surfaces copied from Solar Monitor's structure (`--app-surface`, `--app-ink`, `--app-page`, `--app-page-top`, `--app-header`, `--app-tooltip`, `--app-shade`), with the same navy dark theme.

Data series (validate with the dataviz palette checker before shipping):

| Token | Meaning | Light (start) | Use |
|---|---|---|---|
| `--series-energy` | AC energy (kWh) | blue ~ `#2279dc` | bars/lines of consumption |
| `--series-cost` | Money (₱) | green ~ `#20a04e` | bills, cost figures |
| `--series-temp` | Temperature | orange ~ `#eb8a00` | current/target temp |
| `--series-estimate` | Recorder estimate | magenta ~ `#ca358b` | hourly bars filled from the 5-min recorder |
| `--series-none` | No data | slate-300, hatched | missing hours/days |

Status colors: `emerald` = on/live, `amber` = paused/stale, `red` = error/offline, `slate` = off.

### 4.3 Type, spacing, shape

- Font: **Inter** (or Geist) via `@fontsource`, `tabular-nums` on all figures.
- Scale: page title `text-2xl font-semibold`, section title `text-base font-semibold`, labels `text-xs uppercase tracking-wide text-slate-500`, figures `text-3xl–5xl font-semibold`.
- Radius: panels `rounded-3xl`, inner tiles `rounded-2xl`, buttons/inputs `rounded-xl`.
- Spacing: 4 px grid; page padding `px-4 sm:px-6 lg:px-8`; grid gaps `gap-4 lg:gap-6`.
- Shadow: the Solar Monitor panel shadow, `shadow-[0_1px_2px_rgb(15_23_42/0.04),0_16px_40px_-16px_rgb(30_58_138/0.18)]`.
- Motion: 150–300 ms ease-out; everything respects `prefers-reduced-motion`.

### 4.4 Component library (`src/components/ui/`)

Built once, used everywhere:

`AppShell`, `NavDrawer`, `BottomTabBar`, `MoreSheet`, `PageHeader` (title, subtitle, actions), `Panel`, `StatTile`, `Figure`, `StatusPill`, `Button` (primary / secondary / ghost / destructive, sizes), `IconButton`, `Input`, `Select`, `SegmentedControl` (replaces `q-btn-toggle`), `Dialog` / `Sheet` (sheet on phones), `Tooltip`, `Badge`, `Skeleton`, `EmptyState`, `ErrorState`, `Toast`, `DateRangePicker`, `MonthRangePicker`, `ThemeToggle`, `ProfileMenu`.

Charts (`src/components/charts/`): `BarChart`, `LineChart`, `Sparkline`, `ChartTooltip`, `ChartLegend`, each with a **table view toggle** (as Solar Monitor does for low-contrast series) and keyboard/hover tooltips. They replace the three hand-written SVG charts in the dashboard and bill history.

---

## 5. Information architecture

### 5.1 Sections (desktop drawer + phone tab bar)

| Section | Route | Replaces | Hint text |
|---|---|---|---|
| Dashboard | `/` | `DeviceDashboard` top half | Live status & today |
| Energy | `/energy` | `DeviceDashboard` energy part | Hourly, daily & monthly usage |
| Billing | `/billing` | `BillHistoryPage` + `BillCalculatorModal` | Bills & AC cost share |
| AI Insights | `/insights` | `AIRecommendationsPage` | Ask about your usage |
| Device | `/device` | status details + LG account | Device info & connection |

Outside the sections: `/login` (sign in + setup), `/devices` (device picker, like Solar Monitor's), `/settings` (theme, AI key/model, knowledge base, LG account, country/PAT), 404.

### 5.2 Routing changes

- Switch `vueRouterMode` from `hash` to `history` (clean URLs). Needs a rewrite rule on the host (`/* → /index.html`). See §10.
- Add route guards: no user → `/login`; no PAT → `/login?step=setup`; no device → `/devices`.
- Selected device stays in the Pinia store (persist to `localStorage` instead of `sessionStorage` so it survives new tabs).

### 5.3 Header

Logo + "AirCon Monitor" + subtitle (device alias · model). Right side: "Change device", Refresh (with last-updated time), Theme toggle, Profile. Back buttons go away; the drawer and tab bar handle movement. On phones the header is slimmer: logo tile + current page title on the left, Refresh on the right. "Change device", theme and profile move into the **More** sheet.

### 5.4 Phone navigation: bottom tab bar (replaces Solar Monitor's floating button)

Below `md` (768 px), a fixed tab bar sits at the bottom of the screen:

```
┌──────────────────────────────────────────────┐
│  [⌂]       [⚡]       [₱]       [✦]      [⋯]  │
│  Home     Energy    Billing     AI      More  │
└──────────────────────────────────────────────┘
```

- **5 slots:** Home, Energy, Billing, AI, More. Icon + short label in every slot (no icon-only tabs).
- **Active tab:** filled icon in the accent color, label in `text-ink font-semibold`, and a small pill highlight (`bg-sky-50 rounded-full`) behind the icon. Inactive: `text-slate-500`.
- **Surface:** `bg-surface/85 backdrop-blur-xl`, hairline top border, safe-area padding (`pb-[env(safe-area-inset-bottom)]`) so it clears the iPhone home bar. Page content gets matching bottom padding.
- **More** opens a bottom sheet (drag handle, swipe/tap backdrop/Escape to close) with: Device, Settings, Change device, Theme (Light / Dark / System segmented control), and the profile row with Sign out.
- **Badges:** a dot on More when the LG account needs reconnecting or is paused.
- **Hidden** on `/login`, `/devices`, and while the keyboard is open in the AI chat (so the composer isn't pushed up).
- Tap target ≥ 44 px; `aria-current="page"` on the active tab; labelled `<nav aria-label="Sections">`.
- Desktop (`md` and up) keeps the hamburger drawer; tablets in portrait (768–1023 px) get the drawer too.

Why a tab bar: every section is one tap away and always visible, which the floating button hid behind an extra tap. It is also the pattern people already know from banking, smart-home and fitness apps.

Alternative considered: a horizontally scrolling segmented header under the title. It saves vertical space but hides sections off-screen and sits far from the thumb, so it was not chosen.

---

## 6. Page-by-page design

### 6.1 Sign in (`/login`)
- Split screen like Solar Monitor: left brand panel (dark navy, illustrated cooling/airflow scene, headline "Your aircon's energy, **clear** at a glance.", 4 feature rows: Live status, Hourly energy, Bill share, AI insights); right form panel.
- Step 1: Google / email sign-in (restyle FirebaseUI to match, or replace with our own buttons calling the Firebase SDK; see §10).
- Step 2 (first time only): country + PAT, with a short "Where do I get a PAT?" helper linking to connect-pat.lgthinq.com.
- Phones: brand panel collapses into a compact header above the form.

### 6.2 Device picker (`/devices`)
- Grid of device cards: icon tile, alias, type, model, Active/Inactive pill, "Open" chevron. Selected device highlighted.
- Skeleton cards while loading; `EmptyState` with Retry; inline `ErrorState`.

### 6.3 Dashboard (`/`)
- **Hero panel:** power state with `StatusPill` (Running / Off / Offline), mode, current → target temperature shown large, fan speed. Pulsing dot when live.
- **Today row (StatTiles):** today's kWh (with sparkline of hours so far), estimated cost today (₱ using last saved rate), hours running, peak hour.
- **Today chart panel:** 24-hour bar chart (LG live / recorder estimate / no data legend).
- **Shortcut tiles:** "This month so far" (links to Energy), "Last bill" (links to Billing), "Ask AI" (links to Insights).
- Auto-refresh status every 60 s while the tab is visible, with a "Updated 2 min ago" label.

### 6.4 Energy (`/energy`)
- `PageHeader` with `SegmentedControl`: **Hourly · Daily · Monthly**, a date / range picker, and a Chart ⇄ Table toggle.
- Summary tiles for the selected range: total kWh, average per day, peak day, days active.
- Main chart panel; clicking a day in Daily opens that day in Hourly (keeps existing behaviour).
- "Calculate bill for this range" button that opens the bill calculator prefilled.

### 6.5 Billing (`/billing`)
- Top: total AC cost across all records, count, average per period.
- Cost-per-period bar chart.
- Records list ⇄ card grid toggle (existing), each with Download image, Export CSV, Delete (confirm dialog, not a browser `confirm`).
- **Bill calculator** as a 2-step dialog (phones: bottom sheet): 1) household bill amount + kWh, 2) result card with breakdown and "Save" / "Save as image". The image export keeps `html2canvas` and uses a fixed light-theme card so images look the same in dark mode.

### 6.6 AI Insights (`/insights`)
- Two-column on desktop: chat (center) + collapsible right rail with chat history and context chips (device, period, weather). Phones: history in a sheet.
- Restyle the CopilotKit React island via its CSS variables to match our tokens (surface, ink, radius, accent blue instead of purple).
- Generative widgets (`GenerativeWidgets.jsx`, Recharts) use the same series colors via CSS variables.
- AI settings (Gemini key, model, knowledge base upload) move to `/settings` → "AI" tab; a gear on the page links there.

### 6.7 Device (`/device`)
- Device info card (alias, model, type, ID, reportable).
- Full status readings grid (everything in `deviceStatus`, grouped).
- **LG account connection card** (from `LgAccountDialog`): connected / paused / needs reconnect, sync missing data with progress bar.

### 6.8 Settings (`/settings`)
Tabs: General (theme, country, PAT), LG account, AI (key, model), Knowledge base. Each saves independently with a toast.

### 6.9 Shared states
Every data panel has 4 states designed up front: **loading** (skeleton), **empty** (icon + one sentence + action), **error** (message + Retry), **partial/stale** (amber note, e.g. "LG paused until 14:20, showing saved data").

---

## 7. Technical approach

### 7.1 Recommended: stay on Vue 3, replace Quasar's UI with Tailwind v4

| Keep | Change | Add |
|---|---|---|
| Vue 3, Vite, Pinia, vue-router, Firebase, `services/`, stores, all `server/` code, CopilotKit React island | Remove Quasar UI components from pages (`q-card`, `q-btn`, …). Quasar CLI can stay as the build tool at first, then move to plain Vite in Phase 6 | Tailwind CSS v4, `reka-ui` (headless, accessible primitives; it is what shadcn-vue uses), `lucide-vue-next` icons, `class-variance-authority` + `tailwind-merge` for variants, `@vueuse/core` (dark mode, visibility, breakpoints) |

Why: it gives the exact Solar Monitor look (same Tailwind classes and tokens can be ported almost line for line), keeps all existing logic and tests, and avoids rewriting 5,000+ lines of Vue into React.

Alternatives considered:
- **Keep Quasar, only re-theme it.** Least work, but Quasar's Material components fight against this look (ripples, paddings, `q-` classes); result would be "Quasar with new colors", not the reference look.
- **Rewrite in Next.js like Solar Monitor.** Same stack as the reference, but a full rewrite of every page and the React/Vue split, plus new hosting. Much higher risk for little visual gain.

### 7.2 Code structure

```
src/
  components/
    ui/          # design-system primitives (§4.4)
    charts/      # BarChart, LineChart, Sparkline...
    layout/      # AppShell, NavDrawer, BottomTabBar, MoreSheet, PageHeader
    dashboard/ energy/ billing/ insights/ device/ settings/
  composables/   # useDevice, useDeviceStatus, useEnergy, useHourly, useBills, usePolling, useTheme
  lib/           # format.js (kWh, ₱, dates), sections.js, chart math
  pages/         # thin pages: compose components, no fetch logic inline
  css/app.css    # Tailwind import + tokens (light/dark)
```

Rule: a page file should be under ~200 lines; data fetching lives in composables; formatting lives in `lib/format.js`.

### 7.3 Quality bars
- Accessibility: visible focus rings, keyboard-usable dialogs/drawer (focus trap, Escape), `aria-label`s on icon buttons, contrast ≥ 4.5:1 for text, charts have a table view. Restore scrollbars.
- Performance: lazy-load the AI page (React + CopilotKit are heavy), `pdfjs`/`mammoth` only when uploading, html2canvas only on export.
- Responsive check sizes: 360, 768, 1280, 1920 px.

---

## 8. Phases

Each phase ends with the app working and committed. Old pages keep working until their replacement lands.

| # | Phase | Contents | Done when |
|---|---|---|---|
| 0 | Approve plan | Answer §10 | Decisions recorded here |
| 1 ✅ | Foundation | Install Tailwind v4 + reka-ui + lucide; tokens (light/dark); fonts; `ui/` primitives; `lib/format.js`; delete dead files; restore scrollbars | A `/_ui` preview page shows every primitive in both themes |
| 2 | Shell & navigation | `AppShell`, header, `NavDrawer`, `BottomTabBar` + `MoreSheet`, `sections.js`, theme toggle, profile menu, route guards, new routes (old pages mounted inside the new shell temporarily) | Can move between all sections on desktop and phone |
| 3 | Sign in & device picker | `/login`, `/devices` | Fresh user can sign in, set PAT, pick a device |
| 4 | Dashboard & Energy | Split `DeviceDashboard.vue` into composables + `/` and `/energy`; chart components | Same data as today; hourly/daily/monthly + drill-down work |
| 5 | Billing, Device, Settings | `/billing` + calculator dialog, `/device` with LG account card, `/settings` | Save/delete/export bills; LG connect/sync works |
| 6 | AI Insights | `/insights` layout, CopilotKit + widget restyle, settings moved | Chat, history, knowledge upload all work |
| 7 | Polish | Empty/error/stale states audit, motion, a11y pass, responsive pass, remove Quasar if no longer used, README screenshots, optional "What's new" | Checklist in §9 passes |

---

## 9. Verification checklist (every phase)

- [ ] `npm run lint` and `npm run build` pass; server tests (`server/test`) still pass.
- [ ] Manually run the touched flows in the browser in light and dark mode.
- [ ] Check at 360 / 768 / 1280 / 1920 px.
- [ ] Keyboard only: can reach and use every control; Escape closes dialogs/drawer.
- [ ] Loading, empty, error and stale states seen at least once.
- [ ] No console errors.

---

## 10. Decisions (approved 2026-12-10)

| # | Question | Decision |
|---|---|---|
| 1 | Tech approach | **Vue 3 + Tailwind v4 + reka-ui + lucide.** Quasar stays only until every legacy page is replaced. |
| 2 | App name | **AirCon Monitor** |
| 3 | Accent color | **Cool blue/cyan** |
| 4 | Default theme | **Follow the system**, with a Light / Dark / System override |
| 5 | Sign-in UI | **Own buttons with the Firebase SDK** (FirebaseUI removed in Phase 3) |
| 6 | URLs | **History mode**, but only once the frontend host is known and has a rewrite rule. Until then keep `#/` URLs. Revisit in Phase 2. |
| 7 | Estimated cost today | **Yes**, using the last saved ₱/kWh rate, clearly labelled "estimate" |
| 8 | Shared design-system package | **No, separate copies** for now; revisit if both apps keep evolving together |

### 10.1 Phase 1 implementation notes

- **Quasar + Tailwind coexistence.** Quasar's CSS is unlayered, and unlayered CSS beats every Tailwind layer regardless of specificity. A small PostCSS plugin wraps Quasar's CSS in `@layer quasar`, with the order `theme, base, quasar, components, utilities`: Tailwind's preflight cannot break legacy Quasar pages, and Tailwind utilities still win in new components.
- Quasar's own `!important` helpers still win over Tailwind. Until Quasar is removed (Phase 7):
  - Colour tokens must not use Quasar's names (`primary`, `secondary`, `accent`, `positive`, `negative`, `info`, `warning`, `dark`). The main accent token is therefore **`brand`** (`bg-brand`, `text-brand-foreground`).
  - Never pair a bare `hidden`, `block`, `inline-block`, `invisible`, `overflow-hidden`, `overflow-auto` or `cursor-*` class with a variant that overrides it (e.g. `hidden md:flex` breaks). Write `max-md:hidden` / `md:hidden` instead.
- Quasar's `.flex` also sets `flex-wrap: wrap`. On redesigned routes `html.new-ui` (set by `useTheme`) restores Tailwind's nowrap; use `flex-wrap` explicitly when wrapping is wanted.
- App-level `body` rules live in `@layer components` (Quasar's `body` rule would beat `@layer base`).
- Legacy page files are excluded from Tailwind's class scanning (`@source not`), so their Quasar class names never generate Tailwind utilities.
- Dark mode is applied only on routes with `meta.newUi`; legacy pages stay light until they are replaced.
- Date pickers and charts are built in Phase 4 where they are first used; the profile menu in Phase 2.
