# Plan: UI redesign (professional, modern, still Quasar)

> Status: **Approved 2026-12-10** (all §10 suggestions accepted). **Built and checked 2026-12-11**; all phases done.
> Created: 2026-12-10

## 1. Goal

Give the whole frontend one consistent, professional look, with the same features and data.

- **Keep:** Quasar 2 (`@quasar/app-vite`), Vue 3 `<script setup>`, Pinia, Firebase, the routes, all API calls and business logic, and the CopilotKit React widget.
- **Change:** the layout (app shell), the visual design (colour, type, spacing, surfaces), the page layouts, the charts' styling, and add **dark mode**.
- **Reference:** `D:\Personal Projects\anern_dash` (Solar Monitor). It's Next.js + Tailwind/shadcn, so we copy its **design language**, not its code: the tinted page with a soft "sky" backdrop, the translucent sticky header, rounded white panels with soft coloured shadows, coloured icon tiles, big tabular numbers with small units, pill status badges, a nav drawer, and colours tuned for both light and dark.

Out of scope: `server/`, data fetching and calculations, Firebase/Supabase schema, the solar billing work in [ac-solar-billing-plan.md](ac-solar-billing-plan.md). The new billing UI from that plan (Phase 4) will be built on the components this redesign makes.

---

## 2. What's wrong today (audit)

| Area | Problem |
|---|---|
| Layout | [MainLayout.vue](../src/layouts/MainLayout.vue) is empty. Every page builds its own header with a different style (blue gradient bar, `q-card` bar, purple accents), its own back button and its own `ProfileMenu`. There's no navigation between sections, only icon buttons on the dashboard. |
| Visual consistency | Colours are hard-coded per page (`#1565c0`, `#7dd3fc`, `purple`, `#43a047`…). Four different "stat chip" designs (dashboard, AI page, bill card, bill calculator). Mixed radii, shadows and type sizes. |
| Brand | Quasar default palette (`#1976d2`), Roboto, filled Material Icons: looks like a starter template. Sign-in page is a default `q-card` with a blue header. |
| Dashboard | The calendar is always on screen and takes a third of the width. The period is chosen in a `q-select`. Daily data is a line chart (bars suit daily totals better). Stats sit in a dark strip with pastel numbers. |
| Bills | Three view modes, each styled differently; the chart is a plain green line in a bordered card. |
| AI Insights | Long single column: stats, then chat. The settings dialog has inline styles and `$q.screen` style strings. |
| Dark mode | None. |
| Usability | Scrollbars are hidden everywhere ([app.scss](../src/css/app.scss)), so desktop users can't see that a panel scrolls. Status is shown with colour only in places (e.g. green/grey power text). |
| Dead code | `AIRecommendationsPage copy.vue`, `IndexPage.vue`, `EssentialLink.vue`, `assets/quasar-logo-vertical.svg`, a commented-out header in `DeviceDashboard.vue`. |

---

## 3. Design direction

### 3.1 Look and feel

"Cool and calm": this is an aircon app, so the reference's warm solar orange becomes a **cool blue/cyan** brand. Same structure as the reference:

- Page background: pale blue tint with a soft gradient "sky" at the top (two blurred circles), navy in dark mode.
- Header: sticky, translucent, `backdrop-filter: blur`, thin bottom border. Logo tile with a gradient (sky → blue) and an `ac_unit` icon; wordmark **"LG** Energy Monitor" (bold + muted, like "**Solar** Monitor").
- Panels: white, radius 24px, 1px soft border, two-layer shadow (`0 1px 2px` + a large soft blue-tinted shadow).
- Numbers: large, `font-variant-numeric: tabular-nums`, tight tracking, unit in a smaller muted font next to them (`12.4 kWh`).
- Icon tiles: 40px rounded square, tone colour at 12% opacity behind the icon.
- Status: pill badges with a text label (never colour alone), and a pulsing dot for "Running".
- Motion: 150–300ms ease-out, hover lift on clickable cards; all of it off under `prefers-reduced-motion`.

### 3.2 Design tokens

