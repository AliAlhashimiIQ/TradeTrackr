'use client'

import { GettingStarted } from '@/components/dashboard/GettingStarted'
import { usePlan } from '@/hooks/usePlan'
import React, { useEffect, useMemo, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import AuthenticatedLayout from '@/components/layout/AuthenticatedLayout'
import DateRangeSelector, { DateRange } from '@/components/dashboard/DateRangeSelector'
import { useDashboardData } from '@/hooks/useDashboardData'
import { useAuth } from '@/hooks/useAuth'
import { useAccount } from '@/hooks/useAccount'
import type { Trade } from '@/lib/types'
import { useStreak } from '@/hooks/useStreak'
import { calculateMaxDrawdown } from '@/lib/tradeMetrics'
import { detectStreaksAndBehaviors, analyzeTagPerformance } from '@/lib/ai/aiService'
import { isForexPair, formatPips } from '@/lib/forexUtils'
import ErrorBoundary from '@/components/common/ErrorBoundary'
import { DashboardSkeleton } from '@/components/ui/SkeletonLoader'
import EmptyState from '@/components/ui/EmptyState'
import ChallengeDashboardWidget from '@/components/dashboard/ChallengeDashboardWidget'
import { PROP_FIRMS, computeChallengeStatus, ChallengeStatus } from '@/lib/propFirms'
import { supabase } from '@/lib/supabaseClient'
import { addTrade } from '@/lib/tradingApi'
import { useSettings } from '@/providers/SettingsProvider'
import { mutate } from 'swr'
import toast from 'react-hot-toast'
import Confetti from 'react-confetti'
import {
  AlertTriangle, Shield, ArrowUpRight, Eye, ChevronLeft, ChevronRight, Plus
} from 'lucide-react'

// ─── Formatters ───────────────────────────────────────────────────────────────
const fmt = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)

const fmtShort = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n)

// ─── Calendar helpers ─────────────────────────────────────────────────────────
const toYMD = (d: Date) => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const getDaysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate()
const getFirstDay = (y: number, m: number) => new Date(y, m, 1).getDay()

// ─── Domain helpers ───────────────────────────────────────────────────────────
function getStreak(trades: Trade[]): { type: 'win' | 'loss' | 'none'; count: number } {
  if (!trades.length) return { type: 'none', count: 0 }
  const sorted = [...trades].sort((a, b) => new Date(b.entry_time).getTime() - new Date(a.entry_time).getTime())
  const first = sorted[0].profit_loss >= 0 ? 'win' : 'loss'
  let count = 0
  for (const t of sorted) {
    const w = t.profit_loss >= 0 ? 'win' : 'loss'
    if (w === first) count++
    else break
  }
  return { type: first, count }
}

function getPsychScore(trades: Trade[]): number {
  if (!trades.length) return 100
  const withMistakes = trades.filter(t => t.mistakes && t.mistakes.length > 0).length
  return Math.round(((trades.length - withMistakes) / trades.length) * 100)
}

function getBestSession(trades: Trade[]): string {
  if (!trades.length) return 'N/A'
  const buckets: Record<string, { wins: number; total: number }> = {}
  trades.forEach(t => {
    const h = new Date(t.entry_time).getHours()
    const s = h < 8 ? 'Pre-Market' : h < 12 ? 'Morning' : h < 16 ? 'Afternoon' : 'Evening'
    if (!buckets[s]) buckets[s] = { wins: 0, total: 0 }
    buckets[s].total++
    if (t.profit_loss > 0) buckets[s].wins++
  })
  let best = '', bestWR = -1
  for (const [s, b] of Object.entries(buckets)) {
    if (b.total < 2) continue
    const wr = b.wins / b.total
    if (wr > bestWR) { bestWR = wr; best = `${s} (${(wr * 100).toFixed(0)}% WR)` }
  }
  return best || 'N/A'
}

