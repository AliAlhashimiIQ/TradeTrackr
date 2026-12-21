import React from 'react'
import Link from 'next/link'
import { Check, ChevronDown, Minus } from 'lucide-react'
import { PricingCards } from '@/components/billing/PricingCards'
import MistakeReceipt from '@/components/dashboard/MistakeReceipt'
import ProductShot from '@/components/marketing/ProductShot'
import RedirectSignedIn from '@/components/marketing/RedirectSignedIn'
import { SiteFooter, SiteHeader } from '@/components/marketing/SiteChrome'
import { EXAMPLE_RECEIPT } from '@/lib/exampleReceipt'
import { PLANS, TRIAL_DAYS } from '@/lib/plans'
import { PROP_FIRMS } from '@/lib/propFirms'

// True Forex Funds has closed. People with old accounts can still pick it in the app.
const FIRMS = PROP_FIRMS.filter(firm => firm.id !== 'true_forex').map(firm => firm.name)

const WRAP = 'mx-auto max-w-[1200px] px-5 sm:px-8'
const H2 = '[text-wrap:balance] text-[34px] font-semibold leading-[1.08] tracking-[-0.03em] sm:text-[44px]'

export default function Home() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-[var(--background)] text-[var(--foreground)]">
      <RedirectSignedIn />
      <SiteHeader />
      <main id="main-content">
        <Hero />
        <PropFirms />
        <Features />
        <OnYourPhone />
        <HowItWorks />
        <SpreadsheetComparison />
        <PricingSection />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  )
}

function Hero() {
  return (
    <section>
      <div className={`${WRAP} grid items-center gap-12 pb-14 pt-14 sm:pt-20 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-20 lg:pb-20`}>
        <div>
          <h1 className="[text-wrap:balance] text-[44px] font-semibold leading-[1.02] tracking-[-0.035em] sm:text-6xl lg:text-[72px]">
            Stop paying for the same mistake twice.
          </h1>
          <p className="mt-6 max-w-[54ch] text-lg leading-relaxed text-[var(--fg-muted)]">
            TradeTrackr is a trading journal for funded and prop firm traders. Bring in your trades, mark the ones where you broke a rule, and see what each habit costs you in dollars.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link href="/signup" className="btn-primary h-12 px-6 text-[15px]">Start free</Link>
            <a href="#features" className="btn-secondary h-12 px-6 text-[15px]">See the app</a>
          </div>
          <p className="mt-5 text-sm text-[var(--fg-subtle)]">Free for {PLANS.free.tradesPerMonth} trades a month. No credit card needed.</p>
        </div>
        <MistakeReceipt cost={EXAMPLE_RECEIPT} period="last 30 days" example className="receipt-print mx-auto w-full max-w-[400px]" />
      </div>

      <figure className={`${WRAP} hidden pb-20 sm:block`}>
        <div className="overflow-hidden rounded-xl border border-[var(--card-border)] shadow-xl">
          <ProductShot name="dashboard" size={{ width: 2800, height: 1760 }} sizes="(min-width: 1200px) 1136px, 100vw" alt="The TradeTrackr dashboard: net profit for the last 30 days, the cost of each mistake, win rate and progress on a prop firm challenge." />
        </div>
        <figcaption className="mt-4 text-[13px] text-[var(--fg-subtle)]">The dashboard. All screens on this page are from the app, filled with example trades.</figcaption>
      </figure>
    </section>
  )
}

function PropFirms() {
  return (
    <section className="border-y border-[var(--card-border)] bg-[var(--surface-1)]" aria-label="Prop firms">
      <div className={`${WRAP} flex flex-col gap-3 py-6 lg:flex-row lg:items-baseline lg:gap-8`}>
        <p className="shrink-0 text-sm text-[var(--fg-subtle)]">Challenge rules built in for</p>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-[var(--fg-muted)]">
          {FIRMS.map(name => <li key={name}>{name}</li>)}
        </ul>
      </div>
    </section>
  )
}

const FEATURES = [
  {
    title: 'See the month you could have had',
    body: 'Take out revenge trades, moved stops or anything else you tagged, and the chart redraws your account without them. It is the quickest way to pick the one habit to fix first.',
    plan: 'The cost of each mistake is on every plan. The what-if chart is on Prop.',
    shot: { name: 'whatif', size: { width: 1904, height: 1090 }, phoneSize: { width: 716, height: 1285 }, alt: 'What-if chart: net profit of $1,750 as it happened, and $5,018 without the trades that broke a rule.' },
  },
  {
    title: 'Know how much you can lose today',
    body: 'Pick your firm and account size. You see your profit target, what is left of the daily loss limit and what is left before the account is gone. You can also try a challenge with your own win rate before you pay for one.',
    plan: 'On the Prop plan.',
    shot: { name: 'prop', size: { width: 1904, height: 648 }, phoneSize: { width: 716, height: 911 }, alt: 'Progress on an FTMO 100K challenge: profit target, loss today and total loss, each against its limit.' },
  },
  {
    title: 'Find the days that hurt you',
    body: 'Every day shows its result and how many trades you took. Open one to see the trades and what you wrote that evening. Bad Fridays and overtrading are easy to spot from here.',
    plan: 'On every plan.',
    shot: { name: 'calendar', size: { width: 1904, height: 1184 }, phoneSize: { width: 716, height: 1088 }, alt: 'Monthly calendar with the profit or loss and the number of trades on each day, and a total for each week.' },
  },
  {
    title: 'Practise on the past',
    body: 'Go back to any day the price feed covers and step through it one candle at a time. Place orders with a stop and a target, and find out in an evening if a setup works.',
    plan: 'On the Prop plan.',
    shot: { name: 'replay', size: { width: 1904, height: 1168 }, phoneSize: { width: 716, height: 1023 }, alt: 'Chart replay of EURUSD on 15-minute candles with an open trade, its stop and its target.' },
  },
]