All colours live as CSS custom properties in a new `src/css/tokens.scss`, with a light set on `:root` and a dark set on `body.body--dark` (Quasar's dark class). Pages and components use only tokens, no hex values.

> **Hex/rgb only, no `oklch()` or `color-mix()`.** The bill "download as image" feature uses `html2canvas` 1.4, which throws on those colour functions. (The reference uses oklch; we convert.)

| Token | Light | Dark | Use |
|---|---|---|---|
| `--app-page` | `#f3f7fd` | `#070e1c` | page background |
| `--app-page-top` / `--app-page-mid` | `#d6e6fb` / `#e7f0fd` | `#0d1a33` / `#0a1428` | sky gradient |
| `--app-header` | `rgba(227,237,252,.75)` | `rgba(11,21,40,.75)` | translucent header |
| `--app-surface` | `#ffffff` | `#0f1a2e` | panels, cards, dialogs |
| `--app-surface-2` | `#f6f9fe` | `#13203a` | inset chips, table header, inputs |
| `--app-border` | `#e3eaf5` | `rgba(255,255,255,.10)` | borders, dividers |
| `--app-ink` | `#0b1f4b` | `#e8eefb` | main text and numbers |
| `--app-muted` | `#64748b` | `#94a3b8` | secondary text, units |
| `--app-faint` | `#94a3b8` | `#6b7a94` | captions, axis labels |
| `--app-shadow` | `rgba(30,58,138,.18)` | `rgba(0,0,0,.5)` | panel shadow tint |

Brand + Quasar colours (set in [quasar.variables.scss](../src/css/quasar.variables.scss) so `color="primary"` etc. keep working everywhere):

| Quasar var | New value | Note |
|---|---|---|
| `$primary` | `#2563eb` | blue-600; links, primary buttons, focus ring |
| `$secondary` | `#0891b2` | cyan-600; "cool" accent, logo gradient end |
| `$accent` | `#7c3aed` | violet-600; AI features only (replaces ad-hoc `purple`) |
| `$positive` / `$negative` / `$warning` / `$info` | `#16a34a` / `#dc2626` / `#d97706` / `#0284c7` | |
| `$dark` / `$dark-page` | `#0f1a2e` / `#070e1c` | match the navy surfaces |

Data colours (charts and stat tones), checked for colour-blind contrast with the dataviz palette checker during Phase 4:

| Tone | Meaning | Light | Dark |
|---|---|---|---|
| `energy` | AC kWh (main series) | `#2279dc` | `#3e96ea` |
| `cost` | ₱ amounts | `#16a34a` | `#32b364` |
| `peak` | peak day / max | `#ea580c` | `#f07a33` |
| `estimate` | recorder estimate (hatched) | `#7fb4ef` | `#2b5f99` |
| `temp` | temperatures | `#0891b2` | `#22b5d4` |

### 3.3 Typography and icons

- **Font:** Inter (variable), self-hosted with `@fontsource-variable/inter`; drop the `roboto-font` extra. Scale: 12 / 13 / 14 (body) / 16 / 20 / 24 / 30 / 36. Weights 400/500/600/700.
- **Icons:** switch to **Material Symbols Outlined** (`material-symbols-outlined` in Quasar `extras`, `iconSet: 'material-symbols-outlined'`). Lighter and more modern than the filled set; nearly every icon name we use is the same. Names that differ get fixed during the page work.

### 3.4 Quasar component styling

Restyle Quasar components once, globally, in `src/css/quasar-overrides.scss`, instead of per page:

- `q-btn`: radius 12px, `no-caps`, weight 600, `unelevated` as the default look (set via Quasar `framework.config` where possible).
- `q-field--outlined`: radius 12px, surface-2 background, primary focus ring.
- `q-card` / `q-dialog`: radius 24px, surface colour, panel shadow; dialog header pattern = icon tile + title + subtitle + close.
- `q-menu`, `q-tooltip` (navy `#0b1f4b` like the reference), `q-badge`, `q-btn-toggle` (segmented control look), `q-tabs`, `q-date` (range highlight in primary, rounded days), `q-table`, `q-skeleton`, `q-linear-progress`.
- `Notify`: defaults set in config (`position: 'top'`, rounded, icon per type).
- Scrollbars: thin, styled scrollbars instead of hiding them.
- Dark mode: `framework.config.dark: 'auto'`, plus a Light / Dark / System choice in the profile menu, saved with `LocalStorage`.

New Quasar plugins: `Dark`, `LocalStorage`, `Dialog` (for the delete confirm), keep `Notify`.

---

## 4. App shell and navigation

Signed-in pages share one layout; sign-in gets its own.

```
Desktop (≥ 1024px)
┌──────────────────────────────────────────────────────────────────────────┐
│ ☰  [❄] LG Energy Monitor          [⇄ Change device]  [⟳]  (avatar ▾)      │  ← sticky, blurred
│        Living Room AC · Air Conditioner                                   │
├──────────────────────────────────────────────────────────────────────────┤
│   (sky gradient backdrop)                                                │
│   Page title                                   [secondary] [Primary btn] │
│   subtitle                                                               │
│   ┌───────────────┐┌───────────────┐┌───────────────┐┌───────────────┐   │
│   │ panel         ││ panel         ││ panel         ││ panel         │   │
│   └───────────────┘└───────────────┘└───────────────┘└───────────────┘   │
│                       max width 1280 (1680 on ≥1536)                     │
└──────────────────────────────────────────────────────────────────────────┘
☰ opens a left drawer (overlay): Menu → Dashboard / Bills / AI Insights / Devices,
   then Profile (LG account, theme, sign out) at the bottom.

Phone (< 600px)
┌──────────────────────────┐
│ [❄] LG Energy…   (avatar)│
├──────────────────────────┤
│  content, single column  │
│                          │
├──────────────────────────┤
│ ▣ Home  ▤ Bills  ✦ AI  ⇄ │  ← q-footer bottom tab bar
└──────────────────────────┘
```

- `src/layouts/MainLayout.vue` → real shell: `q-header` (`AppHeader`), `q-drawer` (`NavDrawer`, overlay, 300px), `q-footer` (`MobileTabBar`, phones only), `q-page-container` with the sky backdrop and a centred max-width container.
- `src/layouts/AuthLayout.vue` → chrome-free layout for `/signin`.
- `src/config/sections.js` → one list of sections (key, route name, label, hint, icon) used by the drawer and the tab bar, like the reference's `sections.ts`.
- Pages stop rendering their own header bar and `ProfileMenu`. A `PageHeader` component gives each page its title, subtitle and action buttons.
- The selected device (from `deviceStore`) shows under the wordmark, with **Change device** going back to the device list.
- Routes keep their paths and names; only the `signin` route moves under `AuthLayout`. No route guard change in this plan: each page keeps its current auth check (optional later clean-up: move it into a `router.beforeEach`).

---

## 5. Shared components (`src/components/ui/`)

| Component | Replaces | Props / slots |
|---|---|---|
| `AppPanel` | ad-hoc cards on every page | `padding`, `tone?`; slots: default, `header`, `actions` |
| `PageHeader` | 4 different header bars | `title`, `subtitle`, `back?`; slot `actions` |
| `SectionHeader` | `dl-section-title`, `energy-header`… | `icon`, `title`, `caption`; slot `actions` |
| `StatTile` | 4 stat chip designs | `label`, `value`, `unit`, `caption`, `icon`, `tone`, `loading` |
| `Figure` | inline number+unit markup | `value`, `unit`, `size` |
| `IconTile` | coloured icon squares | `icon`, `tone`, `size` |
| `StatusPill` | `q-badge` status / coloured text | `label`, `tone`, `pulse` |
| `SegmentedControl` | styled `q-btn-toggle` | `v-model`, `options` |
| `EmptyState` / `ErrorState` | per-page empty/error blocks | `icon`, `title`, `text`; slot `action` |
| `ChartTooltip` | the hourly tooltip | `title`, rows |
| `DialogShell` | dialog headers in 4 dialogs | `icon`, `title`, `subtitle`, `tone`; slots default/`actions`; full-screen on phones |

All built from Quasar primitives (`q-card`, `q-icon`, `q-btn`, `q-skeleton`…), styled with the tokens.

---

## 6. Page by page

### 6.1 Sign in ([SignInPage.vue](../src/pages/SignInPage.vue))

Split screen on desktop, stacked on phones:

- **Left:** brand panel (blue → cyan gradient, a simple SVG airflow / AC illustration, three one-line value points: "Hourly AC energy", "Know what your AC costs", "AI tips to save").
- **Right:** form panel with a 2-step indicator, **1. Sign in → 2. Connect LG ThinQ**. Step 1 is FirebaseUI, restyled with overrides so its buttons and fields match ours. Step 2 is the country + PAT form with a help link and a short "where to find your token" note.
- Same logic as today (FirebaseUI config, `saveSetup`).

### 6.2 Devices ([DeviceListPage.vue](../src/pages/DeviceListPage.vue))

- `PageHeader` "Your devices", count, Refresh button.
- Responsive grid of device cards (1 / 2 / 3 columns): icon tile, alias, type, model in mono, `StatusPill` (Active / Inactive), hover lift, whole card is a button (keyboard accessible).
- Skeleton cards while loading; `EmptyState` with retry; error as an inline banner.
- Drop the "Found N device(s)" toast on every load (the count is already on the page); keep error toasts.

### 6.3 Device dashboard ([DeviceDashboard.vue](../src/pages/DeviceDashboard.vue))

```
Living Room AC  ● Running                      [⟳ Refresh] [₱ Calculate bill]
Air Conditioner

┌ Room temp ──┐ ┌ Mode ───────┐ ┌ Fan ────────┐ ┌ Power ──────┐
│ 🌡 26 °C     │ │ ❄ Cool      │ │ 🌀 Auto      │ │ ⏻ On        │
│ target 24°  │ │ running     │ │ step 2      │ │ display on  │
└─────────────┘ └─────────────┘ └─────────────┘ └─────────────┘

┌ Energy use ───────────────────────────────────────────────────────────┐
│ [Hourly | Daily | Monthly]      [📅 Dec 1 – Dec 10 ▾]   [Chart|Table] │
│                                                                       │
│  Total 41.2 kWh   Avg/day 4.1 kWh   Active 9 days   Peak 6.8 kWh       │
│                                                                       │
│  ▁▃▅▂▇▆▃▄▅  bar chart, full width, hover tooltip, click a day → hours  │
│  legend: ■ From LG  ▨ Recorder estimate  ┄ No data                     │
└───────────────────────────────────────────────────────────────────────┘
```

- Period chosen with a `SegmentedControl` instead of the `q-select`.
- The date / date-range / month-range picker moves into a button with a `q-popup-proxy` (bottom sheet on phones), so the chart gets the full width. `MonthRangePicker` is kept and restyled.
- KPI row (`Figure`s) inside the energy panel, replacing the dark stat strip.
- Daily and monthly views become **bar charts** (like hourly already is). Clicking a day still opens that day's hours.
- Table view: proper `q-table`-style list with right-aligned tabular numbers and an inline bar.
- Header actions: Refresh, **Calculate bill** (primary). Bill history and AI Insights move to the navigation (still one tap away).
- Same data logic and same `BillCalculatorModal` props.

### 6.4 Bill calculator ([BillCalculatorModal.vue](../src/components/BillCalculatorModal.vue))

- `DialogShell` with the period as subtitle.
- Inputs as large outlined fields with ₱ / kWh affixes; live "rate per kWh" preview while typing.
- Result: one **bill card** design (shared with the Bills page and the image export): big ₱ amount, rate, device kWh, share of household kWh as a meter.
- Footer: Recalculate · Download image · **Save**.

### 6.5 Bills ([BillHistoryPage.vue](../src/pages/BillHistoryPage.vue))

- `PageHeader` "Bills", actions: Export CSV.
- Summary row of `StatTile`s: total AC cost, number of periods, average per period, total AC kWh.
- Trend panel: bars of ₱ per period (replaces the separate "Chart" view mode, so it's always visible above the records).
- Records: **Table | Cards** `SegmentedControl`. Table on desktop (period, saved on, kWh, days, rate, cost, actions); cards on phones and in Cards mode, using the shared bill card.
- Delete confirm via Quasar `Dialog` plugin, styled.
- Image export keeps working: the exported card uses only hex/rgb tokens (see §3.2) and is checked in Phase 5.

### 6.6 AI Insights ([AIRecommendationsPage.vue](../src/pages/AIRecommendationsPage.vue))

```
Desktop
┌ Context ─────────────┐ ┌ Chat ────────────────────────────────────────┐
│ Period Dec 1–10      │ │  (CopilotKit chat, fills the height)          │
│ ☀ Manila 31° 70%     │ │                                              │
│ 41.2 kWh total       │ │                                              │
│ 4.1 kWh avg/day      │ │                                              │
│ 9 active · 6.8 peak  │ │                                              │
│ Last session summary │ │                                              │
└──────────────────────┘ └──────────────────────────────────────────────┘
Phone: context collapses into a one-line expandable summary above the chat.
```

- Violet (`$accent`) is used only here and for the "AI" nav item, so AI features read as one family.
- `PageHeader` actions: History (right `q-drawer` with session cards), Settings, New chat.
- Settings dialog → `DialogShell` with General / Knowledge tabs; remove the inline `style` strings.
- **CopilotKit theme:** set CopilotKit's CSS variables (`--copilot-kit-primary-color`, background, contrast, secondary colours…) from our tokens in a wrapper class, so the React chat matches light and dark mode. Generative widgets ([GenerativeWidgets.jsx](../src/copilot/GenerativeWidgets.jsx)) get the same panel/tone colours via CSS variables (they can read the CSS vars directly).
- "Saving chat" dialog restyled with `DialogShell`.

### 6.7 Profile menu, LG account dialog, 404

- `ProfileMenu`: avatar button → menu with name + email, **LG account**, **Theme** (Light / Dark / System), **Sign out**. Also shown at the bottom of the nav drawer, like the reference.
- `LgAccountDialog`: `DialogShell`, connection state as a status row with `StatusPill`, sync progress as a meter.
- `ErrorNotFound`: `EmptyState` inside the shell with a "Back to dashboard" button.

---

## 7. Charts

Keep the hand-written SVG charts (no new chart library; `recharts` stays only for the React Copilot widgets), but:

- Move them out of the pages into `src/components/charts/`: `BarChart.vue` (hourly / daily / monthly kWh, bills ₱) with an `estimate` hatched variant and a `none` dashed marker, plus the shared `ChartTooltip`.
- Colours, grid lines and axis text from tokens, so dark mode works.
- Rounded bar tops, light horizontal gridlines only, ≤ 6 y-axis ticks with "nice" values, x labels thinned to fit, hover column highlight, keyboard focus per bar, `role="img"` + `aria-label` summary.
- Responsive: measure the container width (`ResizeObserver`) instead of a fixed `viewBox` with `preserveAspectRatio="none"` (which stretches text today).
- The dataviz skill guidelines are followed when building these.

---

## 8. Implementation phases

Each phase ends with: `npm run lint`, `quasar dev`, and a visual check in Chrome at **390px** and **1440px**, in **light and dark**. Each phase is its own commit.

| # | Phase | Main files | Done when |
|---|---|---|---|
| 0 | **Foundations**: tokens, Inter, Material Symbols, Quasar brand vars, `framework.config` defaults, global Quasar overrides, dark-mode plumbing, scrollbars | `quasar.config.js`, `src/css/*`, `package.json` | Existing pages render with the new font/colours, nothing broken, dark mode toggles |
| 1 | **Shell**: MainLayout (header, drawer, tab bar, backdrop), AuthLayout, sections config, ProfileMenu with theme switch; remove per-page headers | `src/layouts/*`, `src/router/routes.js`, `src/components/ProfileMenu.vue`, every page's header block | Navigate between all sections on phone and desktop; no duplicate headers |
| 2 | **Shared UI components** (§5) | `src/components/ui/*` | Components used by at least the Devices page |
| 3 | **Pages**: Sign-in → Devices → Dashboard → Bill calculator → Bills → AI Insights → LG account dialog → 404 | `src/pages/*`, `src/components/*` | Each page matches §6, same behaviour as before |
| 4 | **Charts** (§7), palette check | `src/components/charts/*` | Hourly/daily/monthly/bills charts themed, responsive, tooltip + keyboard |
| 5 | **Polish & QA**: motion, focus states, a11y pass (contrast, labels, keyboard), CopilotKit theming check, bill image export check, delete dead files (§2) | — | Full click-through of every feature in both themes; image export and CSV export still work |

Rough size: Phase 0–1 ≈ one session, Phase 2–3 ≈ two to three sessions (Dashboard and AI page are the largest, ~1,100 and ~1,500 lines), Phase 4–5 ≈ one session.

## 8b. Progress (2026-12-11)

| Phase | Status |
|---|---|
| 0 Foundations | ✅ tokens.scss, quasar-overrides.scss, Inter, Material Symbols via `iconMapFn` (src/boot/theme.js), dark mode + saved theme choice |
| 1 Shell | ✅ MainLayout (header, drawer, phone tab bar), AuthLayout, src/config/sections.js, ProfileMenu with theme switch |
| 2 Shared UI | ✅ src/components/ui/* (AppPanel, PageHeader, StatTile, NumberFigure, IconTile, StatusPill, SegmentedControl, EmptyState, DialogShell), BillCard |
| 3 Pages | ✅ Sign-in, Devices, Dashboard, Bill calculator, Bills, AI Insights, LG account dialog, 404 |
| 4 Charts | ✅ src/components/charts/BarChart.vue (hourly, daily, monthly, bills) |
| 5 Polish & QA | ✅ Signed-in check 2026-12-11 (devices, dashboard, calculator, bills, AI, nav; light/dark; 390px and desktop). Fixed: tile numbers overflowing on phones, rate decimals, duplicate "Air Conditioner · Air Conditioner" subtitle. Bill image export tested from the Bills page: renders correctly. |

Small behaviour changes made on purpose: no "Found N devices" / "Energy data loaded" / "Bill calculated" toasts; dashboard opens in Chart view; signing out also clears the selected device; the bill calculator uses the installed html2canvas instead of loading it from a CDN, and always exports the light version of the card.

## 9. Risks

| Risk | Mitigation |
|---|---|
| Big pages (Dashboard, AI) mix logic and markup; a redesign could break behaviour | Change templates and styles only; leave `<script>` logic alone except where markup moves into components (props in, events out). Test each feature after each page. |
| html2canvas can't read modern CSS colours | Tokens in hex/rgb (§3.2); test image export in Phase 5. |
| FirebaseUI's own CSS is hard to restyle | Scoped overrides on `#firebaseui-auth-container`; if it fights back, keep its layout and only match colours/radius. |
| CopilotKit styles inside the React tree | Theme through its CSS variables; avoid deep selectors. |
| Material Symbols names that differ from Material Icons | Grep every `icon=`/`name=` and check each page visually. |

## 10. Decisions (approved 2026-12-10)

1. Brand colour: cool blue/cyan (`#2563eb` + `#0891b2`).
2. Header name: "LG Energy Monitor".
3. Phone navigation: bottom tab bar.
4. Dashboard date picker: in a popup; chart full width.
5. Default theme: follow the system.
6. Icons: Material Symbols Outlined.

---

## 11. Port of the `Quasar-to-NPM` layout (2026-12-11)

The design and layout of the `Quasar-to-NPM` branch (Vite + Tailwind + reka-ui) were rebuilt **in Quasar**. The stack stays Quasar; no Tailwind or reka-ui was added.

| Area | Change |
|---|---|
| Name | "AirCon Monitor" (`AppLogo.vue`) |
| Routes | `/` Dashboard, `/energy`, `/billing`, `/insights`, `/device`, `/devices`, `/settings`, `/login`. Old URLs (`/signin`, `/bill-history`, `/device/:id/ai-insights`) redirect. Route names `device-dashboard`, `bill-history`, `ai-insights` kept. |
| Guards | `router/guards.js`: sign-in, saved LG token and a chosen device are checked before each page (route `meta`). Pages no longer redirect on their own. |
| Shell | Header: logo, `name · model`, Change device, Refresh (pages register it with `usePageRefresh`), account menu. Drawer: sections, Settings, Theme, user row with sign-out. Phones: 5-slot dock (Home, Energy, Billing, AI, More) and a More sheet (Device, Settings, Change device, Theme, sign-out). |
| Dashboard | `DashboardPage.vue`: status hero (live LG state, refreshed every minute), this month so far, today tiles (kWh, cost at the last bill's rate, hours running, peak hour), today by hour, Last bill and AI Insights shortcuts. |
| Energy | `EnergyPage.vue`: Hourly / Daily / Monthly, a date field with previous/next arrows, summary tiles, By hour/day/month chart or table, Calculate bill. View and dates live in the URL. |
| Device | `DevicePage.vue`: device info, LG account status (opens the existing LG account dialog), all live readings. |
| Settings | `SettingsPage.vue`: General (theme, account), LG ThinQ (token + replace), AI: Gemini key / model / weather location (`AiSettingsPanel.vue`) and the knowledge base (`KnowledgeBasePanel.vue`: upload, open, delete). Same RTDB and Firestore data as the dialog on AI Insights. |
| Sign-in | `SignInPage.vue`: dark brand panel with the aircon illustration, own Google + email/password form (Firebase SDK, sign-up and reset too) instead of FirebaseUI, then the LG token step (`PatForm.vue`). |
| Data | Shared helpers from the branch: `src/lib/{format,energy,device,bills}.js`, `src/services/lgThinqApi.js`, `src/composables/*`. The selected device is now kept in localStorage. |

Not ported: the branch's UI preview page. The AI Insights page still has its own settings dialog; it reads the saved settings when it opens. `DeviceDashboard.vue` was removed (split into Dashboard and Energy). `firebaseui` is no longer imported but is still listed in `package.json`.
