import React from 'react'
import Link from 'next/link'

type EmptyVariant = 'trades' | 'analytics' | 'calendar' | 'generic'

interface EmptyStateProps {
  variant?: EmptyVariant
  title?: string
  subtitle?: string
  ctaLabel?: string
  ctaHref?: string
  onManualLogClick?: () => void
  onLoadDemoClick?: () => Promise<void> | void
  isDemoLoading?: boolean
}

const defaults: Record<EmptyVariant, { title: string; subtitle: string; ctaLabel: string; ctaHref: string }> = {
  trades: {
    title: 'No trades yet',
    subtitle: 'Import your history or log a trade, and your stats, calendar and mistake costs fill in on their own.',
    ctaLabel: 'Log a trade',
    ctaHref: '/trades/new',
  },
  analytics: {
    title: 'Nothing to analyse yet',
    subtitle: 'Analytics need closed trades. Import your MT5 history or log a few trades, then come back.',
    ctaLabel: 'Import trades',
    ctaHref: '/import',
  },
  calendar: {
    title: 'Your calendar is empty',
    subtitle: 'Each trading day shows up here with its P&L once you add trades.',
    ctaLabel: 'Log a trade',
    ctaHref: '/trades/new',
  },
  generic: {
    title: 'Nothing here yet',
    subtitle: 'There is no data to show for this view yet.',
    ctaLabel: 'Go to dashboard',
    ctaHref: '/dashboard',
  },
}

interface Way {
  title: string
  description: string
  button: string
  href?: string
  action?: () => Promise<void> | void
  busy?: boolean
}

export default function EmptyState({ variant = 'generic', title, subtitle, ctaLabel, ctaHref, onManualLogClick, onLoadDemoClick, isDemoLoading = false }: EmptyStateProps) {
  const d = defaults[variant]

  if (variant === 'trades') {
    const ways: Way[] = [
      { title: 'Import your history', description: 'Upload an MT5 statement or a CSV export. The fastest way to see your own numbers today.', button: 'Import trades', href: '/import' },
      { title: 'Connect MetaTrader', description: 'Link an MT4 or MT5 account, so new trades sync on their own and prop firm rules are checked for you.', button: 'Connect account', href: '/accounts' },
      { title: 'Log a trade by hand', description: 'Symbol, size, entry and exit. Add a screenshot, a setup and how you felt.', button: 'Log a trade', href: onManualLogClick ? undefined : '/trades/new', action: onManualLogClick },
      ...(onLoadDemoClick ? [{ title: 'Look around with sample trades', description: 'Adds 5 sample trades to fill the dashboard. Delete them whenever you like.', button: 'Add sample trades', action: onLoadDemoClick, busy: isDemoLoading }] : []),
    ]
    return (
      <section className="panel mx-auto max-w-3xl">
        <div className="px-5 pb-5 pt-6 sm:px-6">
          <h2 className="text-xl font-semibold text-[var(--foreground)]">Add your first trades</h2>
          <p className="mt-1.5 max-w-[60ch] text-sm leading-relaxed text-[var(--fg-muted)]">Your journal is empty. Most traders start by importing their history.</p>
        </div>
        <ul>
          {ways.map((way, i) => {
            const button = `${i === 0 ? 'btn-primary' : 'btn-secondary'} h-9 shrink-0 justify-center px-3.5 py-0 text-[13px] sm:w-[150px]`
            return (
              <li key={way.title} className="flex flex-col gap-3 border-t border-[var(--hairline)] px-5 py-4 sm:flex-row sm:items-center sm:gap-6 sm:px-6">
                <div className="min-w-0 flex-1">
                  <h3 className="font-sans text-[15px] font-semibold text-[var(--foreground)]">{way.title}</h3>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--fg-muted)]">{way.description}</p>
                </div>
                {way.href ? <Link href={way.href} className={button}>{way.button}</Link> : (
                  <button type="button" onClick={way.action} disabled={way.busy} className={button}>{way.busy ? 'Adding…' : way.button}</button>
                )}
              </li>
            )
          })}
        </ul>
      </section>
    )
  }

  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <h2 className="text-lg font-semibold text-[var(--foreground)]">{title ?? d.title}</h2>
      <p className="mt-1.5 max-w-[46ch] text-sm leading-relaxed text-[var(--fg-muted)]">{subtitle ?? d.subtitle}</p>
      <Link href={ctaHref ?? d.ctaHref} className="btn-primary mt-5 h-9 px-4 py-0">{ctaLabel ?? d.ctaLabel}</Link>
    </div>
  )
}
