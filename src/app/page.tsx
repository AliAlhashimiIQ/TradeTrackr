'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Check, Minus, ChevronDown } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import Logo, { Wordmark } from '@/components/ui/Logo'

// ─── Example data (clearly labelled as an example in the UI) ────────────────
const RECEIPT_MISTAKES = [
  { label: 'Revenge trades', count: 4, cost: 2180 },
  { label: 'Moved stop loss', count: 3, cost: 1240 },
  { label: 'FOMO entries', count: 2, cost: 688 },
]

const PROP_FIRMS = ['FTMO', 'FundedNext', 'E8 Markets', 'The5%ers', 'Apex Trader Funding', 'Topstep', 'Funding Pips', 'MyFundedFX']

const usd = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 }).format(n)

export default function Home() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!loading && user) {
      router.push('/dashboard')
    }
  }, [user, loading, router])

  if (loading || !mounted) {
    return <div className="min-h-screen bg-[var(--background)]" aria-busy="true" />
  }

  if (user) return null

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] overflow-x-hidden">
      <SiteHeader />
      <main id="main-content">
        <Hero />
        <Compatibility />
        <Features />
        <HowItWorks />
        <SpreadsheetComparison />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  )
}

// ─── Header ──────────────────────────────────────────────────────────────────
function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-[var(--card-border)] bg-[var(--surface-overlay)] backdrop-blur">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
        <Link href="/" aria-label="TradeTrackr home">
          <Wordmark size={26} />
        </Link>
        <nav className="hidden md:flex items-center gap-8 text-sm text-[var(--fg-muted)]" aria-label="Site">
          <a href="#features" className="hover:text-[var(--foreground)] transition-colors">Features</a>
          <a href="#how-it-works" className="hover:text-[var(--foreground)] transition-colors">How it works</a>
          <a href="#faq" className="hover:text-[var(--foreground)] transition-colors">FAQ</a>
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/login" className="btn-ghost h-9 py-0 px-3">Sign in</Link>
          <Link href="/signup" className="btn-primary h-9 py-0">Start free</Link>
        </div>
      </div>
    </header>
  )
}

// ─── Hero ────────────────────────────────────────────────────────────────────
function Hero() {
  const reduce = useReducedMotion()
  const fade = (delay: number) => ({
    initial: reduce ? false : { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] as const },
  })

  return (
    <section className="relative">
      {/* Graphic device: faint ledger rules, fading out from the top. */}
      <div
        className="absolute inset-0 ledger-rule pointer-events-none"
        style={{ maskImage: 'linear-gradient(to bottom, black 0%, transparent 75%)', WebkitMaskImage: 'linear-gradient(to bottom, black 0%, transparent 75%)' }}
        aria-hidden="true"
      />
      <div className="relative max-w-6xl mx-auto px-5 sm:px-8 pt-16 sm:pt-24 pb-20 grid lg:grid-cols-[1.1fr_0.9fr] gap-14 lg:gap-16 items-center">
        <div>
          <motion.p {...fade(0)} className="eyebrow">Trading journal for funded and prop firm traders</motion.p>
          <motion.h1
            {...fade(0.05)}
            className="mt-4 text-[44px] leading-[1.02] sm:text-6xl lg:text-[68px] font-semibold tracking-[-0.035em] text-[var(--foreground)]"
          >
            Stop paying for the same mistake twice.
          </motion.h1>
          <motion.p {...fade(0.12)} className="mt-6 text-lg sm:text-xl leading-relaxed text-[var(--fg-muted)] max-w-xl">
            TradeTrackr imports your MetaTrader trades, flags every trade where you broke your own rules, and shows you what each habit costs in dollars. Fix the leak before it fails your next challenge.
          </motion.p>
          <motion.div {...fade(0.18)} className="mt-9 flex flex-col sm:flex-row gap-3">
            <Link href="/signup" className="btn-primary h-12 px-6 text-[15px]">
              Start free
              <ArrowRight className="w-4 h-4" strokeWidth={2.25} />
            </Link>
            <a href="#features" className="btn-secondary h-12 px-6 text-[15px]">
              See what it tracks
            </a>
          </motion.div>
          <motion.ul {...fade(0.24)} className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[var(--fg-subtle)]">
            {['Free plan, no credit card', 'MT4, MT5 and CSV import', 'Rules for 10 prop firms'].map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" strokeWidth={2.25} />
                {t}
              </li>
            ))}
          </motion.ul>
        </div>

        <DisciplineReceipt />
      </div>
    </section>
  )
}

