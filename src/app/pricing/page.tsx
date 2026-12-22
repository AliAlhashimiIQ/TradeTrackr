import type { Metadata } from 'next'
import Link from 'next/link'
import { Check, Minus } from 'lucide-react'
import { SiteHeader, SiteFooter } from '@/components/marketing/SiteChrome'
import { PricingCards } from '@/components/billing/PricingCards'
import { PLANS, TRIAL_DAYS } from '@/lib/plans'
import { SUPPORT_EMAIL } from '@/lib/site'

export const metadata: Metadata = {
  title: 'Pricing | TradeTrackr',
  description: `Free for up to ${PLANS.free.tradesPerMonth} trades a month. Pro from $${PLANS.pro.monthly} a month and Prop from $${PLANS.prop.monthly} a month, each with a ${TRIAL_DAYS}-day free trial.`,
  alternates: { canonical: '/pricing' },
}

type Row = { label: string; free: string | boolean; pro: string | boolean; prop: string | boolean }

const ROWS: Row[] = [
  { label: 'Trades per month', free: String(PLANS.free.tradesPerMonth), pro: 'Unlimited', prop: 'Unlimited' },
  { label: 'Trading accounts', free: String(PLANS.free.accounts), pro: String(PLANS.pro.accounts), prop: 'Unlimited' },
  { label: 'Journal, tags, mistakes and emotions', free: true, pro: true, prop: true },
  { label: 'What each mistake costs you', free: true, pro: true, prop: true },
  { label: 'P&L calendar and core stats', free: true, pro: true, prop: true },
  { label: 'Export your data', free: true, pro: true, prop: true },
  { label: 'MT4, MT5 and CSV import', free: false, pro: true, prop: true },
  { label: 'Broker account sync', free: false, pro: true, prop: true },
  { label: 'Sharpe, Sortino and drawdown stats', free: false, pro: true, prop: true },
  { label: 'Prop firm drawdown and daily loss tracking', free: false, pro: false, prop: true },
  { label: 'What-if chart: your account without the mistakes', free: false, pro: false, prop: true },
  { label: 'AI coach', free: false, pro: false, prop: true },
  { label: 'Chart replay on past prices', free: false, pro: false, prop: true },
]

function Cell({ value }: { value: string | boolean }) {
  if (value === true) return <Check aria-label="Included" className="mx-auto h-4 w-4 text-gain-700 dark:text-gain-400" strokeWidth={2.5} />
  if (value === false) return <Minus aria-label="Not included" className="mx-auto h-4 w-4 text-[var(--fg-subtle)]" />
  return <span className="tabular-nums">{value}</span>
}

const FAQ = [
  {
    q: 'How does the free trial work?',
    a: `Pro and Prop start with a ${TRIAL_DAYS}-day free trial. You add a card at the start and are charged only if you keep the plan after the trial. Cancel before it ends and you pay nothing.`,
  },
  {
    q: 'Can I cancel any time?',
    a: 'Yes. Open Settings, then Plan and billing, then Manage billing. You keep your plan until the end of the period you paid for, then move to Free. Your trades stay in your account.',
  },
  {
    q: 'What happens to my trades if I downgrade?',
    a: `Nothing is deleted. On Free you can still see and export everything, and add up to ${PLANS.free.tradesPerMonth} new trades a month.`,
  },
  {
    q: 'Do you offer refunds?',
    a: 'If you are charged and it is not working for you, email us within 14 days of the charge and we will refund it. The details are in the refund policy.',
  },
  {
    q: 'Which payment methods do you accept?',
    a: 'All major cards, plus Apple Pay and Google Pay where available. Payments are processed by Stripe; we never see or store your card number.',
  },
]

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <SiteHeader />
      <main id="main-content">
        <section className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-16 sm:pt-24 pb-16">
          <div className="max-w-2xl mb-10">
            <h1 className="text-4xl sm:text-5xl font-semibold tracking-[-0.03em]">Pricing</h1>
            <p className="mt-4 text-lg text-[var(--fg-muted)] leading-relaxed">
              Start free. Upgrade when you want imports, unlimited trades or the prop firm tools.
            </p>
          </div>
          <PricingCards mode="public" />
        </section>

        <section className="max-w-[1200px] mx-auto px-5 sm:px-8 pb-20" aria-labelledby="compare">
          <h2 id="compare" className="text-2xl font-semibold tracking-tight mb-6">Compare plans</h2>
          <div className="overflow-x-auto rounded-[10px] border border-[var(--card-border)] bg-[var(--card-bg)]">
            <table className="w-full text-[13px] sm:text-[14px]">
              <thead className="bg-[var(--surface-2)] text-left">
                <tr>
                  <th scope="col" className="px-3 sm:px-4 py-3 font-medium text-[var(--fg-muted)]">Feature</th>
                  <th scope="col" className="px-1 sm:px-4 py-3 font-semibold w-[68px] sm:w-32 text-center">Free</th>
                  <th scope="col" className="px-1 sm:px-4 py-3 font-semibold w-[68px] sm:w-32 text-center">Pro</th>
                  <th scope="col" className="px-1 sm:px-4 py-3 font-semibold w-[68px] sm:w-32 text-center">Prop</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--card-border)]">
                {ROWS.map(r => (
                  <tr key={r.label}>
                    <th scope="row" className="px-3 sm:px-4 py-3 text-left font-normal text-[var(--foreground)] bg-[var(--card-bg)]">{r.label}</th>
                    <td className="px-1 sm:px-4 py-3 text-center"><Cell value={r.free} /></td>
                    <td className="px-1 sm:px-4 py-3 text-center"><Cell value={r.pro} /></td>
                    <td className="px-1 sm:px-4 py-3 text-center"><Cell value={r.prop} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="border-t border-[var(--card-border)]">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-20">
            <h2 className="text-2xl font-semibold tracking-tight">Billing questions</h2>
            <div className="mt-6 max-w-3xl divide-y divide-[var(--card-border)] border-y border-[var(--card-border)]">
              {FAQ.map(f => (
                <div key={f.q} className="py-5">
                  <h3 className="text-[16px] font-medium">{f.q}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-[var(--fg-muted)]">{f.a}</p>
                </div>
              ))}
            </div>
            <p className="mt-8 text-[14px] text-[var(--fg-muted)]">
              Something else? Email{' '}
              <a className="text-[var(--foreground)] underline underline-offset-2" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
              {' '}or read the{' '}
              <Link className="text-[var(--foreground)] underline underline-offset-2" href="/refunds">refund policy</Link>.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
