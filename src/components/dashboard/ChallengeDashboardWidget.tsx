'use client'

import React, { useMemo, useState, useEffect } from 'react'
import Link from 'next/link'
import { AlertTriangle } from 'lucide-react'
import { ChallengeStatus } from '@/lib/propFirms'
import { Trade } from '@/lib/types'
import { getEconomicCalendar } from '@/lib/economicCalendarApi'
import { localDay, money, moneyTone, plural, pnl as signed } from '@/lib/format'

interface Props {
  status: ChallengeStatus
  trades?: Trade[]
}

interface NewsEvent {
  Country?: string
  Date: string
  Event: string
}

const CONSISTENCY_LIMIT = 40

function getSymbolCurrencies(symbol: string): string[] {
  const clean = symbol.toUpperCase().replace(/[^A-Z]/g, '');
  if (clean.length === 6) {
    return [clean.slice(0, 3), clean.slice(3, 6)];
  }
  if (clean.startsWith('XAU')) return ['USD', 'XAU'];
  if (clean.startsWith('BTC') || clean.startsWith('ETH')) return ['USD'];
  return [clean];
}

function getCountryCurrency(country: string): string {
  const c = country.trim().toLowerCase();
  // Whole words only: "us" is also inside "australia" and "russia".
  if (/\b(united states|us|usa)\b/.test(c)) return 'USD';
  if (/\b(euro|euro area|eurozone|germany|france|italy)\b/.test(c)) return 'EUR';
  if (/\b(united kingdom|uk|england)\b/.test(c)) return 'GBP';
  if (c.includes('japan')) return 'JPY';
  if (c.includes('canada')) return 'CAD';
  if (c.includes('australia')) return 'AUD';
  if (c.includes('new zealand')) return 'NZD';
  if (c.includes('switzerland')) return 'CHF';
  return '';
}

