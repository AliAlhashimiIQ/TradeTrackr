'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'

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

const illustrations: Record<EmptyVariant, React.ReactNode> = {
  trades: (
    <svg width="120" height="120" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="24" width="80" height="72" rx="8" stroke="url(#trades-grad)" strokeWidth="2" strokeDasharray="4 3" />
      <path d="M40 68L52 54L64 62L80 44" stroke="#1489ef" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <animate attributeName="stroke-dashoffset" from="60" to="0" dur="1.5s" fill="freeze" />
        <animate attributeName="stroke-dasharray" from="0 60" to="60 0" dur="1.5s" fill="freeze" />
      </path>
      <circle cx="80" cy="44" r="3" fill="#1489ef">
        <animate attributeName="opacity" from="0" to="1" dur="0.3s" begin="1.2s" fill="freeze" />
      </circle>
      <rect x="36" y="78" width="14" height="6" rx="2" fill="#15b472" opacity="0.3" />
      <rect x="54" y="76" width="14" height="8" rx="2" fill="#1489ef" opacity="0.3" />
      <rect x="72" y="74" width="14" height="10" rx="2" fill="#0070db" opacity="0.3" />
      <defs>
        <linearGradient id="trades-grad" x1="20" y1="24" x2="100" y2="96">
          <stop stopColor="#1489ef" stopOpacity="0.5" />
          <stop offset="1" stopColor="#0070db" stopOpacity="0.2" />
        </linearGradient>
      </defs>
    </svg>
  ),
  analytics: (
    <svg width="120" height="120" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="60" cy="60" r="36" stroke="url(#analytics-grad)" strokeWidth="2" strokeDasharray="4 3" />
      <path d="M60 32V60L82 72" stroke="#1489ef" strokeWidth="2.5" strokeLinecap="round">
      </path>
      <circle cx="60" cy="60" r="4" fill="#1489ef" />
      <rect x="28" y="86" width="8" height="12" rx="2" fill="#15b472" opacity="0.4">
      </rect>
      <rect x="40" y="82" width="8" height="16" rx="2" fill="#0070db" opacity="0.4">
      </rect>
      <rect x="52" y="88" width="8" height="10" rx="2" fill="#0d9488" opacity="0.4">
      </rect>
      <defs>
        <linearGradient id="analytics-grad" x1="24" y1="24" x2="96" y2="96">
          <stop stopColor="#1489ef" stopOpacity="0.5" />
          <stop offset="1" stopColor="#0d9488" stopOpacity="0.2" />
        </linearGradient>
      </defs>
    </svg>
  ),
  calendar: (
    <svg width="120" height="120" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="28" width="80" height="68" rx="8" stroke="url(#cal-grad)" strokeWidth="2" strokeDasharray="4 3" />
      <line x1="20" y1="48" x2="100" y2="48" stroke="#1489ef" strokeWidth="1" opacity="0.3" />
      <rect x="36" y="32" width="2" height="10" rx="1" fill="#1489ef" opacity="0.6" />
      <rect x="82" y="32" width="2" height="10" rx="1" fill="#1489ef" opacity="0.6" />
      {/* Calendar grid dots */}
      {[0, 1, 2, 3, 4].map(row =>
        [0, 1, 2, 3, 4, 5, 6].map(col => (
          <circle
            key={`${row}-${col}`}
            cx={32 + col * 9}
            cy={56 + row * 9}
            r="2"
            fill="#3a4049"
            opacity="0.5"
          />
        ))
      )}
      <circle cx="50" cy="65" r="2.5" fill="#15b472" opacity="0.8">
      </circle>
      <circle cx="68" cy="74" r="2.5" fill="#eb4750" opacity="0.8">
      </circle>
      <defs>
        <linearGradient id="cal-grad" x1="20" y1="28" x2="100" y2="96">
          <stop stopColor="#1489ef" stopOpacity="0.5" />
          <stop offset="1" stopColor="#0070db" stopOpacity="0.2" />
        </linearGradient>
      </defs>
    </svg>
  ),
  generic: (
    <svg width="120" height="120" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="30" width="60" height="60" rx="12" stroke="url(#gen-grad)" strokeWidth="2" strokeDasharray="4 3" />
      <path d="M52 60H68M60 52V68" stroke="#1489ef" strokeWidth="2.5" strokeLinecap="round">
        
      </path>
      <defs>
        <linearGradient id="gen-grad" x1="30" y1="30" x2="90" y2="90">
          <stop stopColor="#1489ef" stopOpacity="0.5" />
          <stop offset="1" stopColor="#0070db" stopOpacity="0.2" />
        </linearGradient>
      </defs>
    </svg>
  ),
}

