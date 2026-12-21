'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Download, SlidersHorizontal, X } from 'lucide-react';
import AdvancedFilters, { FilterOptions } from '@/components/analytics/AdvancedFilters';
import ExportData from '@/components/analytics/ExportData';
import PropFirmAnalyticsTab from '@/components/analytics/PropFirmAnalyticsTab';
import { PlanGate } from '@/components/billing/PlanGate';
import BreakdownTable from '@/components/charts/BreakdownTable';
import AIInsights from '@/components/dashboard/AIInsights';
import DateRangeSelector from '@/components/dashboard/DateRangeSelector';
import MistakeReceipt from '@/components/dashboard/MistakeReceipt';
import AuthenticatedLayout from '@/components/layout/AuthenticatedLayout';
import EmptyState from '@/components/ui/EmptyState';
import { EmptyNote, LoadError, PageHeader, PageShell, PageTabs, Panel, Stat, StatStrip } from '@/components/ui/Page';
import { AnalyticsSkeleton } from '@/components/ui/SkeletonLoader';
import { useAccount } from '@/hooks/useAccount';
import { useAuth } from '@/hooks/useAuth';
import { usePlan } from '@/hooks/usePlan';
import { useTrades } from '@/hooks/useTrades';
import { buildFindings } from '@/lib/findings';
import { formatPips, isForexPair } from '@/lib/forexUtils';
import { localDay, money, moneyTone, percent, plural, pnl, ratio } from '@/lib/format';
import { calculateMistakeCost } from '@/lib/mistakeCost';
import { ChallengeStatus, computeChallengeStatus, PROP_FIRMS } from '@/lib/propFirms';
import { supabase } from '@/lib/supabaseClient';
import {
  calculatePerformanceMetrics,
  calculateWinRate,
  generateEquityCurveData,
  generateMonthlyPerformanceData,
  generatePerformanceHeatmapData,
  generatePnLDistributionData,
  generateStrategyPerformanceData,
  generateSymbolPerformanceData,
  generateTimeOfDayPerformanceData,
  generateTradeTypePerformanceData,
} from '@/lib/tradeMetrics';
import type { Trade } from '@/lib/types';

// Each chart is its own chunk, loaded when a tab needs it.
const chartLoading = () => <div className="h-[240px]" aria-busy="true" />;
const EquityCurve = dynamic(() => import('@/components/charts/EquityCurve'), { ssr: false, loading: chartLoading });
const ResultDistribution = dynamic(() => import('@/components/charts/ResultDistribution'), { ssr: false, loading: chartLoading });
const MonthlyPerformance = dynamic(() => import('@/components/charts/MonthlyPerformance'), { ssr: false, loading: chartLoading });
const DrawdownChart = dynamic(() => import('@/components/charts/DrawdownChart'), { ssr: false, loading: chartLoading });
const PerformanceHeatmap = dynamic(() => import('@/components/charts/PerformanceHeatmap'), { ssr: false, loading: chartLoading });

type TimePeriod = '7d' | '30d' | '90d' | '1y' | 'all';
type Tab = 'overview' | 'breakdown' | 'mistakes' | 'propfirm';

const TABS: { value: Tab; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'breakdown', label: 'Breakdown' },
  { value: 'mistakes', label: 'Mistakes' },
  { value: 'propfirm', label: 'Prop firm' },
];

const PERIOD_LABELS: Record<TimePeriod, string> = {
  '7d': 'Last 7 days', '30d': 'Last 30 days', '90d': 'Last 90 days', '1y': 'Last 12 months', all: 'All time',
};

// Helper function to filter trades by time period
const filterTradesByTimePeriod = (trades: Trade[], period: TimePeriod): Trade[] => {
  if (period === 'all') return trades;

  const now = new Date();
  let cutoffDate: Date;

  switch (period) {
    case '7d':
      cutoffDate = new Date(now.setDate(now.getDate() - 7));
      break;
    case '30d':
      cutoffDate = new Date(now.setDate(now.getDate() - 30));
      break;
    case '90d':
      cutoffDate = new Date(now.setDate(now.getDate() - 90));
      break;
    case '1y':
      cutoffDate = new Date(now.setFullYear(now.getFullYear() - 1));
      break;
    default:
      return trades;
  }

  return trades.filter(trade => new Date(trade.entry_time) >= cutoffDate);
};