function Features() {
  return (
    <section id="features" className={`${WRAP} scroll-mt-16 pb-8 pt-20 sm:pt-28`}>
      <h2 className={`${H2} max-w-[16ch]`}>A journal that does the math you avoid.</h2>
      <div className="mt-12 sm:mt-16">
        {FEATURES.map(feature => (
          <article key={feature.title} className="grid gap-8 border-t border-[var(--card-border)] py-12 sm:py-16 lg:grid-cols-[270px_minmax(0,1fr)] lg:gap-14">
            <div>
              <h3 className="text-[24px] [text-wrap:balance] font-semibold leading-[1.15] tracking-[-0.02em]">{feature.title}</h3>
              <p className="mt-4 max-w-[60ch] text-[15px] leading-relaxed text-[var(--fg-muted)]">{feature.body}</p>
              <p className="mt-4 max-w-[60ch] text-[13px] leading-relaxed text-[var(--fg-subtle)]">{feature.plan}</p>
            </div>
            <div className="mx-auto w-full max-w-[400px] sm:max-w-none"><ProductShot {...feature.shot} className="rounded-[10px]" /></div>
          </article>
        ))}
      </div>
    </section>
  )
}

function OnYourPhone() {
  const phone = { width: 780, height: 1688 }
  const frame = 'w-[46%] max-w-[260px] shrink-0 overflow-hidden rounded-[22px] border-[5px] border-ink-900 dark:border-[var(--surface-3)] sm:rounded-[32px] sm:border-[7px]'
  return (
    <section className="overflow-hidden border-t border-[var(--card-border)] bg-[var(--surface-1)]">
      <div className={`${WRAP} grid items-center gap-12 pt-16 sm:pt-20 lg:grid-cols-2 lg:gap-16`}>
        <div className="max-w-[46ch] lg:pb-20">
          <h2 className={H2}>Log it before you forget why.</h2>
          <p className="mt-5 text-[17px] leading-relaxed text-[var(--fg-muted)]">
            Type the symbol, the prices and the size, and the result is worked out for you. Then mark how you felt and what went wrong. It all works on your phone, in the browser, with nothing to install.
          </p>
        </div>
        <div className="-mb-24 flex justify-center gap-4 sm:-mb-40 sm:gap-8">
          <div className={frame}><ProductShot name="phone-log" size={phone} sizes="260px" alt="Logging a EURUSD trade on a phone. The result, +$150, is worked out from the prices." /></div>
          <div className={`${frame} mt-10 sm:mt-16`}><ProductShot name="phone-dashboard" size={phone} sizes="260px" alt="The dashboard on a phone, with net profit for the last 30 days." /></div>
        </div>
      </div>
    </section>
  )
}

