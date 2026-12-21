'use client'

import React, { useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { mutate } from 'swr'
import toast from 'react-hot-toast'
import Confetti from 'react-confetti'
import { AlertTriangle, Plus, Shield } from 'lucide-react'
import AuthenticatedLayout from '@/components/layout/AuthenticatedLayout'
import DateRangeSelector, { DateRange } from '@/components/dashboard/DateRangeSelector'
import { GettingStarted } from '@/components/dashboard/GettingStarted'
import ChallengeDashboardWidget from '@/components/dashboard/ChallengeDashboardWidget'
import MistakeReceipt from '@/components/dashboard/MistakeReceipt'
import MonthCalendar from '@/components/dashboard/MonthCalendar'
import BreakdownTable from '@/components/charts/BreakdownTable'
import ErrorBoundary from '@/components/common/ErrorBoundary'
import EmptyState from '@/components/ui/EmptyState'
import { DashboardSkeleton } from '@/components/ui/SkeletonLoader'
import { EmptyNote, LoadError, PageHeader, PageShell, Panel, Stat, StatStrip } from '@/components/ui/Page'
import { useAccount } from '@/hooks/useAccount'
import { useAuth } from '@/hooks/useAuth'
import { useDashboardData } from '@/hooks/useDashboardData'
import { usePlan } from '@/hooks/usePlan'
import { useStreak } from '@/hooks/useStreak'
import { localDay, money, moneyTone, percent, plural, pnl, ratio } from '@/lib/format'
import { calculateMistakeCost } from '@/lib/mistakeCost'
import { PROP_FIRMS, computeChallengeStatus, ChallengeStatus } from '@/lib/propFirms'
import { supabase } from '@/lib/supabaseClient'
import { calculateMaxDrawdown, generateStrategyPerformanceData, generateSymbolPerformanceData } from '@/lib/tradeMetrics'
import { addTrade } from '@/lib/tradingApi'
import type { Trade } from '@/lib/types'
import { useSettings } from '@/providers/SettingsProvider'

const EquityCurve = dynamic(() => import('@/components/charts/EquityCurve'), {
  ssr: false,
  loading: () => <div className="h-[320px]" aria-busy="true" />,
})

const RANGE_LABELS: Record<DateRange, string> = {
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
  '90d': 'Last 90 days',
  '1y': 'Last 12 months',
  all: 'All time',
}

/** How many results in a row, newest first, went the same way. */
function getRun(trades: Trade[]): string {
  if (!trades.length) return ''
  const won = trades[0].profit_loss > 0
  const end = trades.findIndex(t => (t.profit_loss > 0) !== won)
  const count = end === -1 ? trades.length : end
  if (count < 2) return ''
  return won ? `Last ${count} were wins` : `Last ${count} were losses`
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────
export default function Dashboard() {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const { accounts, selectedAccountIds } = useAccount()
  const [dateRange, setDateRange] = useState<DateRange>('30d')
  const [challengeStatus, setChallengeStatus] = useState<ChallengeStatus | null>(null)
  const { can } = usePlan()
  const canUsePropFirm = can('propFirm')
  const { streak: journalStreak } = useStreak()
  const { frozenDates } = useSettings()
  const [isDemoLoading, setIsDemoLoading] = useState(false)
  const [showConfetti, setShowConfetti] = useState(false)
  const [windowDimensions, setWindowDimensions] = useState({ width: 0, height: 0 })

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setWindowDimensions({ width: window.innerWidth, height: window.innerHeight })
      const r = () => setWindowDimensions({ width: window.innerWidth, height: window.innerHeight })
      window.addEventListener('resize', r)
      return () => window.removeEventListener('resize', r)
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const flag = window.sessionStorage.getItem('trigger_trade_logged_confetti')
    if (flag === 'true') {
      window.sessionStorage.removeItem('trigger_trade_logged_confetti')
      setShowConfetti(true)
      toast.success('Trade logged. Keep the discipline.')
      setTimeout(() => setShowConfetti(false), 5000)
    }
  }, [])

  const handleLoadDemoTrades = async () => {
    if (!user?.id) return
    setIsDemoLoading(true)
    try {
      const demoTrades: Partial<Trade>[] = [
        { symbol: 'EURUSD', type: 'Long', entry_price: 1.0852, exit_price: 1.0894, lots: 1.5, quantity: 1.5, profit_loss: 630, entry_time: new Date(Date.now() - 4 * 864e5).toISOString(), exit_time: new Date(Date.now() - 4 * 864e5 + 45 * 6e4).toISOString(), tags: ['Breakout'], mistakes: [], pips: 42, emotional_state: 'confident' },
        { symbol: 'XAUUSD', type: 'Short', entry_price: 2320.5, exit_price: 2312, lots: 1, quantity: 1, profit_loss: 850, entry_time: new Date(Date.now() - 3 * 864e5).toISOString(), exit_time: new Date(Date.now() - 3 * 864e5 + 2 * 36e5).toISOString(), tags: ['Reversal'], mistakes: [], pips: 85, emotional_state: 'calm' },
        { symbol: 'GBPUSD', type: 'Long', entry_price: 1.2642, exit_price: 1.2612, lots: 2, quantity: 2, profit_loss: -600, entry_time: new Date(Date.now() - 2 * 864e5).toISOString(), exit_time: new Date(Date.now() - 2 * 864e5 + 30 * 6e4).toISOString(), tags: [], mistakes: ['FOMO Entry'], pips: -30, emotional_state: 'anxious' },
        { symbol: 'US100', type: 'Long', entry_price: 19520, exit_price: 19610, lots: 0.5, quantity: 0.5, profit_loss: 450, entry_time: new Date(Date.now() - 864e5).toISOString(), exit_time: new Date(Date.now() - 864e5 + 4 * 36e5).toISOString(), tags: ['Breakout'], mistakes: [], pips: 90, emotional_state: 'greed' },
        { symbol: 'BTCUSD', type: 'Short', entry_price: 66420, exit_price: 66550, lots: 0.1, quantity: 0.1, profit_loss: -13, entry_time: new Date(Date.now() - 6 * 36e5).toISOString(), exit_time: new Date(Date.now() - 5.5 * 36e5).toISOString(), tags: ['Scalp'], mistakes: [], pips: -130, emotional_state: 'neutral' },
      ]
      const targetAccountId = selectedAccountIds !== 'all' && (selectedAccountIds as string[]).length === 1
        ? (selectedAccountIds as string[])[0] : (accounts[0]?.id || null)
      for (const t of demoTrades) await addTrade({ ...t, user_id: user.id, account_id: targetAccountId } as Trade)
      const selKey = selectedAccountIds === 'all' ? 'all' : (selectedAccountIds as string[]).slice().sort().join(',')
      await mutate(['dashboard', user.id, dateRange, selKey])
      await mutate(['trades', user.id, 'all', selKey])
      toast.success('5 sample trades added')
      setShowConfetti(true)
      setTimeout(() => setShowConfetti(false), 5000)
    } catch (e) {
      console.error(e)
      toast.error('Could not add the sample trades. Try again.')
    } finally {
      setIsDemoLoading(false)
    }
  }

  useEffect(() => {
    if (!authLoading && !user) router.push('/login')
  }, [authLoading, user, router])

  const { trades, allTimeTrades, metrics, equityData, advancedMetrics, initialCapital, isLoading, hasError } = useDashboardData(user?.id, dateRange, selectedAccountIds)

  useEffect(() => {
    if (!isLoading && dateRange === '30d' && trades.length === 0 && allTimeTrades.length > 0) setDateRange('all')
  }, [isLoading, dateRange, trades.length, allTimeTrades.length])

  const equityPoints = useMemo(() =>
    equityData.labels.map((date, i) => ({ date, value: equityData.values[i] })), [equityData])
  const sorted = useMemo(() =>
    [...trades].sort((a, b) => new Date(b.entry_time).getTime() - new Date(a.entry_time).getTime()), [trades])
  const recent = sorted.slice(0, 8)
  const run = useMemo(() => getRun(sorted), [sorted])
  const cost = useMemo(() => calculateMistakeCost(trades), [trades])
  const drawdown = useMemo(() => calculateMaxDrawdown(trades, initialCapital), [trades, initialCapital])
  const setups = useMemo(() =>
    generateStrategyPerformanceData(trades.filter(t => t.strategy)).map(({ strategy, ...row }) => ({ name: strategy, ...row })), [trades])
  const symbols = useMemo(() => generateSymbolPerformanceData(trades).map(({ symbol, ...row }) => ({ name: symbol, ...row })), [trades])
  const today = useMemo(() => {
    const day = localDay(Date.now())
    const list = allTimeTrades.filter(t => localDay(t.entry_time) === day)
    return { count: list.length, pnl: list.reduce((sum, t) => sum + t.profit_loss, 0) }
  }, [allTimeTrades])

  useEffect(() => {
    const load = async () => {
      if (!user) return
      const { data } = await supabase.from('profiles').select('settings').eq('id', user.id).single()
      const s = (data?.settings as any) || {}
      if (!s.propFirmId || !s.propFirmTier) { setChallengeStatus(null); return }
      const firm = PROP_FIRMS.find(f => f.id === s.propFirmId)
      const tier = firm?.tiers.find(t => t.tierName === s.propFirmTier)
      if (!firm || !tier) { setChallengeStatus(null); return }
      const startBalance = Number(s.challengeStartBalance) || tier.accountSize
      const startDate = s.challengeStartDate || localDay(Date.now())
      const ct = allTimeTrades.filter(t => localDay(t.entry_time) >= startDate)
      const totalPnL = ct.reduce((sum, t) => sum + t.profit_loss, 0)
      const currentBalance = startBalance + totalPnL
      const todayCP = ct.filter(t => localDay(t.entry_time) === localDay(Date.now())).reduce((sum, t) => sum + t.profit_loss, 0)
      setChallengeStatus(computeChallengeStatus(firm, tier, startDate, startBalance, currentBalance, todayCP))
    }
    load()
  }, [user?.id, allTimeTrades])

  if (isLoading) return <AuthenticatedLayout><DashboardSkeleton /></AuthenticatedLayout>
  if (hasError) return <AuthenticatedLayout><PageShell><PageHeader title="Dashboard" /><LoadError what="your trades" /></PageShell></AuthenticatedLayout>

  const noTrades = allTimeTrades.length === 0
  const greeting = (() => {
    const h = new Date().getHours()
    return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
  })()
  const firstName = ((user?.user_metadata as { full_name?: string } | undefined)?.full_name || '').split(' ')[0]

  const cleanShare = trades.length ? (cost.cleanTrades / trades.length) * 100 : 0
  const dateLine = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

  return (
    <AuthenticatedLayout>
      <PageShell>
        <PageHeader
          title={`${greeting}${firstName ? `, ${firstName}` : ''}`}
          description={
            <>
              {dateLine}.{' '}
              {today.count === 0 ? 'No trades yet today.' : (
                <>{plural(today.count, 'trade')} today, <span className={`font-semibold tabular-nums ${moneyTone(today.pnl)}`}>{pnl(today.pnl)}</span>.</>
              )}
            </>
          }
          actions={
            <>
              <DateRangeSelector selectedRange={dateRange} onChange={setDateRange} />
              <Link href="/trades/new" className="btn-primary h-9 whitespace-nowrap py-0">
                <Plus className="h-4 w-4" strokeWidth={2.25} />
                Log trade
              </Link>
            </>
          }
        />

        {challengeStatus && !challengeStatus.isViolated && challengeStatus.dailyDrawdownPercent >= 70 && (
          <Notice icon={<AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />} alert>
            <strong className="font-semibold">You have used {challengeStatus.dailyDrawdownPercent.toFixed(0)}% of today&apos;s loss limit.</strong> This is a good place to stop for the day.
          </Notice>
        )}
        {frozenDates && frozenDates.length > 0 && !noTrades && (
          <Notice icon={<Shield className="h-4 w-4 text-brand-600 dark:text-brand-400" />}>
            Streak freeze used on {frozenDates[frozenDates.length - 1]}. Your {journalStreak.currentStreak}-day streak is safe.
          </Notice>
        )}

        {noTrades ? (
          <>
            {challengeStatus && canUsePropFirm && <ChallengeDashboardWidget status={challengeStatus} trades={trades} />}
            <EmptyState variant="trades" onManualLogClick={() => router.push('/trades/new')} onLoadDemoClick={handleLoadDemoTrades} isDemoLoading={isDemoLoading} />
          </>
        ) : (
          <>
            <GettingStarted trades={allTimeTrades} hasPropRules={Boolean(challengeStatus)} />

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
              <ErrorBoundary>
                <section aria-label="Account balance" className="panel flex flex-col p-5">
                  <div className="mb-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
                    <div>
                      <h2 className="font-sans text-[13px] font-normal tracking-normal text-[var(--fg-subtle)]">Net P&amp;L, {RANGE_LABELS[dateRange].toLowerCase()}</h2>
                      <p className={`mt-1 text-[34px] font-semibold leading-none tracking-[-0.025em] tabular-nums ${moneyTone(metrics.total_pnl)}`}>{pnl(metrics.total_pnl)}</p>
                    </div>
                    <p className="text-[13px] tabular-nums text-[var(--fg-muted)]">
                      {money(initialCapital)} to <span className="font-semibold text-[var(--foreground)]">{money(initialCapital + metrics.total_pnl)}</span>
                    </p>
                  </div>
                  <EquityCurve data={equityPoints} initialCapital={initialCapital} height={320} />
                </section>
              </ErrorBoundary>
              <MistakeReceipt cost={cost} period={RANGE_LABELS[dateRange]} detailsHref="/analytics?tab=mistakes" />
            </div>

            <StatStrip label="Key figures" columns={5}>
              <Stat label="Win rate" value={percent(metrics.win_rate * 100)} hint={run || `${metrics.winning_trades} won, ${metrics.losing_trades} lost`} />
              <Stat label="Profit factor" value={ratio(advancedMetrics?.profitFactor)} hint="Won for every $1 lost" tone={advancedMetrics && advancedMetrics.profitFactor < 1 ? 'text-[var(--loss)]' : ''} />
              <Stat label="Average win / loss" value={<>{money(metrics.avg_win, { decimals: 0 })} <span className="font-normal text-[var(--fg-subtle)]">/</span> {money(Math.abs(metrics.avg_loss), { decimals: 0 })}</>} hint={`${ratio(advancedMetrics?.riskRewardRatio)}R reward for risk`} />
              <Stat label="Deepest drawdown" value={percent(drawdown.percentage)} hint={drawdown.amount > 0 ? `${money(drawdown.amount)} below the peak` : 'Never below the peak'} />
              <Stat label="Clean trades" value={percent(cleanShare, 0)} hint={`${cost.mistakeTrades} of ${trades.length} had a mistake`} className="col-span-2 sm:col-span-1" />
            </StatStrip>

            {challengeStatus && canUsePropFirm && <ChallengeDashboardWidget status={challengeStatus} trades={trades} />}

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
                <Panel title="Recent trades" flush action={<Link href="/trades" className="text-[13px] font-medium text-brand-700 underline-offset-4 hover:underline dark:text-brand-400">All trades</Link>}>
                  {recent.length === 0 ? <EmptyNote>No trades in this period. Pick a longer one above.</EmptyNote> : (
                    <table className="ledger-table">
                      <thead className="sr-only"><tr><th>Symbol</th><th>Side</th><th>Setup</th><th>Mistake</th><th>Date</th><th>Net P&amp;L</th></tr></thead>
                      <tbody>
                        {recent.map(trade => (
                          <tr key={trade.id} data-href onClick={() => router.push(`/trades/${trade.id}`)}>
                            <td>
                              <Link href={`/trades/${trade.id}`} className="font-semibold text-[var(--foreground)]" onClick={e => e.stopPropagation()}>{trade.symbol}</Link>
                              <span className="ml-2 text-[13px] text-[var(--fg-subtle)]">{trade.type}</span>
                            </td>
                            <td className="hidden md:table-cell">{trade.strategy || <span className="text-[var(--fg-subtle)]">No setup</span>}</td>
                            <td className="hidden max-w-[160px] truncate text-amber-700 dark:text-amber-400 sm:table-cell" title={trade.mistakes?.join(', ')}>
                              {trade.mistakes?.[0]}{(trade.mistakes?.length || 0) > 1 ? ` +${trade.mistakes!.length - 1}` : ''}
                            </td>
                            <td className="num">{new Date(trade.entry_time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</td>
                            <td className="num font-semibold"><span className={moneyTone(trade.profit_loss)}>{pnl(trade.profit_loss)}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </Panel>
              <MonthCalendar trades={allTimeTrades} />
            </div>

            {trades.length > 0 && (
              <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
                <Panel title="Setups" flush action={<Link href="/playbook" className="text-[13px] font-medium text-brand-700 underline-offset-4 hover:underline dark:text-brand-400">Playbook</Link>}>
                  <BreakdownTable rows={setups} nameLabel="Setup" empty="Pick a setup when you log a trade, and this shows which ones pay." limit={6} />
                </Panel>
                <Panel title="Symbols" flush action={<Link href="/analytics?tab=breakdown" className="text-[13px] font-medium text-brand-700 underline-offset-4 hover:underline dark:text-brand-400">Full breakdown</Link>}>
                  <BreakdownTable rows={symbols} nameLabel="Symbol" empty="" limit={6} />
                </Panel>
              </div>
            )}
          </>
        )}
      </PageShell>

      {showConfetti && (
        <Confetti width={windowDimensions.width} height={windowDimensions.height} recycle={false} numberOfPieces={160} />
      )}
    </AuthenticatedLayout>
  )
}

function Notice({ icon, children, alert = false }: { icon: React.ReactNode; children: React.ReactNode; alert?: boolean }) {
  return (
    <div role={alert ? 'alert' : undefined} className="panel flex items-start gap-3 px-4 py-3">
      <span className="mt-0.5 shrink-0" aria-hidden="true">{icon}</span>
      <p className="text-sm text-[var(--foreground)]">{children}</p>
    </div>
  )
}