// Helper function to apply advanced filters
const applyAdvancedFilters = (trades: Trade[], filters: FilterOptions): Trade[] => {
  return trades.filter(trade => {
    // Filter by symbols
    if (filters.symbols.length > 0 && !filters.symbols.includes(trade.symbol)) {
      return false;
    }

    // Filter by strategies
    if (filters.strategies.length > 0 && (!trade.strategy || !filters.strategies.includes(trade.strategy))) {
      return false;
    }

    // Filter by trade types
    if (filters.tradeTypes.length > 0 && !filters.tradeTypes.includes(trade.type)) {
      return false;
    }

    // Filter by date range
    if (filters.dateRange.start) {
      if (localDay(trade.entry_time) < filters.dateRange.start) return false;
    }

    if (filters.dateRange.end) {
      if (localDay(trade.entry_time) > filters.dateRange.end) return false;
    }

    // Filter by profit range
    if (filters.profitRange.min !== null && trade.profit_loss < filters.profitRange.min) {
      return false;
    }

    if (filters.profitRange.max !== null && trade.profit_loss > filters.profitRange.max) {
      return false;
    }

    // Filter by tags
    if (filters.tags.length > 0) {
      if (!trade.tags || !trade.tags.some(tag => filters.tags.includes(tag))) {
        return false;
      }
    }

    return true;
  });
};

/** One removable chip per kind of filter that is switched on. */
function activeFilterChips(filters: FilterOptions): { label: string; without: FilterOptions }[] {
  const { symbols, strategies, tradeTypes, tags, dateRange, profitRange } = filters;
  const list = (items: string[]) => (items.length > 2 ? `${items.slice(0, 2).join(', ')} and ${items.length - 2} more` : items.join(', '));
  return [
    symbols.length > 0 && { label: list(symbols), without: { ...filters, symbols: [] } },
    strategies.length > 0 && { label: list(strategies), without: { ...filters, strategies: [] } },
    tradeTypes.length > 0 && { label: `${tradeTypes.join(' and ')} only`, without: { ...filters, tradeTypes: [] } },
    tags.length > 0 && { label: `Tagged ${list(tags)}`, without: { ...filters, tags: [] } },
    (dateRange.start || dateRange.end) && {
      label: dateRange.start && dateRange.end ? `${dateRange.start} to ${dateRange.end}` : dateRange.start ? `From ${dateRange.start}` : `Until ${dateRange.end}`,
      without: { ...filters, dateRange: { start: null, end: null } },
    },
    (profitRange.min !== null || profitRange.max !== null) && {
      label: profitRange.min !== null && profitRange.max !== null
        ? `P&L ${money(profitRange.min, { decimals: 0 })} to ${money(profitRange.max, { decimals: 0 })}`
        : profitRange.min !== null ? `P&L from ${money(profitRange.min, { decimals: 0 })}` : `P&L up to ${money(profitRange.max, { decimals: 0 })}`,
      without: { ...filters, profitRange: { min: null, max: null } },
    },
  ].filter(Boolean) as { label: string; without: FilterOptions }[];
}