/** Challenge rules as meters: how much of each limit is used right now. */
export default function ChallengeDashboardWidget({ status, trades = [] }: Props) {
  const {
    firm, tier, pnl, profitTargetAmount, maxDailyLossAmount, maxTotalLossAmount,
    todayPnL, daysElapsed, daysRemaining, isViolated, violationReason,
    progressPercent, dailyDrawdownPercent, totalDrawdownPercent,
  } = status

  const [newsEvents, setNewsEvents] = useState<NewsEvent[]>([])

  useEffect(() => {
    if (!tier.newsRestrictionMinutes) return
    let active = true
    const fetchNews = async () => {
      try {
        const events = await getEconomicCalendar({
          startDate: status.startDate,
          endDate: localDay(Date.now() + 86400000 * 2),
          importance: ['3'],
        })
        if (active && Array.isArray(events)) setNewsEvents(events as unknown as NewsEvent[])
      } catch (err) {
        console.error('Failed to load news for breach check:', err)
      }
    }
    fetchNews()
    return () => { active = false }
  }, [status.startDate, tier.newsRestrictionMinutes])

  // Best-day rule: one day may not make more than 40% of all profit.
  const bestDayShare = useMemo(() => {
    if (!tier.consistencyRule || trades.length < 3) return null;
    const profitByDay: Record<string, number> = {};
    let total = 0;
    trades.forEach(t => {
      const profit = Number(t.profit_loss || 0);
      if (profit > 0) {
        const day = localDay(t.exit_time || t.entry_time);
        profitByDay[day] = (profitByDay[day] || 0) + profit;
        total += profit;
      }
    });
    return total > 0 ? (Math.max(...Object.values(profitByDay)) / total) * 100 : null;
  }, [trades, tier.consistencyRule]);

  const newsBreaches = useMemo(() => {
    if (!tier.newsRestrictionMinutes) return [];
    return trades.flatMap(trade => {
      const time = new Date(trade.entry_time).getTime()
      const currencies = getSymbolCurrencies(trade.symbol || '')
      return newsEvents
        .filter(event => currencies.includes(getCountryCurrency(event.Country || '')))
        .map(event => ({ trade, event, minutes: Math.abs(time - new Date(event.Date).getTime()) / 60000 }))
        .filter(b => b.minutes <= tier.newsRestrictionMinutes)
    })
  }, [trades, newsEvents, tier.newsRestrictionMinutes])

  const consistencyBroken = bestDayShare !== null && bestDayShare > CONSISTENCY_LIMIT
  const alert = isViolated ? violationReason : consistencyBroken
    ? `Your best day made ${bestDayShare.toFixed(0)}% of your profit. The limit is ${CONSISTENCY_LIMIT}%.` : null

  return (
    <section aria-label="Prop firm challenge" className="panel overflow-hidden">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 pb-3 pt-4">
        <h2 className="font-sans text-[15px] font-semibold tracking-[-0.01em] text-[var(--foreground)]">
          {firm.name} <span className="font-normal text-[var(--fg-subtle)]">{tier.tierName}, {daysRemaining !== null ? `${plural(daysRemaining, 'day')} left` : `day ${daysElapsed}`}</span>
        </h2>
        <div className="flex gap-4 text-[13px] font-medium">
          <Link href="/settings?tab=propfirm" className="text-[var(--fg-muted)] underline-offset-4 hover:text-[var(--foreground)] hover:underline">Change rules</Link>
          <Link href="/analytics?tab=propfirm" className="text-brand-700 underline-offset-4 hover:underline dark:text-brand-400">Full report</Link>
        </div>
      </div>

      {alert && (
        <p role="alert" className="flex items-center gap-2 border-y border-loss-500/25 bg-loss-500/[0.08] px-5 py-2.5 text-[13px] text-[var(--foreground)]">
          <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--loss)]" aria-hidden="true" />{alert}
        </p>
      )}

      <div className={`stat-grid grid border-t border-[var(--card-border)] sm:grid-cols-3 ${bestDayShare !== null ? 'lg:grid-cols-4 sm:grid-cols-2' : ''}`}>
        <Meter label="Profit target" value={signed(pnl, 0)} tone={moneyTone(pnl)} limit={`of ${money(profitTargetAmount, { decimals: 0 })}`} used={progressPercent} kind="goal" note={`${progressPercent.toFixed(0)}% of the way`} />
        <Meter label="Lost today" value={money(todayPnL < 0 ? -todayPnL : 0, { decimals: 0 })} limit={`of ${money(maxDailyLossAmount, { decimals: 0 })} allowed`} used={dailyDrawdownPercent} kind="limit" note={`${money(maxDailyLossAmount + Math.min(0, todayPnL), { decimals: 0 })} left before you breach`} />
        <Meter label="Lost in total" value={money(pnl < 0 ? -pnl : 0, { decimals: 0 })} limit={`of ${money(maxTotalLossAmount, { decimals: 0 })} allowed`} used={totalDrawdownPercent} kind="limit" note={tier.trailingDrawdown ? 'This limit trails your highest balance' : `${money(maxTotalLossAmount + Math.min(0, pnl), { decimals: 0 })} left before you breach`} />
        {bestDayShare !== null && (
          <Meter label="Best day" value={`${bestDayShare.toFixed(0)}%`} limit={`of profit, ${CONSISTENCY_LIMIT}% allowed`} used={(bestDayShare / CONSISTENCY_LIMIT) * 100} kind="limit" note={consistencyBroken ? 'Spread profit over more days' : 'Within the consistency rule'} />
        )}
      </div>

      {newsBreaches.length > 0 && (
        <div className="border-t border-[var(--card-border)] px-5 py-3 text-[13px] text-[var(--fg-muted)]">
          <p className="font-medium text-[var(--foreground)]">{plural(newsBreaches.length, 'trade')} opened inside the news window</p>
          <ul className="mt-1 max-h-24 space-y-0.5 overflow-y-auto">
            {newsBreaches.map((b, i) => (
              <li key={`${b.trade.id}-${i}`}>{b.trade.symbol}, {Math.round(b.minutes)} min from {b.event.Event} ({getCountryCurrency(b.event.Country || '')})</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

function Meter({ label, value, limit, used, kind, note, tone = 'text-[var(--foreground)]' }: {
  label: string; value: string; limit: string; used: number; kind: 'goal' | 'limit'; note: string; tone?: string
}) {
  const width = Math.max(0, Math.min(100, used))
  const color = kind === 'goal' ? 'bg-brand-600 dark:bg-brand-500' : width >= 80 ? 'bg-[var(--loss)]' : width >= 50 ? 'bg-amber-500' : 'bg-[var(--fg-subtle)]'
  return (
    <div className="px-5 py-4">
      <p className="text-[13px] text-[var(--fg-subtle)]">{label}</p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
        <span className={`text-xl font-semibold tabular-nums tracking-tight ${tone}`}>{value}</span>
        <span className="text-[13px] tabular-nums text-[var(--fg-subtle)]">{limit}</span>
      </p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--surface-3)]" role="progressbar" aria-label={label} aria-valuenow={Math.round(width)} aria-valuemin={0} aria-valuemax={100}>
        <div className={`h-full rounded-full ${color}`} style={{ width: `${width}%` }} />
      </div>
      <p className="mt-2 text-xs text-[var(--fg-subtle)]">{note}</p>
    </div>
  )
}
