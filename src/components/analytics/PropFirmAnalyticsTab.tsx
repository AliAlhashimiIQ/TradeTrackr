'use client'

import React, { useMemo } from 'react'
import Link from 'next/link'
import type { Trade } from '@/lib/types'
import { ChallengeStatus } from '@/lib/propFirms'
import PropFirmSimulator from '@/components/analytics/PropFirmSimulator'
import ChallengeDashboardWidget from '@/components/dashboard/ChallengeDashboardWidget'
import { EmptyNote, Panel, Stat, StatStrip } from '@/components/ui/Page'
import { localDay, money, moneyTone, percent, pnl as signed } from '@/lib/format'
import { calculatePerformanceMetrics } from '@/lib/tradeMetrics'

interface Props {
  trades: Trade[]
  challengeStatus: ChallengeStatus | null
}

/** Odds from fewer trades than this say more about luck than skill. */
const MIN_TRADES_FOR_ODDS = 10

function ownOdds(trades: Trade[]) {
  if (trades.length < MIN_TRADES_FOR_ODDS) return {}
  const m = calculatePerformanceMetrics(trades)
  return Number.isFinite(m.riskRewardRatio) && m.riskRewardRatio > 0 ? { winRate: m.winRate, rewardRisk: m.riskRewardRatio } : {}
}

export default function PropFirmAnalyticsTab({ trades, challengeStatus }: Props) {
  if (challengeStatus) return <ChallengeReport trades={trades} status={challengeStatus} />
  return (
    <div className="space-y-5">
      <section className="panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-sans text-[15px] font-semibold text-[var(--foreground)]">No challenge set up</h2>
          <p className="mt-1 max-w-[62ch] text-sm leading-relaxed text-[var(--fg-muted)]">
            Pick your firm and account size, and this page tracks your target, daily loss and total loss from your trades.
          </p>
        </div>
        <Link href="/settings?tab=propfirm" className="btn-primary h-9 shrink-0 py-0">Choose your firm</Link>
      </section>
      <PropFirmSimulator {...ownOdds(trades)} />
    </div>
  )
}

function ChallengeReport({ trades, status }: { trades: Trade[]; status: ChallengeStatus }) {
  const { tier, startDate, startBalance, daysElapsed, maxDailyLossAmount } = status

  const challengeTrades = useMemo(() => trades.filter(t => localDay(t.entry_time) >= startDate), [trades, startDate])

  const days = useMemo(() => {
    const map = new Map<string, { day: string; pnl: number; trades: number; wins: number }>()
    challengeTrades.forEach(t => {
      const key = localDay(t.entry_time)
      const d = map.get(key) || { day: key, pnl: 0, trades: 0, wins: 0 }
      d.pnl += t.profit_loss
      d.trades += 1
      if (t.profit_loss > 0) d.wins += 1
      map.set(key, d)
    })
    return Array.from(map.values()).sort((a, b) => b.day.localeCompare(a.day))
  }, [challengeTrades])

  const best = days.reduce<number | null>((max, d) => (max === null || d.pnl > max ? d.pnl : max), null)
  const worst = days.reduce<number | null>((min, d) => (min === null || d.pnl < min ? d.pnl : min), null)
  const wins = challengeTrades.filter(t => t.profit_loss > 0).length
  const breaches = days.filter(d => d.pnl < 0 && -d.pnl >= maxDailyLossAmount).length
  const dayLabel = (day: string) => new Date(`${day}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })

  return (
    <div className="space-y-5">
      <ChallengeDashboardWidget status={status} trades={challengeTrades} />

      <StatStrip label="Challenge figures" columns={5}>
        <Stat label="Win rate" value={challengeTrades.length ? percent((wins / challengeTrades.length) * 100) : '—'} hint={`${wins} won, ${challengeTrades.length - wins} lost`} />
        <Stat label="Days traded" value={days.length} hint={tier.minTradingDays ? `${tier.minTradingDays} needed, day ${daysElapsed} of the challenge` : `Day ${daysElapsed} of the challenge`} />
        <Stat label="Best day" value={best === null ? '—' : signed(best, 0)} tone={moneyTone(best)} />
        <Stat label="Worst day" value={worst === null ? '—' : signed(worst, 0)} tone={moneyTone(worst)} />
        <Stat label="Daily limit broken" value={breaches} hint={breaches ? 'Days over the limit' : 'Never'} tone={breaches ? 'text-[var(--loss)]' : ''} className="col-span-2 sm:col-span-1" />
      </StatStrip>

      <PropFirmSimulator accountSize={startBalance} targetPercent={tier.profitTargetPercent} maxTotalLossPercent={tier.maxTotalLossPercent} {...ownOdds(trades)} />

      <Panel title="Day by day" description={`Daily loss limit is ${money(maxDailyLossAmount, { decimals: 0 })}`} flush>
        {days.length === 0 ? <EmptyNote>No trades since the challenge started. The first one you log shows up here.</EmptyNote> : (
          <div className="overflow-x-auto">
            <table className="ledger-table">
              <thead><tr><th>Day</th><th className="num">Trades</th><th className="num">Won</th><th className="num">Limit used</th><th className="num">Net P&amp;L</th></tr></thead>
              <tbody>
                {days.map(d => {
                  const used = d.pnl < 0 ? (-d.pnl / maxDailyLossAmount) * 100 : 0
                  return (
                    <tr key={d.day}>
                      <td className="font-medium !text-[var(--foreground)]">{dayLabel(d.day)}</td>
                      <td className="num">{d.trades}</td>
                      <td className="num">{percent((d.wins / d.trades) * 100, 0)}</td>
                      <td className="num">
                        <span className={used >= 80 ? 'font-semibold text-[var(--loss)]' : used >= 50 ? 'text-amber-700 dark:text-amber-400' : ''}>
                          {used >= 100 ? 'Broken' : `${used.toFixed(0)}%`}
                        </span>
                      </td>
                      <td className="num font-semibold"><span className={moneyTone(d.pnl)}>{signed(d.pnl)}</span></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {(tier.trailingDrawdown || tier.newsRestrictionMinutes > 0 || tier.minTradingDays > 0) && (
        <Panel title="Other rules to keep in mind">
          <ul className="space-y-1.5 text-sm text-[var(--fg-muted)]">
            {tier.minTradingDays > 0 && <li>Trade on at least {tier.minTradingDays} days.</li>}
            {tier.trailingDrawdown && <li>The loss limit follows your highest balance, so it rises as you make money.</li>}
            {tier.newsRestrictionMinutes > 0 && <li>No trades within {tier.newsRestrictionMinutes} minutes of high-impact news.</li>}
          </ul>
        </Panel>
      )}
    </div>
  )
}