export default function AnalyticsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const { selectedAccountIds } = useAccount();
  const { trades: allTrades, initialCapital, isLoading, error: loadError, mutate: reload } = useTrades('all', selectedAccountIds);
  const [timePeriod, setTimePeriod] = useState<TimePeriod>('30d');
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [activeFilters, setActiveFilters] = useState<FilterOptions | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [challengeStatus, setChallengeStatus] = useState<ChallengeStatus | null>(null);

  useEffect(() => {
    if (!authLoading && !user) router.push('/login');
  }, [user, authLoading, router]);

  // Links such as /analytics?tab=mistakes open that tab, and switching tabs keeps the address in step.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('tab');
    if (TABS.some(t => t.value === wanted)) setActiveTab(wanted as Tab);
  }, []);
  const openTab = (tab: Tab) => {
    setActiveTab(tab);
    window.history.replaceState(null, '', tab === 'overview' ? '/analytics' : `/analytics?tab=${tab}`);
  };

  // Nothing in the last 30 days but older trades exist: show those instead of an empty page.
  useEffect(() => {
    if (!isLoading && allTrades.length > 0 && filterTradesByTimePeriod(allTrades, '30d').length === 0) setTimePeriod('all');
  }, [isLoading, allTrades]);

  useEffect(() => {
    if (!user?.id || isLoading) return;
    let active = true;
    const loadChallenge = async () => {
      const { data } = await supabase.from('profiles').select('settings').eq('id', user.id).single();
      const s = (data?.settings || {}) as { propFirmId?: string; propFirmTier?: string; challengeStartBalance?: number | string; challengeStartDate?: string };
      const firm = PROP_FIRMS.find(f => f.id === s.propFirmId);
      const tier = firm?.tiers.find(t => t.tierName === s.propFirmTier);
      if (!active) return;
      if (!firm || !tier) { setChallengeStatus(null); return; }
      const today = localDay(Date.now());
      const startBalance = Number(s.challengeStartBalance) || tier.accountSize;
      const startDate = s.challengeStartDate || today;
      const inChallenge = allTrades.filter((t: Trade) => localDay(t.entry_time) >= startDate);
      const sum = (list: Trade[]) => list.reduce((total, t) => total + t.profit_loss, 0);
      setChallengeStatus(computeChallengeStatus(firm, tier, startDate, startBalance, startBalance + sum(inChallenge), sum(inChallenge.filter(t => localDay(t.entry_time) === today))));
    };
    loadChallenge().catch(error => console.error('Could not load challenge rules:', error));
    return () => { active = false; };
  }, [user?.id, allTrades, isLoading]);

  const trades = useMemo(() => {
    const inPeriod = filterTradesByTimePeriod(allTrades, timePeriod);
    return activeFilters ? applyAdvancedFilters(inPeriod, activeFilters) : inPeriod;
  }, [allTrades, timePeriod, activeFilters]);

  const data = useMemo(() => ({
    metrics: trades.length ? calculatePerformanceMetrics(trades, initialCapital) : null,
    equity: generateEquityCurveData(trades, initialCapital),
    distribution: generatePnLDistributionData(trades, 10),
    months: generateMonthlyPerformanceData(trades),
    setups: generateStrategyPerformanceData(trades),
    symbols: generateSymbolPerformanceData(trades),
    sides: generateTradeTypePerformanceData(trades),
    sessions: generateTimeOfDayPerformanceData(trades),
    heatmap: generatePerformanceHeatmapData(trades),
    cost: calculateMistakeCost(trades),
  }), [trades, initialCapital]);

  if (authLoading || isLoading) {
    return <AuthenticatedLayout><AnalyticsSkeleton /></AuthenticatedLayout>;
  }
  if (loadError) {
    return <AuthenticatedLayout><PageShell><PageHeader title="Analytics" /><LoadError what="your trades" onRetry={() => reload()} /></PageShell></AuthenticatedLayout>;
  }
  if (!user) return null;

  const chips = activeFilters ? activeFilterChips(activeFilters) : [];

  return (
    <AuthenticatedLayout>
      <PageShell>
        <PageHeader
          title="Analytics"
          description={`Where you make money, where you lose it and what to fix first. ${plural(trades.length, 'trade')}, ${PERIOD_LABELS[timePeriod].toLowerCase()}.`}
          actions={
            <>
              <DateRangeSelector selectedRange={timePeriod} onChange={setTimePeriod} />
              <button type="button" onClick={() => setShowFilters(true)} className="btn-secondary h-9 px-3 py-0">
                <SlidersHorizontal className="h-4 w-4" strokeWidth={1.75} />Filters
              </button>
              <button type="button" onClick={() => setShowExport(true)} className="btn-secondary h-9 px-3 py-0">
                <Download className="h-4 w-4" strokeWidth={1.75} />Export
              </button>
            </>
          }
        />

        <PageTabs label="Analytics sections" options={TABS} value={activeTab} onChange={openTab} />

        {chips.length > 0 && activeTab !== 'propfirm' && (
          <div className="flex flex-wrap items-center gap-2">
            {chips.map(chip => (
              <button key={chip.label} type="button" className="chip" onClick={() => setActiveFilters(activeFilterChips(chip.without).length ? chip.without : null)} aria-label={`Remove filter: ${chip.label}`}>
                {chip.label}<X className="h-3.5 w-3.5" />
              </button>
            ))}
            <button type="button" onClick={() => setActiveFilters(null)} className="px-2 text-[13px] font-medium text-[var(--fg-muted)] hover:text-[var(--foreground)]">Clear filters</button>
          </div>
        )}

        {activeTab === 'propfirm' ? (
          <PlanGate feature="propFirm"><PropFirmAnalyticsTab trades={allTrades} challengeStatus={challengeStatus} /></PlanGate>
        ) : trades.length === 0 ? (
          allTrades.length === 0
            ? <EmptyState variant="analytics" />
            : <Panel><EmptyNote>No trades match this period and these filters. Pick a longer period or clear the filters.</EmptyNote></Panel>
        ) : (
          <>
            {activeTab === 'overview' && <Overview trades={trades} data={data} initialCapital={initialCapital} onOpenMistakes={() => openTab('mistakes')} />}
            {activeTab === 'breakdown' && <Breakdown data={data} />}
            {activeTab === 'mistakes' && <Mistakes trades={trades} data={data} initialCapital={initialCapital} period={PERIOD_LABELS[timePeriod]} />}
          </>
        )}
      </PageShell>

      <AdvancedFilters isOpen={showFilters} onClose={() => setShowFilters(false)} onApplyFilters={f => setActiveFilters(activeFilterChips(f).length ? f : null)} trades={allTrades} />
      <ExportData
        isOpen={showExport}
        onClose={() => setShowExport(false)}
        trades={trades}
        metrics={data.metrics}
        equityCurveData={data.equity}
        distributionData={data.distribution}
        monthlyData={data.months}
        strategyData={data.setups}
        symbolData={data.symbols}
        tradeTypeData={data.sides}
        heatmapData={data.heatmap}
      />
    </AuthenticatedLayout>
  );
}