/** Signature element: a month-end receipt that itemises what broken rules cost. */
function DisciplineReceipt() {
  const reduce = useReducedMotion()
  const total = RECEIPT_MISTAKES.reduce((s, m) => s + m.cost, 0)
  const net = 4342
  const planned = net + total
  const row = (i: number) => ({
    initial: reduce ? false : { opacity: 0 },
    animate: { opacity: 1 },
    transition: { duration: 0.3, delay: 0.35 + i * 0.12 },
  })

  return (
    <motion.figure
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
      className="relative mx-auto w-full max-w-[420px]"
      aria-label="Example discipline report"
    >
      <div className="relative rounded-t-xl border border-b-0 border-[var(--card-border)] bg-[var(--card-bg)] shadow-xl px-6 sm:px-7 pt-6 pb-8">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-[var(--fg-subtle)]">Discipline report</p>
            <p className="font-display text-lg font-semibold text-[var(--foreground)] mt-0.5">November</p>
          </div>
          <span className="text-[11px] font-medium text-[var(--fg-subtle)] border border-[var(--card-border)] rounded px-1.5 py-0.5">Example</span>
        </div>

        <dl className="mt-6 space-y-2.5 text-sm">
          <div className="flex justify-between"><dt className="text-[var(--fg-muted)]">Trades taken</dt><dd className="tabular-nums font-medium">46</dd></div>
          <div className="flex justify-between"><dt className="text-[var(--fg-muted)]">Net P&amp;L</dt><dd className="tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">+{usd(net)}</dd></div>
        </dl>

        <div className="my-5 border-t border-dashed border-[var(--border)]" />

        <p className="text-xs font-medium text-[var(--fg-subtle)] mb-3">Cost of broken rules</p>
        <ul className="space-y-2.5 text-sm">
          {RECEIPT_MISTAKES.map((m, i) => (
            <motion.li key={m.label} {...row(i)} className="flex items-baseline gap-2">
              <span className="text-[var(--foreground)]">{m.label}</span>
              <span className="text-[var(--fg-subtle)] tabular-nums">×{m.count}</span>
              <span className="flex-1 border-b border-dotted border-[var(--border)] translate-y-[-3px]" aria-hidden="true" />
              <span className="tabular-nums font-medium text-rose-600 dark:text-rose-400">−{usd(m.cost)}</span>
            </motion.li>
          ))}
        </ul>
        <motion.div {...row(3)} className="mt-3 flex justify-between text-sm">
          <span className="font-semibold">Total cost</span>
          <span className="tabular-nums font-semibold text-rose-600 dark:text-rose-400">−{usd(total)}</span>
        </motion.div>

        <div className="my-5 border-t border-dashed border-[var(--border)]" />

        <motion.div {...row(4)}>
          <p className="text-xs font-medium text-[var(--fg-subtle)]">If you had followed your plan</p>
          <p className="mt-1.5 text-[38px] leading-none font-semibold tabular-nums tracking-[-0.025em] text-[var(--foreground)]">
            +{usd(planned)}
          </p>
          <div className="mt-4 space-y-1.5" aria-hidden="true">
            <div className="h-1.5 rounded-full bg-[var(--surface-3)] overflow-hidden">
              <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${(net / planned) * 100}%` }} />
            </div>
            <div className="flex justify-between text-[11px] text-[var(--fg-subtle)]">
              <span>What you kept: {Math.round((net / planned) * 100)}%</span>
              <span>Left on the table</span>
            </div>
          </div>
        </motion.div>
      </div>
      {/* Torn receipt edge */}
      <svg className="block w-full h-3 text-[var(--card-bg)]" viewBox="0 0 420 12" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 0 H420 V4 L410 12 L400 4 L390 12 L380 4 L370 12 L360 4 L350 12 L340 4 L330 12 L320 4 L310 12 L300 4 L290 12 L280 4 L270 12 L260 4 L250 12 L240 4 L230 12 L220 4 L210 12 L200 4 L190 12 L180 4 L170 12 L160 4 L150 12 L140 4 L130 12 L120 4 L110 12 L100 4 L90 12 L80 4 L70 12 L60 4 L50 12 L40 4 L30 12 L20 4 L10 12 L0 4 Z" fill="currentColor" />
      </svg>
      <figcaption className="sr-only">
        Example: net profit of {usd(net)}, with {usd(total)} lost to revenge trades, moved stops and FOMO entries. Following the plan would have made {usd(planned)}.
      </figcaption>
    </motion.figure>
  )
}

// ─── Compatibility strip ─────────────────────────────────────────────────────
function Compatibility() {
  return (
    <section className="border-y border-[var(--card-border)] bg-[var(--surface-1)]" aria-label="Compatibility">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-6 flex flex-col md:flex-row md:items-center gap-3 md:gap-8">
        <p className="text-sm text-[var(--fg-subtle)] shrink-0">Prop firm rules preloaded for</p>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-[var(--fg-muted)]">
          {PROP_FIRMS.map((f) => <li key={f}>{f}</li>)}
          <li className="font-normal text-[var(--fg-subtle)]">and more</li>
        </ul>
      </div>
    </section>
  )
}

// ─── Features ────────────────────────────────────────────────────────────────
function Features() {
  return (
    <section id="features" className="scroll-mt-16 max-w-6xl mx-auto px-5 sm:px-8 py-24 sm:py-32">
      <div className="max-w-2xl">
        <p className="eyebrow">Features</p>
        <h2 className="mt-3 text-4xl sm:text-5xl font-semibold leading-[1.05] tracking-[-0.03em]">
          A journal that does the math you avoid.
        </h2>
        <p className="mt-5 text-lg text-[var(--fg-muted)] leading-relaxed">
          Most journals record what happened. TradeTrackr tells you what it cost and where your edge actually is.
        </p>
      </div>

      <div className="mt-20 space-y-24 sm:space-y-32">
        <FeatureRow
          title="Put a price on every bad habit"
          body="Tag trades with FOMO, revenge trading, a moved stop or oversizing. TradeTrackr totals the damage per habit, so you know which one to fix first instead of guessing."
          points={['Cost of mistakes, by habit', 'What-if equity curve without the bad trades', 'Emotion logged on every trade']}
          visual={<MistakeBars />}
        />
        <FeatureRow
          reverse
          title="Know your drawdown room before you click buy"
          body="Pick your firm and account size. Daily loss, max drawdown and profit target are tracked against your real balance, with a warning when you reach 70% of a limit."
          points={['Daily loss and trailing drawdown', 'Profit target progress', 'Rules for 10 prop firms']}
          visual={<PropRules />}
        />
        <FeatureRow
          title="See your month at a glance"
          body="A P&L calendar, equity curve and breakdowns by setup, session and symbol. Spot the Tuesday-afternoon losses and the setup that pays for everything else."
          points={['P&L calendar heatmap', 'Win rate by setup, session and symbol', 'Sharpe, Sortino and expectancy']}
          visual={<MiniHeatmap />}
        />
        <FeatureRow
          reverse
          title="Replay the chart, not just the numbers"
          body="Step through price bar by bar and place simulated orders to test a setup before you risk money on it. Every backtest session is saved next to your live trades."
          points={['Candlestick replay with simulated fills', 'Saved backtest sessions', 'Playbook of your rules per setup']}
          visual={<ReplayCandles />}
        />
      </div>
    </section>
  )
}

function FeatureRow({ title, body, points, visual, reverse = false }: {
  title: string
  body: string
  points: string[]
  visual: React.ReactNode
  reverse?: boolean
}) {
  return (
    <div className="grid lg:grid-cols-2 gap-10 lg:gap-20 items-center">
      <div className={reverse ? 'lg:order-2' : ''}>
        <h3 className="font-display text-2xl sm:text-[32px] font-semibold leading-tight tracking-[-0.025em]">{title}</h3>
        <p className="mt-4 text-[17px] leading-relaxed text-[var(--fg-muted)]">{body}</p>
        <ul className="mt-6 space-y-2.5">
          {points.map((p) => (
            <li key={p} className="flex items-start gap-2.5 text-[15px] text-[var(--foreground)]">
              <Check className="w-4 h-4 mt-1 shrink-0 text-brand-600 dark:text-brand-400" strokeWidth={2.25} />
              {p}
            </li>
          ))}
        </ul>
      </div>
      <div className={reverse ? 'lg:order-1' : ''}>
        <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] p-6 sm:p-8 shadow-lg" aria-hidden="true">
          {visual}
        </div>
      </div>
    </div>
  )
}

function VisualHeader({ title, meta }: { title: string; meta: string }) {
  return (
    <div className="flex items-baseline justify-between mb-6">
      <p className="text-sm font-semibold">{title}</p>
      <p className="text-xs text-[var(--fg-subtle)]">{meta}</p>
    </div>
  )
}

function MistakeBars() {
  const rows = [
    { label: 'Revenge trading', cost: 2180, n: 4 },
    { label: 'Moved stop loss', cost: 1240, n: 3 },
    { label: 'FOMO entry', cost: 688, n: 2 },
    { label: 'Oversized position', cost: 310, n: 1 },
  ]
  const max = rows[0].cost
  return (
    <>
      <VisualHeader title="Cost of mistakes" meta="Last 30 days" />
      <ul className="space-y-5">
        {rows.map((r) => (
          <li key={r.label}>
            <div className="flex justify-between text-sm">
              <span>{r.label} <span className="text-[var(--fg-subtle)] tabular-nums">· {r.n} trades</span></span>
              <span className="tabular-nums font-medium text-rose-600 dark:text-rose-400">−{usd(r.cost)}</span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-[var(--surface-3)] overflow-hidden">
              <div className="h-full rounded-full bg-rose-500/80" style={{ width: `${(r.cost / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-6 pt-5 border-t border-[var(--card-border)] text-sm text-[var(--fg-muted)]">
        Fix one habit: <span className="font-semibold text-[var(--foreground)]">stop trading after two losses</span> saves {usd(2180)}.
      </p>
    </>
  )
}

function PropRules() {
  const rules = [
    { label: 'Daily loss limit', used: 3100, limit: 5000, tone: 'bg-amber-500', note: 'Warning at 70%' },
    { label: 'Max drawdown', used: 3150, limit: 10000, tone: 'bg-[var(--fg-muted)]', note: '' },
    { label: 'Profit target', used: 7420, limit: 10000, tone: 'bg-emerald-500', note: '' },
  ]
  return (
    <>
      <VisualHeader title="FTMO Challenge · $100,000" meta="Phase 1" />
      <ul className="space-y-6">
        {rules.map((r) => {
          const pct = Math.round((r.used / r.limit) * 100)
          return (
            <li key={r.label}>
              <div className="flex justify-between text-sm">
                <span>{r.label}</span>
                <span className="tabular-nums text-[var(--fg-muted)]">
                  <span className="font-medium text-[var(--foreground)]">{usd(r.used).replace('.00', '')}</span> of {usd(r.limit).replace('.00', '')}
                </span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-[var(--surface-3)] overflow-hidden">
                <div className={`h-full rounded-full ${r.tone}`} style={{ width: `${pct}%` }} />
              </div>
              <div className="mt-1.5 flex justify-between text-xs text-[var(--fg-subtle)]">
                <span>{pct}% used</span>
                {r.note && <span className="text-amber-700 dark:text-amber-400">{r.note}</span>}
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}

function MiniHeatmap() {
  // Deterministic example month: positive = profit, negative = loss, 0 = no trade.
  const days = [
    0, 320, -140, 510, 220, 0, 0,
    180, -420, 260, 640, -90, 0, 0,
    410, 150, -230, 380, 90, 0, 0,
    -310, 560, 240, -60, 720, 0, 0,
    290, 130, 0, 0, 0, 0, 0,
  ]
  const max = 720
  return (
    <>
      <VisualHeader title="October" meta="+$4,736 · 17 green days" />
      <div className="grid grid-cols-7 gap-1.5 max-w-[340px] mx-auto">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <div key={i} className="text-center text-[11px] text-[var(--fg-subtle)] pb-1">{d}</div>
        ))}
        {days.map((v, i) => (
          <div
            key={i}
            className={`aspect-square rounded-[5px] ${v === 0 ? 'bg-[var(--surface-2)]' : ''}`}
            style={v === 0 ? undefined : {
              backgroundColor: `color-mix(in srgb, var(${v > 0 ? '--gain' : '--loss'}) ${18 + (Math.abs(v) / max) * 52}%, transparent)`,
            }}
          />
        ))}
      </div>
    </>
  )
}

function ReplayCandles() {
  const candles = [
    [40, 62, 36, 58], [58, 66, 50, 52], [52, 56, 40, 44], [44, 50, 34, 48], [48, 70, 46, 68],
    [68, 74, 60, 62], [62, 64, 48, 50], [50, 58, 46, 56], [56, 80, 54, 78], [78, 86, 72, 84],
    [84, 88, 70, 72], [72, 76, 64, 74],
  ]
  const toY = (v: number) => 120 - v
  return (
    <>
      <VisualHeader title="XAUUSD · 15m replay" meta="Bar 112 of 480" />
      <svg viewBox="0 0 300 110" className="w-full h-auto">
        <line x1="0" x2="300" y1={toY(46)} y2={toY(46)} stroke="var(--loss)" strokeDasharray="4 4" strokeWidth="1" opacity="0.7" />
        <line x1="0" x2="300" y1={toY(84)} y2={toY(84)} stroke="var(--gain)" strokeDasharray="4 4" strokeWidth="1" opacity="0.7" />
        {candles.map(([o, h, l, c], i) => {
          const x = 14 + i * 23
          const up = c >= o
          const color = up ? 'var(--gain)' : 'var(--loss)'
          return (
            <g key={i}>
              <line x1={x} x2={x} y1={toY(h)} y2={toY(l)} stroke={color} strokeWidth="1.5" />
              <rect x={x - 5} y={toY(Math.max(o, c))} width="10" height={Math.max(2, Math.abs(c - o))} fill={color} rx="1" />
            </g>
          )
        })}
      </svg>
      <div className="mt-5 flex gap-2 text-xs">
        <span className="px-2 py-1 rounded border border-[var(--card-border)] text-[var(--fg-muted)]">Stop 2,618.4</span>
        <span className="px-2 py-1 rounded border border-[var(--card-border)] text-[var(--fg-muted)]">Target 2,671.0</span>
        <span className="ml-auto px-2 py-1 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-medium">+2.4R simulated</span>
      </div>
    </>
  )
}

// ─── How it works ────────────────────────────────────────────────────────────
function HowItWorks() {
  const steps = [
    { title: 'Import your trades', body: 'Upload an MT5 report or a CSV from your broker, or log trades by hand. Your history lands in one place.' },
    { title: 'Tag what went wrong', body: 'Mark the trades where you broke a rule and how you felt. It takes a few seconds per trade.' },
    { title: 'Fix the expensive habit', body: 'See which mistake costs you most, set one rule to tighten, and watch the number shrink week by week.' },
  ]
  return (
    <section id="how-it-works" className="scroll-mt-16 border-y border-[var(--card-border)] bg-[var(--surface-1)]">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-24">
        <p className="eyebrow">How it works</p>
        <h2 className="mt-3 text-4xl sm:text-5xl font-semibold tracking-[-0.03em] max-w-2xl leading-[1.05]">
          Three steps, every week.
        </h2>
        <ol className="mt-14 grid md:grid-cols-3 gap-px bg-[var(--card-border)] border border-[var(--card-border)] rounded-xl overflow-hidden">
          {steps.map((s, i) => (
            <li key={s.title} className="bg-[var(--card-bg)] p-7 sm:p-8">
              <span className="font-display text-sm font-semibold text-brand-600 dark:text-brand-400 tabular-nums">Step {i + 1}</span>
              <h3 className="mt-3 text-xl font-semibold">{s.title}</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-[var(--fg-muted)]">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

// ─── Comparison ──────────────────────────────────────────────────────────────
function SpreadsheetComparison() {
  const rows: { label: string; sheet: string | boolean; tt: string | boolean }[] = [
    { label: 'P&L, win rate and profit factor', sheet: 'Formulas you maintain', tt: true },
    { label: 'Import from MT4 / MT5 reports', sheet: false, tt: true },
    { label: 'Dollar cost of each mistake', sheet: false, tt: true },
    { label: 'Prop firm drawdown tracking', sheet: 'Manual', tt: true },
    { label: 'P&L calendar and equity curve', sheet: 'Build it yourself', tt: true },
    { label: 'Screenshots and notes per trade', sheet: false, tt: true },
  ]
  const cell = (v: string | boolean) =>
    v === true ? <Check className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mx-auto" strokeWidth={2.25} aria-label="Yes" />
      : v === false ? <Minus className="w-5 h-5 text-[var(--fg-subtle)] mx-auto" aria-label="No" />
      : <span className="text-sm text-[var(--fg-subtle)]">{v}</span>

  return (
    <section className="max-w-6xl mx-auto px-5 sm:px-8 py-24 sm:py-32 grid lg:grid-cols-[0.9fr_1.1fr] gap-12 lg:gap-16 items-start">
      <div>
        <p className="eyebrow">Still using a spreadsheet?</p>
        <h2 className="mt-3 text-4xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.05]">
          Review trades, not formulas.
        </h2>
        <p className="mt-5 text-lg text-[var(--fg-muted)] leading-relaxed">
          A spreadsheet can store trades. It will not tell you that your moved stops cost more than your losing setups.
        </p>
      </div>
      <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] overflow-hidden">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-[var(--card-border)]">
              <th scope="col" className="px-5 py-4 text-sm font-medium text-[var(--fg-subtle)]"><span className="sr-only">Feature</span></th>
              <th scope="col" className="px-4 py-4 text-sm font-medium text-[var(--fg-subtle)] text-center w-[28%]">Spreadsheet</th>
              <th scope="col" className="px-4 py-4 text-sm font-semibold text-[var(--foreground)] text-center w-[24%]">
                <span className="inline-flex items-center gap-1.5"><Logo size={16} /> TradeTrackr</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--card-border)]">
            {rows.map((r) => (
              <tr key={r.label}>
                <th scope="row" className="px-5 py-4 text-[15px] font-normal text-[var(--foreground)]">{r.label}</th>
                <td className="px-4 py-4 text-center">{cell(r.sheet)}</td>
                <td className="px-4 py-4 text-center bg-brand-500/[0.04]">{cell(r.tt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

// ─── FAQ ─────────────────────────────────────────────────────────────────────
function Faq() {
  const faqs = [
    {
      q: 'Is there a free plan?',
      a: 'Yes. The free plan includes up to 25 manually logged trades a month, the core metrics and the P&L calendar. No credit card is needed to start. Upgrade when you want imports and unlimited trades.',
    },
    {
      q: 'Which platforms can I import from?',
      a: 'MetaTrader 5 detailed HTML reports, MetaTrader 4 and 5 statements, and CSV exports from most brokers. You can also log trades by hand.',
    },
    {
      q: 'Which prop firms are supported?',
      a: 'Rules are preloaded for FTMO, E8 Markets, FundedNext, The5%ers, Apex Trader Funding, Topstep, Goat Funded, Funding Pips, MyFundedFX and True Forex Funds.',
    },
    {
      q: 'Is my trading account login safe?',
      a: 'If you connect a trading account, the password is encrypted before it is stored, and broker requests run on our servers, never in your browser. Your journal data is private to your account.',
    },
    {
      q: 'Does it work on my phone?',
      a: 'Yes. TradeTrackr runs in any modern browser on desktop, tablet and phone, so you can log a trade the moment you close it.',
    },
  ]
  return (
    <section id="faq" className="scroll-mt-16 border-t border-[var(--card-border)]">
      <div className="max-w-3xl mx-auto px-5 sm:px-8 py-24">
        <h2 className="text-4xl font-semibold tracking-[-0.03em]">Questions traders ask</h2>
        <div className="mt-10 divide-y divide-[var(--card-border)] border-y border-[var(--card-border)]">
          {faqs.map((f) => (
            <details key={f.q} className="group py-5">
              <summary className="flex items-center justify-between gap-6 cursor-pointer list-none text-[17px] font-medium text-[var(--foreground)] [&::-webkit-details-marker]:hidden">
                {f.q}
                <ChevronDown className="w-5 h-5 text-[var(--fg-subtle)] shrink-0 transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <p className="mt-3 text-[15px] leading-relaxed text-[var(--fg-muted)] pr-10">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

// ─── Final CTA ───────────────────────────────────────────────────────────────
function FinalCta() {
  return (
    <section className="px-5 sm:px-8 pb-24">
      <div className="max-w-6xl mx-auto rounded-2xl bg-ink-950 dark:bg-[var(--surface-2)] dark:border dark:border-[var(--card-border)] px-6 sm:px-14 py-16 sm:py-20 grid lg:grid-cols-[1fr_auto] gap-10 items-end">
        <div>
          <h2 className="text-4xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.05] !text-white max-w-2xl">
            Find your most expensive habit this week.
          </h2>
          <p className="mt-5 text-lg !text-ink-300 max-w-xl leading-relaxed">
            Import last month&apos;s trades and see what your mistakes cost. Free to start, no credit card.
          </p>
        </div>
        <Link href="/signup" className="btn-primary h-12 px-7 text-[15px] w-full sm:w-auto">
          Start free
          <ArrowRight className="w-4 h-4" strokeWidth={2.25} />
        </Link>
      </div>
    </section>
  )
}

// ─── Footer ──────────────────────────────────────────────────────────────────
function SiteFooter() {
  return (
    <footer className="border-t border-[var(--card-border)]">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10 flex flex-col sm:flex-row gap-6 sm:items-center justify-between">
        <div className="flex items-center gap-4">
          <Wordmark size={22} />
          <span className="text-sm text-[var(--fg-subtle)]">© {new Date().getFullYear()}</span>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-[var(--fg-muted)]" aria-label="Footer">
          <a href="#features" className="hover:text-[var(--foreground)]">Features</a>
          <a href="#faq" className="hover:text-[var(--foreground)]">FAQ</a>
          <Link href="/login" className="hover:text-[var(--foreground)]">Sign in</Link>
          <Link href="/signup" className="hover:text-[var(--foreground)]">Create account</Link>
          <Link href="/terms" className="hover:text-[var(--foreground)]">Terms</Link>
          <Link href="/privacy" className="hover:text-[var(--foreground)]">Privacy</Link>
        </nav>
      </div>
      <p className="max-w-6xl mx-auto px-5 sm:px-8 pb-10 text-xs leading-relaxed text-[var(--fg-subtle)]">
        TradeTrackr is a journaling and analytics tool. It does not provide financial advice. Trading involves substantial risk of loss. Prop firm names are trademarks of their owners and are used only to describe compatibility.
      </p>
    </footer>
  )
}