// ─── Mini P&L Calendar Heatmap ───────────────────────────────────────────────
function MiniCalendarHeatmap({ trades }: { trades: Trade[] }) {
  const now = new Date()
  const [viewYear, setViewYear] = useState(now.getFullYear())
  const [viewMonth, setViewMonth] = useState(now.getMonth())

  const dayMap = useMemo(() => {
    const map: Record<string, { pnl: number; count: number }> = {}
    trades.forEach(t => {
      const d = toYMD(new Date(t.entry_time))
      if (!map[d]) map[d] = { pnl: 0, count: 0 }
      map[d].pnl += t.profit_loss
      map[d].count++
    })
    return map
  }, [trades])

  const maxAbsPnL = useMemo(() => {
    const vals = Object.values(dayMap).map(v => Math.abs(v.pnl))
    return Math.max(...vals, 1)
  }, [dayMap])

  const daysInMonth = getDaysInMonth(viewYear, viewMonth)
  const firstDay = getFirstDay(viewYear, viewMonth)
  const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1) }
    else setViewMonth(m => m - 1)
  }
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1) }
    else setViewMonth(m => m + 1)
  }

  const todayStr = toYMD(now)

  // Monthly summary
  const monthlyStats = useMemo(() => {
    let pnl = 0, tradeDays = 0, wins = 0, losses = 0
    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      const day = dayMap[key]
      if (day) {
        pnl += day.pnl
        tradeDays++
        if (day.pnl > 0) wins++
        else losses++
      }
    }
    return { pnl, tradeDays, wins, losses }
  }, [dayMap, viewYear, viewMonth, daysInMonth])

  const cells = []
  for (let i = 0; i < firstDay; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(d)

  return (
    <div className="h-full flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold text-[var(--foreground)]">
          {MONTHS[viewMonth]} {viewYear}
        </h2>
        <div className="flex items-center gap-0.5">
          <button onClick={prevMonth} aria-label="Previous month" className="w-8 h-8 rounded-md flex items-center justify-center text-[var(--fg-subtle)] hover:text-[var(--foreground)] hover:bg-[var(--hover-bg)]">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button onClick={nextMonth} aria-label="Next month" className="w-8 h-8 rounded-md flex items-center justify-center text-[var(--fg-subtle)] hover:text-[var(--foreground)] hover:bg-[var(--hover-bg)]">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <dl className="grid grid-cols-3 divide-x divide-[var(--card-border)] border-y border-[var(--card-border)] py-2.5">
        <div className="px-1">
          <dt className="text-[11px] text-[var(--fg-subtle)]">Month P&amp;L</dt>
          <dd className={`text-sm font-semibold tabular-nums ${monthlyStats.tradeDays === 0 ? 'text-[var(--foreground)]' : monthlyStats.pnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            {monthlyStats.pnl > 0 ? '+' : ''}{fmtShort(monthlyStats.pnl)}
          </dd>
        </div>
        <div className="px-3">
          <dt className="text-[11px] text-[var(--fg-subtle)]">Green days</dt>
          <dd className="text-sm font-semibold tabular-nums text-[var(--foreground)]">{monthlyStats.wins}</dd>
        </div>
        <div className="px-3">
          <dt className="text-[11px] text-[var(--fg-subtle)]">Red days</dt>
          <dd className="text-sm font-semibold tabular-nums text-[var(--foreground)]">{monthlyStats.losses}</dd>
        </div>
      </dl>

      <div>
        <div className="grid grid-cols-7 gap-1 mb-1">
          {DAYS.map((d, i) => (
            <div key={i} className="text-center text-[11px] font-medium text-[var(--fg-subtle)]">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((day, i) => {
            if (!day) return <div key={`e${i}`} className="aspect-square" />
            const key = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
            const data = dayMap[key]
            const isToday = key === todayStr
            const intensity = data ? Math.min(1, Math.abs(data.pnl) / maxAbsPnL) : 0
            const label = data
              ? `${MONTHS[viewMonth]} ${day}: ${data.pnl >= 0 ? '+' : ''}${fmtShort(data.pnl)}, ${data.count} trade${data.count > 1 ? 's' : ''}`
              : `${MONTHS[viewMonth]} ${day}: no trades`

            return (
              <div
                key={key}
                title={label}
                aria-label={label}
                className={`relative aspect-square rounded-[5px] flex items-center justify-center text-[11px] tabular-nums ${
                  data ? '' : 'bg-[var(--surface-2)]'
                } ${isToday ? 'ring-1 ring-inset ring-[var(--foreground)]' : ''}`}
                style={data ? {
                  backgroundColor: data.pnl >= 0
                    ? `color-mix(in srgb, var(--gain) ${14 + intensity * 46}%, transparent)`
                    : `color-mix(in srgb, var(--loss) ${14 + intensity * 46}%, transparent)`,
                } : undefined}
              >
                <span className={data ? 'font-semibold text-[var(--foreground)]' : 'text-[var(--fg-subtle)]'}>{day}</span>
              </div>
            )
          })}
        </div>
      </div>

      <div className="flex items-center gap-4 text-[11px] text-[var(--fg-subtle)] mt-auto">
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: 'color-mix(in srgb, var(--gain) 45%, transparent)' }} />Profit</span>
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: 'color-mix(in srgb, var(--loss) 45%, transparent)' }} />Loss</span>
        <span className="ml-auto">Darker = bigger day</span>
      </div>
    </div>
  )
}

// ─── Equity chart lazy load ───────────────────────────────────────────────────
const EquityAreaChart = dynamic(() => import('@/components/dashboard/EquityAreaChart'), {
  ssr: false,
  loading: () => <div className="h-56 rounded-xl bg-[var(--surface-2)] animate-pulse" />
})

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
  const { streakFreezes, frozenDates } = useSettings()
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
      toast.success('Demo trades injected!')
      setShowConfetti(true)
      setTimeout(() => setShowConfetti(false), 5000)
    } catch (e) {
      console.error(e)
      toast.error('Failed to load demo trades')
    } finally {
      setIsDemoLoading(false)
    }
  }

  useEffect(() => {
    if (!authLoading && !user) router.push('/login')
  }, [authLoading, user, router])

  const { trades, allTimeTrades, metrics, equityData, advancedMetrics, initialCapital, isLoading } = useDashboardData(user?.id, dateRange, selectedAccountIds)

  useEffect(() => {
    if (!isLoading && dateRange === '30d' && trades.length === 0 && allTimeTrades.length > 0) setDateRange('all')
  }, [isLoading, dateRange, trades.length, allTimeTrades.length])

  const equityChartData = useMemo(() =>
    equityData.labels.map((d, i) => ({ date: d, equity: equityData.values[i] })), [equityData])

  const sorted = useMemo(() =>
    [...trades].sort((a, b) => new Date(b.entry_time).getTime() - new Date(a.entry_time).getTime()), [trades])
  const recent = useMemo(() => sorted.slice(0, 6), [sorted])
  const streak = useMemo(() => getStreak(trades), [trades])
  const psychScore = useMemo(() => getPsychScore(trades), [trades])
  const bestSession = useMemo(() => getBestSession(trades), [trades])
  const drawdown = useMemo(() => calculateMaxDrawdown(trades, initialCapital), [trades, initialCapital])
  const behaviors = useMemo(() => detectStreaksAndBehaviors(recent), [recent])
  const tagPerf = useMemo(() => analyzeTagPerformance(recent), [recent])
  const totalPips = useMemo(() => trades.filter(t => isForexPair(t.symbol)).reduce((s, t) => s + (t.pips || 0), 0), [trades])
  const forexCount = useMemo(() => trades.filter(t => isForexPair(t.symbol)).length, [trades])
  const todayTrades = useMemo(() => { const t = new Date().toISOString().split('T')[0]; return trades.filter(t2 => t2.entry_time.startsWith(t)) }, [trades])
  const todayPnL = useMemo(() => todayTrades.reduce((s, t) => s + t.profit_loss, 0), [todayTrades])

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
      const startDate = s.challengeStartDate || new Date().toISOString().slice(0, 10)
      const ct = (trades || []).filter(t => t.entry_time >= startDate)
      const totalPnL = ct.reduce((sum, t) => sum + t.profit_loss, 0)
      const currentBalance = startBalance + totalPnL
      const todayCP = ct.filter(t => t.entry_time.startsWith(new Date().toISOString().slice(0, 10))).reduce((sum, t) => sum + t.profit_loss, 0)
      setChallengeStatus(computeChallengeStatus(firm, tier, startDate, startBalance, currentBalance, todayCP))
    }
    load()
  }, [user?.id, trades])

  if (isLoading) return <AuthenticatedLayout><DashboardSkeleton /></AuthenticatedLayout>

  const noTrades = allTimeTrades.length === 0
  const longCount = trades.filter(t => t.type === 'Long').length
  const shortCount = trades.filter(t => t.type === 'Short').length
  const pf = advancedMetrics?.profitFactor ?? 0
  const rr = advancedMetrics?.riskRewardRatio ?? 0
  const mistakeTrades = trades.filter(t => t.mistakes?.length).length
  const winLossTotal = metrics.avg_win + Math.abs(metrics.avg_loss)
  const greeting = (() => {
    const h = new Date().getHours()
    return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
  })()
  const firstName = ((user?.user_metadata as { full_name?: string } | undefined)?.full_name || '').split(' ')[0]

  return (
    <AuthenticatedLayout>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="px-4 sm:px-6 lg:px-8 py-6 pb-14 space-y-5 max-w-[1600px] mx-auto"
      >

        {/* ─── Header ─── */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-[13px] text-[var(--fg-subtle)]">
              {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
            </p>
            <h1 className="text-2xl sm:text-[28px] font-semibold text-[var(--foreground)] leading-tight mt-0.5">
              {greeting}{firstName ? `, ${firstName}` : ''}
            </h1>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <DateRangeSelector selectedRange={dateRange} onChange={setDateRange} />
            <Link href="/trades/new" className="btn-primary h-9 py-0 whitespace-nowrap">
              <Plus className="w-4 h-4" strokeWidth={2.25} />
              Log trade
            </Link>
          </div>
        </div>

        {/* ─── Alerts ─── */}
        <AnimatePresence>
          {challengeStatus?.isViolated && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              role="alert"
              className="flex items-start gap-3 px-4 py-3 bg-rose-500/[0.07] border border-rose-500/25 rounded-lg">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <p className="text-sm text-[var(--foreground)]"><strong className="font-semibold">Challenge rule broken.</strong> {challengeStatus.violationReason}</p>
            </motion.div>
          )}
          {challengeStatus && !challengeStatus.isViolated && challengeStatus.dailyDrawdownPercent >= 70 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              role="alert"
              className="flex items-start gap-3 px-4 py-3 bg-amber-500/[0.08] border border-amber-500/25 rounded-lg">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <p className="text-sm text-[var(--foreground)]">
                <strong className="font-semibold">You have used {challengeStatus.dailyDrawdownPercent.toFixed(0)}% of today&apos;s loss limit.</strong> This is a good place to stop for the day.
              </p>
            </motion.div>
          )}
          {frozenDates && frozenDates.length > 0 && !noTrades && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="flex items-center gap-3 px-4 py-2.5 bg-[var(--surface-1)] border border-[var(--card-border)] rounded-lg">
              <Shield className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
              <p className="text-[13px] text-[var(--fg-muted)]">
                Streak freeze used on {frozenDates[frozenDates.length - 1]}. Your <span className="font-semibold text-[var(--foreground)] tabular-nums">{journalStreak.currentStreak}-day</span> streak is safe.
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {noTrades ? (
          <div className={`grid gap-5 ${challengeStatus ? 'lg:grid-cols-[1fr_340px]' : ''}`}>
            <EmptyState variant="trades" title="Your journal is empty"
              subtitle="Import your history or log a trade. Your equity curve, P&L calendar and the cost of your mistakes appear as soon as there is data."
              ctaLabel="Log your first trade" ctaHref="/trades/new"
              onManualLogClick={() => router.push('/trades/new')}
              onLoadDemoClick={handleLoadDemoTrades} isDemoLoading={isDemoLoading} />
            {challengeStatus && canUsePropFirm && <ChallengeDashboardWidget status={challengeStatus} trades={trades} />}
          </div>
        ) : (
          <>
            <GettingStarted trades={allTimeTrades} hasPropRules={Boolean(challengeStatus)} />

            {/* ─── KPI ledger strip ─── */}
            <ErrorBoundary>
              <section aria-label="Key metrics" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 rounded-xl border border-[var(--card-border)] bg-[var(--surface-1)] overflow-hidden">
                <Metric
                  label="Net P&L"
                  value={`${metrics.total_pnl > 0 ? '+' : ''}${fmt(metrics.total_pnl)}`}
                  tone={metrics.total_pnl >= 0 ? 'gain' : 'loss'}
                  sub={`${trades.length} trades in range`}
                >
                  <SplitBar
                    left={winLossTotal > 0 ? (metrics.avg_win / winLossTotal) * 100 : 50}
                    leftLabel={`Avg win ${fmtShort(metrics.avg_win)}`}
                    rightLabel={`Avg loss ${fmtShort(Math.abs(metrics.avg_loss))}`}
                    semantic
                  />
                </Metric>
                <Metric
                  label="Win rate"
                  value={`${(metrics.win_rate * 100).toFixed(1)}%`}
                  sub={`${metrics.winning_trades} wins, ${metrics.losing_trades} losses`}
                >
                  <SplitBar left={metrics.win_rate * 100} leftLabel={`${metrics.winning_trades} W`} rightLabel={`${metrics.losing_trades} L`} semantic />
                </Metric>
                <Metric
                  label="Profit factor"
                  value={pf === Infinity ? '∞' : advancedMetrics ? pf.toFixed(2) : '—'}
                  sub={pf >= 1.5 ? 'Strong edge' : pf >= 1 ? 'Profitable, thin edge' : 'Losing more than you win'}
                  tone={pf < 1 ? 'loss' : undefined}
                >
                  <SplitBar left={pf > 0 ? (pf / (pf + 1)) * 100 : 50} leftLabel="Gross profit" rightLabel="Gross loss" semantic />
                </Metric>
                <Metric
                  label="Avg reward : risk"
                  value={advancedMetrics ? `${rr.toFixed(2)}R` : '—'}
                  sub="Target 2.00R"
                >
                  <ProgressBar value={Math.min(100, (rr / 2) * 100)} leftLabel="0R" rightLabel="2R" />
                </Metric>
                <Metric
                  label="Trades"
                  value={metrics.total_trades.toString()}
                  sub={`${longCount} long, ${shortCount} short`}
                  className="col-span-2 sm:col-span-1"
                >
                  <SplitBar left={longCount + shortCount > 0 ? (longCount / (longCount + shortCount)) * 100 : 50} leftLabel="Long" rightLabel="Short" />
                </Metric>
              </section>
            </ErrorBoundary>

            {/* ─── Equity curve + P&L calendar ─── */}
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4">
              <ErrorBoundary>
                <Panel
                  title="Equity curve"
                  description="Account balance after each closed trade"
                  action={
                    <span className={`text-base font-semibold tabular-nums ${metrics.total_pnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                      {metrics.total_pnl >= 0 ? '+' : ''}{fmt(metrics.total_pnl)}
                    </span>
                  }
                >
                  <EquityAreaChart data={equityChartData} initialCapital={initialCapital} />
                </Panel>
              </ErrorBoundary>

              <section className="rounded-xl border border-[var(--card-border)] bg-[var(--surface-1)] p-5">
                <MiniCalendarHeatmap trades={allTimeTrades} />
              </section>
            </div>

            {challengeStatus && canUsePropFirm && <ChallengeDashboardWidget status={challengeStatus} trades={trades} />}

            {/* ─── Discipline strip ─── */}
            <ErrorBoundary>
              <section aria-label="Discipline" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 rounded-xl border border-[var(--card-border)] bg-[var(--surface-1)] overflow-hidden">
                <Metric
                  label="Today"
                  value={`${todayPnL > 0 ? '+' : ''}${fmt(todayPnL)}`}
                  tone={todayTrades.length === 0 ? undefined : todayPnL >= 0 ? 'gain' : 'loss'}
                  sub={todayTrades.length === 0 ? 'No trades yet today' : `${todayTrades.length} trade${todayTrades.length === 1 ? '' : 's'} today`}
                >
                  <p className="text-xs text-[var(--fg-subtle)]">Best session: <span className="text-[var(--fg-muted)] font-medium">{bestSession === 'N/A' ? 'not enough data' : bestSession}</span></p>
                </Metric>
                <Metric
                  label="Clean trades"
                  value={`${psychScore}%`}
                  tone={psychScore < 60 ? 'warn' : undefined}
                  sub={`${mistakeTrades} of ${trades.length} had a mistake`}
                >
                  <ProgressBar value={psychScore} tone={psychScore >= 80 ? 'gain' : psychScore >= 60 ? 'neutral' : 'warn'} leftLabel="Rules followed" />
                </Metric>
                <Metric
                  label="Max drawdown"
                  value={`${drawdown.percentage.toFixed(1)}%`}
                  tone={drawdown.percentage > 10 ? 'loss' : drawdown.percentage > 5 ? 'warn' : undefined}
                  sub={drawdown.amount > 0 ? `${fmt(drawdown.amount)} from peak` : 'No drawdown'}
                >
                  <ProgressBar
                    value={Math.min(100, drawdown.percentage * 10)}
                    tone={drawdown.percentage > 10 ? 'loss' : drawdown.percentage > 5 ? 'warn' : 'neutral'}
                    leftLabel="0%" rightLabel="10% limit"
                  />
                </Metric>
                <Metric
                  label="Current run"
                  value={streak.type === 'none' ? '—' : `${streak.count} ${streak.type === 'win' ? 'win' : 'loss'}${streak.count === 1 ? '' : streak.type === 'win' ? 's' : 'es'}`}
                  tone={streak.type === 'loss' && streak.count >= 2 ? 'loss' : undefined}
                  sub={streak.type === 'loss' && streak.count >= 2 ? 'Cut size or step away' : 'Consecutive results'}
                />
                <Metric
                  label="Journal streak"
                  value={`${journalStreak.currentStreak} day${journalStreak.currentStreak === 1 ? '' : 's'}`}
                  sub={`Best ${journalStreak.longestStreak} days`}
                  className="col-span-2 sm:col-span-1"
                />
              </section>
            </ErrorBoundary>

            {/* ─── Recent trades + insights ─── */}
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-4">
              <section className="rounded-xl border border-[var(--card-border)] bg-[var(--surface-1)] overflow-hidden">
                <div className="flex items-center justify-between px-5 h-14 border-b border-[var(--card-border)]">
                  <h2 className="text-[15px] font-semibold text-[var(--foreground)]">Recent trades</h2>
                  <Link href="/trades" className="text-[13px] font-medium text-brand-600 dark:text-brand-400 hover:underline underline-offset-4 flex items-center gap-1">
                    All trades <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                {recent.length === 0 ? (
                  <div className="p-10 text-center text-sm text-[var(--fg-subtle)]">No trades in this date range.</div>
                ) : (
                  <table className="w-full text-sm">
                    <thead className="sr-only">
                      <tr><th>Symbol</th><th>Side</th><th>Date</th><th>Result</th></tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--card-border)]">
                      {recent.map(trade => {
                        const pos = trade.profit_loss >= 0
                        const isLong = trade.type === 'Long'
                        return (
                          <tr key={trade.id} className="group hover:bg-[var(--hover-bg)] cursor-pointer" onClick={() => router.push(`/trades/${trade.id}`)}>
                            <td className="pl-5 py-3">
                              <Link href={`/trades/${trade.id}`} className="font-semibold text-[var(--foreground)] focus:outline-none focus-visible:underline" onClick={e => e.stopPropagation()}>
                                {trade.symbol}
                              </Link>
                              {trade.mistakes && trade.mistakes.length > 0 && (
                                <span className="ml-2 text-xs text-amber-700 dark:text-amber-400" title={trade.mistakes.join(', ')}>
                                  {trade.mistakes[0]}{trade.mistakes.length > 1 ? ` +${trade.mistakes.length - 1}` : ''}
                                </span>
                              )}
                            </td>
                            <td className="py-3 text-[var(--fg-muted)]">{isLong ? 'Long' : 'Short'}</td>
                            <td className="py-3 text-[var(--fg-subtle)] tabular-nums hidden sm:table-cell">
                              {new Date(trade.entry_time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                              {isForexPair(trade.symbol) && trade.pips != null && (
                                <span className="ml-2">{formatPips(trade.pips)} pips</span>
                              )}
                            </td>
                            <td className={`pr-5 py-3 text-right font-semibold tabular-nums ${pos ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                              {pos ? '+' : ''}{fmt(trade.profit_loss)}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                )}
              </section>

              <div className="space-y-4">
                <Panel title="What to watch" compact>
                  <dl className="space-y-4">
                    <div>
                      <dt className="text-xs font-medium text-[var(--fg-subtle)] flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" /> Behavior
                      </dt>
                      <dd className="text-sm text-[var(--foreground)] mt-1 leading-relaxed">
                        {behaviors.behaviors[0]?.message || 'No revenge trading or overtrading patterns in your recent trades.'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-[var(--fg-subtle)] flex items-center gap-1.5">
                        <Eye className="w-3.5 h-3.5 text-[var(--fg-subtle)]" /> Weakest setup
                      </dt>
                      <dd className="text-sm text-[var(--foreground)] mt-1 leading-relaxed">
                        {tagPerf.worst && tagPerf.worst.count >= 3
                          ? <><span className="font-semibold">{tagPerf.worst.tag}</span> wins {tagPerf.worst.winRate.toFixed(0)}% of the time. Review it in your playbook.</>
                          : 'Tag at least 3 trades per setup to see which one leaks money.'}
                      </dd>
                    </div>
                  </dl>
                </Panel>

                <Panel title="Averages" compact action={<Link href="/analytics" className="text-[13px] font-medium text-brand-600 dark:text-brand-400 hover:underline underline-offset-4">Analytics</Link>}>
                  <dl className="grid grid-cols-3 gap-3">
                    {[
                      { label: 'Avg win', val: fmt(advancedMetrics?.averageWin || 0), cls: 'text-emerald-600 dark:text-emerald-400' },
                      { label: 'Avg loss', val: fmt(advancedMetrics?.averageLoss || 0), cls: 'text-rose-600 dark:text-rose-400' },
                      { label: 'Sharpe', val: (advancedMetrics?.sharpeRatio || 0).toFixed(2), cls: 'text-[var(--foreground)]' },
                    ].map(s => (
                      <div key={s.label}>
                        <dt className="text-xs text-[var(--fg-subtle)]">{s.label}</dt>
                        <dd className={`text-sm font-semibold tabular-nums mt-0.5 ${s.cls}`}>{s.val}</dd>
                      </div>
                    ))}
                    {forexCount > 0 && (
                      <div className="col-span-3 pt-3 border-t border-[var(--card-border)] flex items-center justify-between">
                        <dt className="text-xs text-[var(--fg-subtle)]">Forex pips ({forexCount} trades)</dt>
                        <dd className={`text-sm font-semibold tabular-nums ${totalPips >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>{formatPips(totalPips)}</dd>
                      </div>
                    )}
                  </dl>
                </Panel>
              </div>
            </div>
          </>
        )}
      </motion.div>

      {showConfetti && (
        <Confetti width={windowDimensions.width} height={windowDimensions.height} recycle={false} numberOfPieces={160} />
      )}
    </AuthenticatedLayout>
  )
}

// ─── Presentational primitives ───────────────────────────────────────────────
type Tone = 'gain' | 'loss' | 'warn' | 'neutral'

const toneText: Record<Tone, string> = {
  gain: 'text-emerald-600 dark:text-emerald-400',
  loss: 'text-rose-600 dark:text-rose-400',
  warn: 'text-amber-600 dark:text-amber-400',
  neutral: 'text-[var(--foreground)]',
}

const toneBar: Record<Tone, string> = {
  gain: 'bg-emerald-500',
  loss: 'bg-rose-500',
  warn: 'bg-amber-500',
  neutral: 'bg-[var(--fg-subtle)]',
}

function Metric({ label, value, sub, tone, children, className = '' }: {
  label: string
  value: string
  sub?: string
  tone?: Tone
  children?: React.ReactNode
  className?: string
}) {
  return (
    <div className={`p-4 sm:p-5 flex flex-col border-[var(--card-border)] border-b border-r -mb-px -mr-px ${className}`}>
      <span className="text-[13px] text-[var(--fg-subtle)]">{label}</span>
      <span className={`mt-1 text-[22px] sm:text-[26px] leading-tight font-semibold tabular-nums tracking-tight ${toneText[tone ?? 'neutral']}`}>
        {value}
      </span>
      {sub && <span className="mt-0.5 text-xs text-[var(--fg-subtle)]">{sub}</span>}
      {children && <div className="mt-auto pt-4">{children}</div>}
    </div>
  )
}

function SplitBar({ left, leftLabel, rightLabel, semantic = false }: { left: number; leftLabel: string; rightLabel: string; semantic?: boolean }) {
  const l = Math.max(0, Math.min(100, left))
  return (
    <div className="space-y-1.5">
      <div className="h-1 w-full rounded-full overflow-hidden flex gap-px bg-[var(--surface-3)]">
        <div className={`h-full rounded-l-full ${semantic ? 'bg-emerald-500' : 'bg-[var(--fg-muted)]'}`} style={{ width: `${l}%` }} />
        <div className={`h-full rounded-r-full ${semantic ? 'bg-rose-500' : 'bg-[var(--fg-subtle)] opacity-40'}`} style={{ width: `${100 - l}%` }} />
      </div>
      <div className="flex justify-between text-[11px] text-[var(--fg-subtle)] tabular-nums">
        <span>{leftLabel}</span><span>{rightLabel}</span>
      </div>
    </div>
  )
}

function ProgressBar({ value, tone = 'neutral', leftLabel, rightLabel }: { value: number; tone?: Tone; leftLabel?: string; rightLabel?: string }) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className="space-y-1.5">
      <div className="h-1 w-full rounded-full bg-[var(--surface-3)] overflow-hidden">
        <div className={`h-full rounded-full ${tone === 'neutral' ? 'bg-brand-600 dark:bg-brand-400' : toneBar[tone]}`} style={{ width: `${v}%` }} />
      </div>
      {(leftLabel || rightLabel) && (
        <div className="flex justify-between text-[11px] text-[var(--fg-subtle)] tabular-nums">
          <span>{leftLabel}</span><span>{rightLabel}</span>
        </div>
      )}
    </div>
  )
}

function Panel({ title, description, action, children, compact = false }: {
  title: string
  description?: string
  action?: React.ReactNode
  children: React.ReactNode
  compact?: boolean
}) {
  return (
    <section className={`rounded-xl border border-[var(--card-border)] bg-[var(--surface-1)] ${compact ? 'p-4' : 'p-5'}`}>
      <div className={`flex items-start justify-between gap-4 ${compact ? 'mb-3' : 'mb-4'}`}>
        <div>
          <h2 className="text-[15px] font-semibold text-[var(--foreground)]">{title}</h2>
          {description && <p className="text-[13px] text-[var(--fg-subtle)] mt-0.5">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}
