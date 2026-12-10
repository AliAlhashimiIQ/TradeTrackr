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
| Gain | `gain-*`, `var(--gain)` | Positive money only |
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
- Page title: `text-[28px] leading-tight font-semibold`. Panel title: `text-[15px]`–`text-lg font-semibold`.
- Weights stop at 700. Do not use `font-black` or `font-extrabold` (both map to 700 anyway).

## Shape and depth

- Radius: controls 6px (`rounded-md`), surfaces 10px (`rounded-xl` / `var(--radius-surface)`). Max 16px.
- Shadows are quiet (`shadow-sm` on raised controls, `shadow-xl` for popovers only). No colored glows.
- Motion: 150–220ms, `ease-out` (`cubic-bezier(0.22,1,0.36,1)`). Nothing loops forever. Respect
  `prefers-reduced-motion`.

## Components

- Buttons: `.btn-primary` (one per view), `.btn-secondary`, `.btn-ghost`, `.btn-danger`. Heights 36–44px.
- Inputs: `.input`. Labels above fields, sentence case.
- **Ledger strip:** KPIs live in one `.card` split by hairlines (dashboard, trades, accounts), not in
  separate floating cards with icon tiles.
- Tables: hairline rows, right-aligned numbers, tabular figures, P&L colored text with a sign.
- Empty states: say what is missing and give one recommended next step.

## Signature moves

1. **Discipline receipt** (landing): an itemized receipt of what broken rules cost, with a torn edge.
2. **Ledger strip** (app): one surface, hairline-divided metrics.
3. **Color means money.** Green and red appear only on signed money, P&L days and rule warnings.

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
- More than one primary button in a view

## Logo

**Idea.** A "T" whose stem is a candlestick. The bar is the rule line (a drawdown limit, a trading plan); the candle's wick touches it and holds. Test the line, don't break it.

**Construction (48-unit grid).**
- Tile: 48 × 48, corner radius 12, brand-600 `#0070db`.
- Rule bar: x 10, y 8.25, 28 × 4.5, fully rounded.
- Wick: one stroke through the candle, 3.5 wide, from the bar to y 39.75, fully rounded.
- Candle body: 12 × 16.5, radius 2.5, starting 3.5 below the bar.
- Glyph bounding box is centred in the tile (8.25 top and bottom margin, 10 at the sides).

**Lockups.** Wordmark "TradeTrackr" in Schibsted Grotesk 600, tracking -0.02em, outlined in the SVG files. Mark height = 1.3 × font size; gap = 0.32 × mark height; the wordmark's cap height is centred on the mark. Without the tile, measure the gap from the glyph, not the empty tile.

**Clear space.** Keep the width of the candle body (a quarter of the mark) clear on every side.

**Minimum size.** Mark 16 px; horizontal lockup 20 px tall.

**Colour.**
- Default: white glyph on the brand-blue tile, on light or dark backgrounds.
- On brand blue or photos: white glyph without the tile.
- Single colour: ink `#0a0d12` glyph without the tile.
- Gain green and loss red never appear in the logo; they mean P&L.

**Don't.** Add gradients, glows or shadows; recolour the candle; rotate or skew the mark; put the tile mark on brand blue; rebuild the wordmark in another font.

**Files.**
- App: `src/app/icon.svg`, `favicon.ico`, `apple-icon.png`, `opengraph-image.png`, `twitter-image.png`; React: `src/components/ui/Logo.tsx`.
- Kit: `marketing/brand/svg/` (mark, glyph, app icon, lockups light/dark/mono, stacked) and `marketing/brand/png/` (512 icon, 1024 app icon, 1080 social avatar, 1200 × 630 link preview). `marketing/brand/build_logo.py` regenerates the SVGs.