function HowItWorks() {
  const steps = [
    { title: 'Bring in your trades', body: 'Upload a MetaTrader report or a CSV, or type them in. Trades you already have are skipped.' },
    { title: 'Mark what went wrong', body: 'Tag the trades where you broke a rule and how you felt. It takes a few seconds for each one.' },
    { title: 'Fix the expensive habit', body: 'Start with the biggest line on the receipt. Next week, check whether it got smaller.' },
  ]
  return (
    <section id="how-it-works" className="scroll-mt-16 border-t border-[var(--card-border)]">
      <div className={`${WRAP} py-20 sm:py-28`}>
        <h2 className={H2}>Three steps, every week.</h2>
        <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-12">
          {steps.map((step, i) => (
            <li key={step.title} className="border-t-2 border-[var(--foreground)] pt-5">
              <h3 className="text-lg font-semibold tracking-[-0.01em]"><span className="tabular-nums">{i + 1}.</span> {step.title}</h3>
              <p className="mt-2.5 text-[15px] leading-relaxed text-[var(--fg-muted)]">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function SpreadsheetComparison() {
  const rows: { label: string; sheet: string | false }[] = [
    { label: 'Win rate and profit factor', sheet: 'Formulas you keep up' },
    { label: 'Import from MT4 and MT5 reports', sheet: 'Copy and paste' },
    { label: 'What each mistake costs', sheet: false },
    { label: 'Prop firm loss limits', sheet: 'By hand' },
    { label: 'Calendar and balance chart', sheet: 'Build it yourself' },
    { label: 'Screenshots and notes on each trade', sheet: false },
  ]
  return (
    <section className="border-t border-[var(--card-border)]">
      <div className={`${WRAP} grid items-start gap-10 py-20 sm:py-28 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)] lg:gap-16`}>
        <div>
          <h2 className={H2}>Review trades, not formulas.</h2>
          <p className="mt-5 max-w-[46ch] text-[17px] leading-relaxed text-[var(--fg-muted)]">
            A spreadsheet can hold your trades. It won&apos;t tell you that moving your stop costs more than your worst setup.
          </p>
        </div>
        <div className="panel overflow-hidden">
          <table className="w-full text-left text-[14px]">
            <thead>
              <tr className="border-b border-[var(--card-border)] text-[13px]">
                <th scope="col" className="px-4 py-3.5 sm:px-5"><span className="sr-only">What you need</span></th>
                <th scope="col" className="px-2 py-3.5 font-medium text-[var(--fg-subtle)] sm:px-4">Spreadsheet</th>
                <th scope="col" className="px-3 py-3.5 text-center font-semibold sm:px-5">TradeTrackr</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--hairline)]">
              {rows.map(row => (
                <tr key={row.label}>
                  <th scope="row" className="px-4 py-3.5 font-normal sm:px-5">{row.label}</th>
                  <td className="px-2 py-3.5 text-[var(--fg-muted)] sm:px-4">{row.sheet || <Minus className="h-4 w-4 text-[var(--fg-subtle)]" aria-label="No" />}</td>
                  <td className="px-3 py-3.5 sm:px-5"><Check className="mx-auto h-4 w-4 text-gain-700 dark:text-gain-400" strokeWidth={2.5} aria-label="Yes" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}

function PricingSection() {
  return (
    <section id="pricing" className="scroll-mt-16 border-t border-[var(--card-border)] bg-[var(--surface-1)]">
      <div className={`${WRAP} py-20 sm:py-28`}>
        <h2 className={H2}>Cheaper than one revenge trade.</h2>
        <p className="mb-10 mt-5 max-w-[54ch] text-[17px] leading-relaxed text-[var(--fg-muted)]">
          Start on Free. Move up when you want imports, unlimited trades or the prop firm tools.
        </p>
        <PricingCards mode="public" />
      </div>
    </section>
  )
}

function Faq() {
  const faqs = [
    {
      q: 'Is there a free plan?',
      a: `Yes. The free plan covers ${PLANS.free.tradesPerMonth} trades a month that you type in, the calendar, the core numbers and the cost of each mistake. You don't need a credit card. Upgrade when you want imports and unlimited trades.`,
    },
    {
      q: 'Which platforms can I import from?',
      a: 'MetaTrader 4 and 5 reports, and CSV files from cTrader, Tradovate, NinjaTrader and most other platforms. If a column has an unusual name, you can match it yourself. Imports are part of Pro and Prop.',
    },
    {
      q: 'Which prop firms are supported?',
      a: `Rules are built in for ${FIRMS.slice(0, -1).join(', ')} and ${FIRMS[FIRMS.length - 1]}. Firms change their rules, so check the numbers against your own contract.`,
    },
    {
      q: 'Is my trading account login safe?',
      a: 'You never have to give us one: a report file is enough. If you do connect an account, the password is encrypted before it is stored, and requests to your broker run on our servers, not in your browser.',
    },
    {
      q: 'Does it work on my phone?',
      a: 'Yes. It runs in any modern browser on a computer, tablet or phone, so you can log a trade as soon as you close it.',
    },
  ]
  return (
    <section id="faq" className="scroll-mt-16 border-t border-[var(--card-border)]">
      <div className={`${WRAP} grid gap-10 py-20 sm:py-28 lg:grid-cols-[minmax(0,0.6fr)_minmax(0,1fr)] lg:gap-16`}>
        <h2 className={H2}>Questions traders ask</h2>
        <div className="divide-y divide-[var(--card-border)] border-y border-[var(--card-border)]">
          {faqs.map(f => (
            <details key={f.q} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-[17px] font-medium [&::-webkit-details-marker]:hidden">
                {f.q}
                <ChevronDown className="h-5 w-5 shrink-0 text-[var(--fg-subtle)] transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="max-w-[64ch] pb-6 text-[15px] leading-relaxed text-[var(--fg-muted)]">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

function FinalCta() {
  return (
    <section className="bg-ink-950 dark:border-t dark:border-[var(--card-border)] dark:bg-[var(--surface-1)]">
      <div className={`${WRAP} py-20 sm:py-24`}>
        <h2 className={`${H2} max-w-[18ch] !text-white`}>Find your most expensive habit this week.</h2>
        <p className="mt-5 max-w-[54ch] text-[17px] leading-relaxed !text-ink-300">
          Start on the Free plan with no card, or import last month&apos;s trades on a {TRIAL_DAYS}-day free trial.
        </p>
        <Link href="/signup" className="btn-primary mt-9 h-12 w-full px-7 text-[15px] sm:w-auto">Start free</Link>
      </div>
    </section>
  )
}