const defaults: Record<EmptyVariant, { title: string; subtitle: string; ctaLabel: string; ctaHref: string }> = {
  trades: {
    title: 'No trades yet',
    subtitle: 'Import your history or log a trade, and your stats, calendar and mistake costs fill in on their own.',
    ctaLabel: 'Log a trade',
    ctaHref: '/trades/new',
  },
  analytics: {
    title: 'No data to analyze',
    subtitle: 'Analytics need closed trades. Import your MT5 history or log a few trades, then come back.',
    ctaLabel: 'Log a trade',
    ctaHref: '/trades/new',
  },
  calendar: {
    title: 'Your calendar is empty',
    subtitle: 'Each trading day shows up here with its P&L and win rate once you add trades.',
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

export default function EmptyState({
  variant = 'generic',
  title,
  subtitle,
  ctaLabel,
  ctaHref,
  onManualLogClick,
  onLoadDemoClick,
  isDemoLoading = false
}: EmptyStateProps) {
  const d = defaults[variant]
  const [hoveredStep, setHoveredStep] = useState<number | null>(null)

  if (variant === 'trades') {
    const checklistSteps = [
      {
        id: 1,
        title: 'Connect MetaTrader',
        description: 'Link an MT4 or MT5 account so new trades sync on their own and prop firm rules are checked for you.',
        btnLabel: 'Connect account',
        href: '/accounts',
        color: 'bg-blue-50 dark:bg-blue-500/10 border-blue-100 dark:border-blue-500/20 text-blue-600 dark:text-blue-400',
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
          </svg>
        )
      },
      {
        id: 2,
        title: 'Import your history',
        description: 'Upload an MT5 statement or a CSV export. Fastest way to see real numbers today.',
        btnLabel: 'Import trades',
        href: '/import',
        color: 'bg-purple-50 dark:bg-purple-500/10 border-purple-100 dark:border-purple-500/20 text-purple-600 dark:text-purple-400',
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
        )
      },
      {
        id: 3,
        title: 'Log a trade by hand',
        description: 'Enter symbol, size, entry and exit. Add a screenshot, a setup and how you felt.',
        btnLabel: 'Log a trade',
        action: onManualLogClick,
        color: 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-100 dark:border-emerald-500/20 text-emerald-600 dark:text-emerald-400',
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
          </svg>
        )
      },
      {
        id: 4,
        title: 'Try it with sample trades',
        description: 'Add 5 sample trades to see the dashboard and analytics filled in. Delete them any time.',
        btnLabel: 'Add sample trades',
        action: onLoadDemoClick,
        loading: isDemoLoading,
        color: 'bg-amber-50 dark:bg-amber-500/10 border-amber-100 dark:border-amber-500/20 text-amber-600 dark:text-amber-400',
        icon: (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
          </svg>
        )
      }
    ]

    const ordered = [checklistSteps[1], checklistSteps[0], checklistSteps[2], checklistSteps[3]]
    return (
      <div className="max-w-2xl mx-auto py-12 px-4">
        <h2 className="text-2xl font-semibold text-[var(--foreground)]">Add your first trades</h2>
        <p className="mt-2 text-sm text-[var(--fg-muted)] leading-relaxed">
          Your journal is empty. Pick one of these. Most traders start by importing their history.
        </p>
        <ol className="mt-8 card !p-0 divide-y divide-[var(--hairline)]">
          {ordered.map((step, idx) => {
            const primary = idx === 0
            const btnClass = `${primary ? 'btn-primary' : 'btn-secondary'} h-9 px-3.5 shrink-0 text-[13px]`
            return (
              <li key={step.id} className="flex flex-col sm:flex-row sm:items-center gap-4 p-5">
                <span aria-hidden="true" className="w-9 h-9 shrink-0 rounded-md border border-[var(--card-border)] bg-[var(--surface-2)] text-[var(--fg-muted)] flex items-center justify-center [&>svg]:w-[18px] [&>svg]:h-[18px]">
                  {step.icon}
                </span>
                <div className="flex-1 min-w-0">
                  <h3 className="text-[15px] font-semibold text-[var(--foreground)] flex items-center gap-2">
                    {step.title}
                    {primary && <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-brand-500/10 text-brand-700 dark:text-brand-300">Recommended</span>}
                  </h3>
                  <p className="mt-1 text-[13px] text-[var(--fg-muted)] leading-relaxed">{step.description}</p>
                </div>
                {step.href ? (
                  <Link href={step.href} className={btnClass}>{step.btnLabel}</Link>
                ) : (
                  <button type="button" onClick={step.action} disabled={step.loading} className={`${btnClass} disabled:opacity-50`}>
                    {step.loading ? 'Adding…' : step.btnLabel}
                  </button>
                )}
              </li>
            )
          })}
        </ol>
      </div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
      className="flex flex-col items-center justify-center py-16 px-6 text-center"
    >
      <div className="mb-6 opacity-80">
        {illustrations[variant]}
      </div>
      <h2 className="text-xl font-semibold text-[var(--foreground)] mb-2">{title ?? d.title}</h2>
      <p className="text-slate-500 dark:text-slate-400 text-sm max-w-md mb-8 leading-relaxed">{subtitle ?? d.subtitle}</p>
      <Link
        href={ctaHref ?? d.ctaHref}
        className="btn-primary h-10 px-4"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
        </svg>
        {ctaLabel ?? d.ctaLabel}
      </Link>
    </motion.div>
  )
}
