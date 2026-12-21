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

- The mark is a "T" whose stem is a candlestick hanging from a price level. Source of truth: `public/logo.svg`; the React version is `src/components/ui/Logo.tsx` (keep the geometry identical).
- Default: white glyph on a brand-600 (`#0070db`) tile with 6/24 corner radius. On brand blue or photos, use `glyphOnly` in white; on plain light surfaces it may also run as a single ink or brand-blue glyph.
- Wordmark: "TradeTrackr" in Schibsted Grotesk semibold, letter-spacing -0.02em, gap of about 0.4× the mark size.
- Minimum size 16 px. Don't recolour the candle green or red, add gradients or shadows, or rotate the mark.
- Browser and home-screen icons live in `src/app/` (`icon.svg`, `favicon.ico`, `apple-icon.png`). Exports for ads and social are in `marketing/brand/`.
