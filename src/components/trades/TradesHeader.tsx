import React from 'react';
import { Trade } from '@/lib/types';

export interface TradesHeaderProps {
  quickMetrics: {
    winRate: number;
    profitFactor: number;
    totalPnL: number;
    avgWin: number;
    avgLoss: number;
    tradesPerWeek: number;
  };
  tradesCount: number;
  filteredTradesCount: number;
  filteredTrades: Trade[];
  onLogTradeClick: () => void;
  showFilters: boolean;
  onToggleFilters: () => void;
  formatCurrency: (value: number) => string;
}

export const TradesHeader: React.FC<TradesHeaderProps> = React.memo(({
  quickMetrics,
  tradesCount,
  filteredTradesCount,
  filteredTrades,
  onLogTradeClick,
  showFilters,
  onToggleFilters,
  formatCurrency,
}) => {
  const wins = Math.round((quickMetrics.winRate / 100) * filteredTradesCount);
  const losses = filteredTradesCount - wins;
  const longCount = filteredTrades.filter(t => t.type === 'Long').length;
  const shortCount = filteredTrades.filter(t => t.type === 'Short').length;
  const sideTotal = longCount + shortCount;
  const absAvgLoss = Math.abs(quickMetrics.avgLoss);
  const avgTotal = quickMetrics.avgWin + absAvgLoss;
  const pf = quickMetrics.profitFactor;
  const pfNote = filteredTradesCount === 0
    ? 'No closed trades yet'
    : pf >= 2 ? 'Strong edge' : pf >= 1 ? 'Profitable, thin edge' : 'Losing more than you win';
  const pnlTone = quickMetrics.totalPnL > 0 ? 'text-gain-600 dark:text-gain-400' : quickMetrics.totalPnL < 0 ? 'text-loss-600 dark:text-loss-400' : 'text-[var(--foreground)]';

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-[28px] leading-tight font-semibold text-[var(--foreground)]">Trades</h1>
          <p className="text-sm text-[var(--fg-muted)] mt-1">
            Every closed trade with its numbers. Filter, tag and review the ones that cost you.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleFilters}
            aria-pressed={showFilters}
            className={`btn-secondary h-10 px-3.5 ${showFilters ? '!border-brand-500/50 !text-brand-700 dark:!text-brand-300 !bg-brand-500/[0.06]' : ''}`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.75" d="M4 6h16M7 12h10M10 18h4" />
            </svg>
            Filters
          </button>
          <button type="button" onClick={onLogTradeClick} className="btn-primary h-10 px-4">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 5v14M5 12h14" />
            </svg>
            Log trade
          </button>
        </div>
      </div>

      <section aria-label="Trade summary" className="card !p-0 grid grid-cols-2 lg:grid-cols-4 mb-6 divide-[var(--hairline)] [&>*]:border-[var(--hairline)] [&>*:nth-child(odd)]:border-r lg:[&>*]:border-r lg:[&>*:last-child]:border-r-0 [&>*:nth-child(-n+2)]:border-b lg:[&>*]:border-b-0">
        <LedgerCell label="Net P&L">
          <p className={`text-[26px] leading-none font-semibold tabular-nums ${pnlTone}`}>{formatCurrency(quickMetrics.totalPnL)}</p>
          <div className="mt-4 h-1.5 w-full rounded-full overflow-hidden flex bg-[var(--surface-2)]" aria-hidden="true">
            <div className="h-full bg-gain-500" style={{ width: `${avgTotal > 0 ? (quickMetrics.avgWin / avgTotal) * 100 : 50}%` }} />
            <div className="h-full bg-loss-500" style={{ width: `${avgTotal > 0 ? (absAvgLoss / avgTotal) * 100 : 50}%` }} />
          </div>
          <div className="mt-2 flex justify-between text-xs text-[var(--fg-subtle)] tabular-nums">
            <span>Avg win <span className="text-gain-600 dark:text-gain-400 font-medium">{formatCurrency(quickMetrics.avgWin)}</span></span>
            <span>Avg loss <span className="text-loss-600 dark:text-loss-400 font-medium">-{formatCurrency(absAvgLoss)}</span></span>
          </div>
        </LedgerCell>

        <LedgerCell label="Win rate">
          <p className="text-[26px] leading-none font-semibold tabular-nums text-[var(--foreground)]">{quickMetrics.winRate.toFixed(1)}%</p>
          <div className="mt-4 h-1.5 w-full rounded-full overflow-hidden bg-[var(--surface-2)]" aria-hidden="true">
            <div className="h-full bg-[var(--foreground)] opacity-70" style={{ width: `${Math.min(100, Math.max(0, quickMetrics.winRate))}%` }} />
          </div>
          <p className="mt-2 text-xs text-[var(--fg-subtle)] tabular-nums">{wins} won, {losses} lost</p>
        </LedgerCell>

        <LedgerCell label="Profit factor">
          <p className={`text-[26px] leading-none font-semibold tabular-nums ${filteredTradesCount > 0 && pf < 1 ? 'text-loss-600 dark:text-loss-400' : 'text-[var(--foreground)]'}`}>{pf.toFixed(2)}</p>
          <p className="mt-4 text-xs text-[var(--fg-muted)]">{pfNote}</p>
          <p className="mt-1 text-xs text-[var(--fg-subtle)]">Gross profit divided by gross loss</p>
        </LedgerCell>

        <LedgerCell label="Trades">
          <p className="text-[26px] leading-none font-semibold tabular-nums text-[var(--foreground)]">{tradesCount}</p>
          <div className="mt-4 h-1.5 w-full rounded-full overflow-hidden flex bg-[var(--surface-2)]" aria-hidden="true">
            <div className="h-full bg-brand-500" style={{ width: `${sideTotal > 0 ? (longCount / sideTotal) * 100 : 50}%` }} />
            <div className="h-full bg-[var(--fg-subtle)] opacity-50" style={{ width: `${sideTotal > 0 ? (shortCount / sideTotal) * 100 : 50}%` }} />
          </div>
          <div className="mt-2 flex justify-between text-xs text-[var(--fg-subtle)] tabular-nums">
            <span>Long {longCount}</span>
            <span>Short {shortCount}</span>
          </div>
        </LedgerCell>
      </section>
    </>
  );
});

TradesHeader.displayName = 'TradesHeader';

function LedgerCell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="p-5 min-w-0">
      <p className="text-xs font-medium text-[var(--fg-subtle)] mb-3">{label}</p>
      {children}
    </div>
  );
}

export default TradesHeader;
