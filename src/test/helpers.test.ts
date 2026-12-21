import { describe, it, expect } from 'vitest';
import { localDay, money, moneyAxis, plural, pnl, price, ratio } from '@/lib/format';
import { calculateMistakeCost } from '@/lib/mistakeCost';
import { buildFindings, MIN_SAMPLE } from '@/lib/findings';
import { CHALLENGE_RUNS, simulateChallenge } from '@/lib/challengeSim';
import { chunk, fetchAllRows, PAGE_ROWS } from '@/lib/fetchAllRows';
import { tradeKey } from '@/lib/tradeKey';
import { calculateEquityCurve, calculateMaxDrawdown } from '@/lib/tradeMetrics';
import { niceTicks } from '@/components/charts/theme';
import { buildBuckets } from '@/components/charts/ResultDistribution';
import type { Trade } from '@/lib/types';

const trade = (over: Partial<Trade>): Trade =>
  ({ symbol: 'EURUSD', type: 'Long', lots: 1, profit_loss: 0, entry_time: '2026-03-02T09:00:00Z', exit_time: '2026-03-02T12:00:00Z', mistakes: [], ...over } as Trade);

describe('money', () => {
  it('keeps the sign and separators', () => {
    expect(money(-1234.5)).toBe('-$1,234.50');
    expect(money(1234.5)).toBe('$1,234.50');
    expect(pnl(1234.5)).toBe('+$1,234.50');
    expect(pnl(1234.5, 0)).toBe('+$1,235');
  });
  it('never prints a signed zero, and shows a dash for missing values', () => {
    expect(pnl(-0.004)).toBe('$0.00');
    expect(pnl(0)).toBe('$0.00');
    expect(money(null)).toBe('—');
    expect(money(NaN)).toBe('—');
  });
  it('keeps the minus on axis labels', () => {
    expect(moneyAxis(-1200)).toBe('-$1.2k');
    expect(moneyAxis(98000)).toBe('$98k');
    expect(moneyAxis(0)).toBe('$0');
  });
});

describe('price, ratio, plural, localDay', () => {
  it('uses the decimals each market is quoted in', () => {
    expect(price('EURUSD', 1.0852)).toBe('1.08520');
    expect(price('USDJPY', 151.2)).toBe('151.200');
    expect(price('US100', 20883.53814)).toBe('20,883.54');
    expect(price('EURUSD', 0)).toBe('—');
  });
  it('formats ratios and counts', () => {
    expect(ratio(Infinity)).toBe('∞');
    expect(ratio(1.5)).toBe('1.50');
    expect(plural(1, 'trade')).toBe('1 trade');
    expect(plural(2, 'trade')).toBe('2 trades');
  });
  it('uses the local calendar day', () => {
    expect(localDay(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});

describe('calculateMistakeCost', () => {
  const cost = calculateMistakeCost([
    { profit_loss: -100, mistakes: ['FOMO', 'Oversized'] },
    { profit_loss: 40, mistakes: ['FOMO', 'FOMO '] },
    { profit_loss: 200, mistakes: [] },
  ]);
  it('counts a trade once in the total and once per mistake', () => {
    expect(cost.mistakeNet).toBe(-60);
    expect(cost.mistakeTrades).toBe(2);
    expect(cost.lines).toEqual([
      { mistake: 'Oversized', trades: 1, net: -100 },
      { mistake: 'FOMO', trades: 2, net: -60 },
    ]);
  });
  it('splits the net result into mistakes and clean trades', () => {
    expect(cost.cleanNet).toBe(200);
    expect(cost.net).toBe(140);
  });
});

describe('buildFindings', () => {
  it('ignores groups that are too small to mean anything', () => {
    const few = Array.from({ length: MIN_SAMPLE - 1 }, () => trade({ strategy: 'Breakout', profit_loss: 50 }));
    expect(buildFindings(few)[0].name).toBe('None yet');
    expect(buildFindings([...few, trade({ strategy: 'Breakout', profit_loss: 50 })])[0].name).toBe('Breakout');
  });
});

describe('simulateChallenge', () => {
  const base = { accountSize: 100000, targetPercent: 10, maxLossPercent: 10, winRate: 50, rewardRisk: 2, riskPercent: 1, tradesPerDay: 2 };
  it('gives the same answer for the same settings', () => {
    expect(simulateChallenge(base)).toEqual(simulateChallenge(base));
  });
  it('passes when every trade wins and fails when none do', () => {
    expect(simulateChallenge({ ...base, winRate: 100 }).passRate).toBe(100);
    const lost = simulateChallenge({ ...base, winRate: 0 });
    expect(lost.failRate).toBe(100);
    expect(lost.medianDays).toBeNull();
  });
  it('rewards a better edge', () => {
    expect(simulateChallenge(base).passRate).toBeGreaterThan(simulateChallenge({ ...base, rewardRisk: 0.8 }).passRate);
    expect(CHALLENGE_RUNS).toBeGreaterThanOrEqual(1000);
  });
});

describe('fetchAllRows', () => {
  it('reads past the first page', async () => {
    const all = Array.from({ length: PAGE_ROWS * 2 + 5 }, (_, i) => i);
    const rows = await fetchAllRows<number>(async (from, to) => ({ data: all.slice(from, to + 1), error: null }));
    expect(rows).toEqual(all);
  });
  it('throws instead of returning part of the rows', async () => {
    await expect(fetchAllRows(async () => ({ data: null, error: new Error('offline') }))).rejects.toThrow('offline');
  });
  it('splits long lists', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([])).toEqual([]);
  });
});

describe('tradeKey', () => {
  it('matches the same moment written two ways', () => {
    const a = tradeKey({ symbol: 'EURUSD', entry_time: '2026-03-02T09:00:00.000Z', lots: 1 });
    expect(a).toBe(tradeKey({ symbol: 'EURUSD', entry_time: '2026-03-02T09:00:00+00:00', lots: 1.0 }));
    expect(a).not.toBe(tradeKey({ symbol: 'EURUSD', entry_time: '2026-03-02T09:01:00Z', lots: 1 }));
  });
});

describe('charts', () => {
  it('puts axis ticks on round numbers that cover the data', () => {
    const ticks = niceTicks(-130, 870);
    expect(ticks[0]).toBeLessThanOrEqual(-130);
    expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(870);
    expect(ticks).toContain(0);
    expect(niceTicks(5, 5).length).toBeGreaterThan(1);
  });
  it('counts every result once and never mixes wins with losses', () => {
    const results = [-120, -100, -1, 1, 50, 100, 240];
    const buckets = buildBuckets(results);
    expect(buckets.reduce((sum, b) => sum + b.count, 0)).toBe(results.length);
    expect(buckets.some((b) => b.from < 0 && b.to > 0)).toBe(false);
    const losses = buckets.filter((b) => b.to <= 0).reduce((sum, b) => sum + b.count, 0);
    expect(losses).toBe(3);
  });
});

describe('drawdown', () => {
  it('shows the same worst drop in the figure and on the chart', () => {
    const trades = [
      trade({ profit_loss: 500, exit_time: '2026-03-02T10:00:00Z' }),
      trade({ profit_loss: -800, exit_time: '2026-03-02T11:00:00Z' }),
      trade({ profit_loss: 700, exit_time: '2026-03-02T12:00:00Z' }),
    ];
    const worst = Math.max(...calculateEquityCurve(trades, 10000).map((d) => d.drawdown));
    expect(worst).toBe(800);
    expect(calculateMaxDrawdown(trades, 10000).amount).toBe(800);
  });
});