interface AnalyticsData {
  metrics: ReturnType<typeof calculatePerformanceMetrics> | null;
  equity: ReturnType<typeof generateEquityCurveData>;
  months: ReturnType<typeof generateMonthlyPerformanceData>;
  setups: ReturnType<typeof generateStrategyPerformanceData>;
  symbols: ReturnType<typeof generateSymbolPerformanceData>;
  sides: ReturnType<typeof generateTradeTypePerformanceData>;
  sessions: ReturnType<typeof generateTimeOfDayPerformanceData>;
  heatmap: ReturnType<typeof generatePerformanceHeatmapData>;
  cost: ReturnType<typeof calculateMistakeCost>;
}

const mistakeRows = (trades: Trade[], cost: AnalyticsData['cost']) => cost.lines.map(line => ({
  name: line.mistake,
  trades: line.trades,
  winRate: calculateWinRate(trades.filter(t => t.mistakes?.some(m => m.trim() === line.mistake))),
  pnL: line.net,
}));

const toPoints = (equity: AnalyticsData['equity']) => equity.map(p => ({ date: p.date, value: p.equity }));

function Overview({ trades, data, initialCapital, onOpenMistakes }: { trades: Trade[]; data: AnalyticsData; initialCapital: number; onOpenMistakes: () => void }) {
  const { can } = usePlan();
  const advanced = can('advancedStats');
  const findings = useMemo(() => buildFindings(trades), [trades]);
  const m = data.metrics;
  if (!m) return null;
  const forex = trades.filter(t => isForexPair(t.symbol));
  const pips = forex.reduce((sum, t) => sum + (t.pips || 0), 0);
  const proOnly = <Link href="/settings?tab=billing" className="text-base font-medium tracking-normal text-brand-700 hover:underline dark:text-brand-400">See in Pro</Link>;

  return (
    <>
      <section aria-label="What stands out" className="panel overflow-hidden">
        <dl className="stat-grid grid md:grid-cols-3">
          {findings.map(f => (
            <div key={f.label} className="px-5 py-4">
              <dt className="text-[13px] text-[var(--fg-subtle)]">{f.label}</dt>
              <dd className="mt-1 text-lg font-semibold tracking-[-0.01em] text-[var(--foreground)]">{f.name}</dd>
              <dd className="mt-0.5 text-[13px] leading-relaxed tabular-nums text-[var(--fg-muted)]">{f.detail}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Panel title="Account balance" description="After each day with a closed trade. The dashed line is where you started.">
        <EquityCurve data={toPoints(data.equity)} initialCapital={initialCapital} height={320} />
      </Panel>

      <StatStrip label="Key figures" columns={4}>
        <Stat label="Net P&L" value={pnl(m.totalPnL)} tone={moneyTone(m.totalPnL)} hint={forex.length ? `${formatPips(pips)} pips on ${plural(forex.length, 'forex trade')}` : `${plural(m.totalTrades, 'trade')}`} />
        <Stat label="Win rate" value={percent(m.winRate)} hint={`${m.winningTrades} won, ${m.losingTrades} lost${m.breakEvenTrades ? `, ${m.breakEvenTrades} flat` : ''}`} />
        <Stat label="Profit factor" value={ratio(m.profitFactor)} hint="Won for every $1 lost" />
        <Stat label="Average trade" value={pnl(m.expectedValue)} tone={moneyTone(m.expectedValue)} hint="What one trade is worth to you" />
        <Stat label="Average win / loss" value={<>{money(m.averageWin, { decimals: 0 })} <span className="font-normal text-[var(--fg-subtle)]">/</span> {money(m.averageLoss, { decimals: 0 })}</>} hint={`${ratio(m.riskRewardRatio)}R reward for risk`} />
        <Stat label="Biggest win / loss" value={<>{money(m.largestWin, { decimals: 0 })} <span className="font-normal text-[var(--fg-subtle)]">/</span> {money(Math.abs(m.largestLoss), { decimals: 0 })}</>} hint="Single trade" />
        <Stat label="Sharpe ratio" value={advanced ? ratio(m.sharpeRatio) : proOnly} hint="Return for all swings" />
        <Stat label="Sortino ratio" value={advanced ? ratio(m.sortinoRatio) : proOnly} hint="Return for downside swings only" />
      </StatStrip>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Drawdown" description={`Deepest point was ${percent(m.maxDrawdownPercent)}, or ${money(m.maxDrawdown)}, below the peak.`}>
          <DrawdownChart data={data.equity} />
        </Panel>
        <Panel title="Month by month" description="Net P&L per calendar month.">
          <MonthlyPerformance data={data.months} />
        </Panel>
        <Panel title="Size of your results" description="How many trades ended in each range.">
          <ResultDistribution results={trades.map(t => t.profit_loss)} />
        </Panel>
        <Panel title="Mistakes" description="Net result of the trades tagged with each one." flush action={<button type="button" onClick={onOpenMistakes} className="text-[13px] font-medium text-brand-700 underline-offset-4 hover:underline dark:text-brand-400">See the cost</button>}>
          <BreakdownTable rows={mistakeRows(trades, data.cost)} nameLabel="Mistake" empty="No mistakes tagged in this period. Tag them on a trade to see what each one costs." limit={5} />
        </Panel>
      </div>

      <PlanGate feature="aiCoach" variant="compact">
        <AIInsights trades={trades} />
      </PlanGate>
    </>
  );
}

function Breakdown({ data }: { data: AnalyticsData }) {
  return (
    <>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Panel title="Setups" flush>
          <BreakdownTable rows={data.setups.map(({ strategy, ...row }) => ({ ...row, name: strategy }))} nameLabel="Setup" empty="Add a setup to your trades to compare them." />
        </Panel>
        <Panel title="Symbols" flush>
          <BreakdownTable rows={data.symbols.map(({ symbol, ...row }) => ({ ...row, name: symbol }))} nameLabel="Symbol" empty="No symbols yet." />
        </Panel>
        <Panel title="Time of day" description="By entry time, in your time zone." flush>
          <BreakdownTable rows={data.sessions.map(({ timeSlot, ...row }) => ({ ...row, name: timeSlot }))} nameLabel="Session" empty="No trades yet." />
        </Panel>
        <Panel title="Long and short" description="Whether you are better at one side." flush>
          <BreakdownTable rows={data.sides.filter(s => s.trades > 0).map(({ type, ...row }) => ({ ...row, name: type }))} nameLabel="Side" empty="No trades yet." />
        </Panel>
      </div>
      <Panel title="Day and hour" description="Net P&L by weekday and entry hour. Stronger colour means a bigger result.">
        <PerformanceHeatmap data={data.heatmap} />
      </Panel>
    </>
  );
}

function Mistakes({ trades, data, initialCapital, period }: { trades: Trade[]; data: AnalyticsData; initialCapital: number; period: string }) {
  const { cost } = data;
  // Mistakes left in. Everything starts taken out, so the page opens on the full answer.
  const [kept, setKept] = useState<string[]>([]);
  const removed = cost.lines.map(l => l.mistake).filter(name => !kept.includes(name));

  const simulated = useMemo(
    () => trades.filter(t => !(t.mistakes || []).some(m => m.trim() && !kept.includes(m.trim()))),
    [trades, kept],
  );
  const after = useMemo(() => calculatePerformanceMetrics(simulated, initialCapital), [simulated, initialCapital]);
  const simulatedPoints = useMemo(() => toPoints(generateEquityCurveData(simulated, initialCapital)), [simulated, initialCapital]);
  const before = data.metrics;

  if (cost.lines.length === 0 || !before) {
    return (
      <Panel>
        <EmptyNote>No mistakes tagged in this period. Open a trade, tag what went wrong, and this page shows what it cost you.</EmptyNote>
      </Panel>
    );
  }

  const averageClean = cost.cleanTrades ? cost.cleanNet / cost.cleanTrades : null;
  const averageMistake = cost.mistakeNet / cost.mistakeTrades;

  return (
    <>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="order-2 min-w-0 space-y-5 xl:order-1">
        <PlanGate feature="whatIf">
          <Panel title="What if you had not done it?" description="Pick mistakes to take out. The dashed line is your account without those trades.">
            <div className="mb-5 flex flex-wrap gap-1.5" role="group" aria-label="Mistakes to take out">
              {cost.lines.map(line => {
                const out = removed.includes(line.mistake);
                return (
                  <button key={line.mistake} type="button" aria-pressed={out} className={`chip ${out ? 'chip-on' : ''}`} onClick={() => setKept(list => (out ? [...list, line.mistake] : list.filter(m => m !== line.mistake)))}>
                    {line.mistake}<span className={`tabular-nums ${moneyTone(line.net)}`}>{pnl(line.net, 0)}</span>
                  </button>
                );
              })}
            </div>
            <dl className="mb-5 grid grid-cols-3 gap-4">
              <Change label="Net P&L" from={pnl(before.totalPnL, 0)} to={pnl(after.totalPnL, 0)} tone={moneyTone(after.totalPnL)} changed={removed.length > 0} />
              <Change label="Win rate" from={percent(before.winRate)} to={percent(after.winRate)} changed={removed.length > 0} />
              <Change label="Profit factor" from={ratio(before.profitFactor)} to={ratio(after.profitFactor)} changed={removed.length > 0} />
            </dl>
            <EquityCurve data={toPoints(data.equity)} simulatedData={removed.length > 0 ? simulatedPoints : []} initialCapital={initialCapital} height={280} />
          </Panel>
        </PlanGate>
          <Panel title="Every mistake" flush>
            <BreakdownTable rows={mistakeRows(trades, cost)} nameLabel="Mistake" empty="" />
          </Panel>
        </div>
        <div className="order-1 min-w-0 space-y-5 xl:order-2">
          <MistakeReceipt cost={cost} period={period} maxLines={8} />
      <StatStrip label="Clean trades against mistakes" columns={2}>
        <Stat label="Average clean trade" value={pnl(averageClean)} tone={moneyTone(averageClean)} hint={plural(cost.cleanTrades, 'trade')} />
        <Stat label="Average with a mistake" value={pnl(averageMistake)} tone={moneyTone(averageMistake)} hint={plural(cost.mistakeTrades, 'trade')} />
        <Stat label="Clean trades" value={percent((cost.cleanTrades / trades.length) * 100, 0)} hint="Followed every rule" />
        <Stat label="Most common" value={<span className="block whitespace-normal text-base leading-snug">{[...cost.lines].sort((a, b) => b.trades - a.trades)[0].mistake}</span>} hint={plural(Math.max(...cost.lines.map(l => l.trades)), 'trade')} />
      </StatStrip>
        </div>
      </div>
    </>
  );
}

function Change({ label, from, to, tone = 'text-[var(--foreground)]', changed }: { label: string; from: string; to: string; tone?: string; changed: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-[var(--fg-subtle)]">{label}</dt>
      <dd className={`mt-0.5 text-xl font-semibold tabular-nums tracking-tight ${tone}`}>{to}</dd>
      {changed && <dd className="text-xs tabular-nums text-[var(--fg-subtle)]">was {from}</dd>}
    </div>
  );
}
