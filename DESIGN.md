# TradeTrackr design system

Read this before changing any UI. The goal is a calm, precise trading instrument, not a crypto dashboard.

## Who it is for

Retail, funded and prop firm traders reviewing their own trades, mostly after the session. They want
to see where money went, fast, and to trust the numbers.

**Adjectives:** precise, disciplined, calm, trustworthy, sharp.

## Tokens

All colors live as CSS variables in `src/app/globals.css` (`:root` for light, `.dark` for dark) and as
Tailwind palettes in `tailwind.config.js`.

| Role | Token / class | Use |
| --- | --- | --- |
| Page background | `var(--background)` | App and marketing pages |
| Surface | `var(--card-bg)`, `.card` | Panels, tables, cards |
| Raised / inset | `var(--surface-2)`, `var(--surface-3)` | Tracks, segmented controls, active nav |
| Hairline | `var(--hairline)`, `var(--card-border)` | Dividers, borders |
| Text | `var(--foreground)`, `var(--fg-muted)`, `var(--fg-subtle)` | Primary, secondary, tertiary |
| Brand (azure) | `brand-*` (600 = `#0070db`) | Primary actions, focus, selection |
| Gain | `gain-*`, `var(--gain)`, `var(--gain-text)` | Positive money only. Fills and lines use `--gain`; text uses `--gain-text`, which is dark enough to read on white |
| Loss | `loss-*`, `var(--loss)` | Negative money and broken rules only |
| Warning | `amber-*` | Limits close to breach, mistakes |

Legacy Tailwind names (`slate`, `gray`, `indigo`, `blue`, `violet`, `emerald`, `rose`, `red`, …) are
remapped onto these palettes so old classes still render on-system. Prefer the new names in new code.

Colorblind mode swaps gain to blue and loss to orange through the same variables.

## Type

- **IBM Plex Sans** (`font-sans`, `--font-ui`): all UI text and every number. Tabular figures are on
  for `.tabular-nums` and `font-mono`.
- **Schibsted Grotesk** (`font-display`, `--font-display`): `h1`, `h2` and marketing headlines only.
- Code and IDs: `font-code`.
- Titles come from `PageHeader` and `Panel`, so do not size them by hand.
- Weights stop at 700. Do not use `font-black` or `font-extrabold` (both map to 700 anyway).

## Shape and depth

- Radius: controls 6px (`rounded-md`), surfaces 10px (`rounded-xl` / `var(--radius-surface)`). Max 16px.
- Shadows are quiet (`shadow-sm` on raised controls, `shadow-xl` for popovers only). No colored glows.
- Motion: 150–220ms, `ease-out` (`cubic-bezier(0.22,1,0.36,1)`). Nothing loops forever. Respect
  `prefers-reduced-motion`.

## Page parts

Every signed-in screen is built from `src/components/ui/Page.tsx`. Use these before writing markup.

| Part | Use |
| --- | --- |
| `PageShell`, `PageHeader` | Page width, title, one-line description, actions on the right |
| `PageTabs`, `Segmented` | Sections of a page; a choice of two to six |
| `Panel` | A titled surface. `flush` lets a table reach the edges |
| `StatStrip` + `Stat` | Key figures on one surface split by hairlines. Never separate floating cards |
| `EmptyNote`, `LoadError` | Nothing here yet, with the next step; could not load, with a retry |

- Buttons: `.btn-primary` (one per view), `.btn-secondary`, `.btn-ghost`, `.btn-danger`. Heights 36–44px.
- Forms: `FormRow` puts the label and its help beside the field on wide screens and above it on phones.
  `.input` for fields, `Switch` for on/off, `ChipPicker` for tags, setups, mistakes and feelings.
- `Dialog` and `ConfirmModal` for every dialog. A destructive button names what it deletes.
- Tables: `.ledger-table`, with `.num` on number cells and `data-href` on rows that open something.
  Hide the least important columns on phones instead of scrolling sideways.
- Money, percent and prices go through `src/lib/format.ts`. Never format them by hand.
- The command menu (Ctrl or Cmd + K) lists every page. Add new pages to `PAGES` in `CommandPalette.tsx`.

## Charts

Shared parts are in `src/components/charts/theme.tsx`.

- One axis. Round ticks from `niceTicks`. Horizontal grid lines only.
- Lines are 2px and straight between points; bars start at zero. No smoothing that invents values.
- Two or more series need a legend. A second line is dashed, so it does not depend on color.
- Every chart has a tooltip (`ChartTip`). Text uses the text tokens, not the series color.
- Never draw made-up data as if it were the trader's. If prices come from a stand-in market, say so.

## Signature moves

1. **The receipt** (`MistakeReceipt`): what broken rules cost, itemised, with a torn edge. It is the one bold
   element, so nothing else competes with it. It appears on the dashboard, analytics, landing, sign-in and
   weekly email. On public pages it carries the word "Example".
2. **The ledger strip**: one surface, figures split by hairlines.
3. **Color means money.** Green and red appear only on signed money, P&L days and rule warnings.

## Public pages

- Show the product. `ProductShot` displays a real screen in the visitor's theme, with a separate phone
  capture so the text stays readable. The files are in `public/product`, taken with example trades.
- The shots and `src/lib/exampleReceipt.ts` show the same account. Update them together.
- One entrance only: the receipt prints when the landing page opens. Sections do not fade in.
- Say which plan a feature belongs to, next to the feature.

## Copy rules

- Sentence case everywhere: "Log trade", "Save changes", "Win rate".
- Say what it does in trader words: "Cost of mistakes", not "Psychological drag & leakage".
- No "AI-powered", "unlock", "elite", "command center", "telemetry", "hub", "supercharge".
- Numbers carry units and signs: `+$1,240.50`, `-$300.12`, `1.32R`, `58.0%`.
- Never invent social proof (user counts, testimonials, ratings).

## Slop checklist (reject in review)

- Gradient buttons, gradient text, blurred color blobs, glow shadows
- Icon in a tinted rounded square next to every heading or stat
- Semicircle gauges and donuts for a single percentage
- `animate-pulse` / `animate-ping` / `animate-bounce` on static content
- Uppercase, widely tracked micro labels on everything
- Title Case Buttons And Headings
- Small labels above headings, text joined with middle dots, arrows on buttons
- Shortcuts, settings or buttons that do nothing
- More than one primary button in a view
