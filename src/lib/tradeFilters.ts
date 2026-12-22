import { calculatePips, usesLots } from './forexUtils';
import { localDay } from './format';
import { rMultiple } from './tradeResult';
import type { Trade } from './types';

export type TradeView = 'all' | 'winners' | 'losers' | 'mistakes' | 'review';
export type Period = 'all' | '7' | '30' | '90' | '365' | 'custom';

export interface TradeFilters {
  search: string;
  symbol: string;
  side: '' | 'Long' | 'Short';
  /** A setup name, or NONE for trades without one. */
  setup: string;
  mistake: string;
  period: Period;
  /** Local days, YYYY-MM-DD, both included. Used when period is custom. */
  from: string;
  to: string;
}

export const NONE = 'none';

export const NO_FILTERS: TradeFilters = { search: '', symbol: '', side: '', setup: '', mistake: '', period: 'all', from: '', to: '' };

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function filterTrades(trades: Trade[], filters: TradeFilters, now = new Date()): Trade[] {
  const query = filters.search.trim().toLowerCase();
  let from = '';
  let to = '';
  if (filters.period === 'custom') {
    ({ from, to } = filters);
  } else if (filters.period !== 'all') {
    const start = new Date(now);
    start.setDate(start.getDate() - Number(filters.period) + 1);
    from = localDay(start);
  }
  return trades.filter((t) => {
    if (filters.symbol && t.symbol !== filters.symbol) return false;
    if (filters.side && t.type !== filters.side) return false;
    if (filters.setup === NONE ? Boolean(t.strategy) : filters.setup && !same(t.strategy || '', filters.setup)) return false;
    if (filters.mistake && !(t.mistakes || []).some((m) => same(m, filters.mistake))) return false;
    if (from || to) {
      const day = localDay(t.entry_time);
      if ((from && day < from) || (to && day > to)) return false;
    }
    if (!query) return true;
    return [t.symbol, t.strategy, t.notes, ...(t.tags || []), ...(t.mistakes || [])].some((value) => value?.toLowerCase().includes(query));
  });
}

export function inView(trade: Trade, view: TradeView, needsNote: { has: (id: string) => boolean }): boolean {
  if (view === 'winners') return trade.profit_loss > 0;
  if (view === 'losers') return trade.profit_loss < 0;
  if (view === 'mistakes') return (trade.mistakes || []).length > 0;
  if (view === 'review') return needsNote.has(trade.id);
  return true;
}

export const tradePips = (t: Trade) => (usesLots(t.symbol) ? calculatePips(t.entry_price, t.exit_price, t.type, t.symbol) : null);
export const tradeR = (t: Trade) => rMultiple(t.type, t.entry_price, t.exit_price, t.stop_loss);
export const tradeSize = (t: Trade) => (usesLots(t.symbol) ? t.lots ?? t.quantity : t.quantity);

export type SortKey = 'symbol' | 'opened' | 'size' | 'held' | 'pips' | 'r' | 'result';
export interface Sort {
  key: SortKey;
  descending: boolean;
}

const SORT_VALUE: Record<SortKey, (t: Trade) => string | number | null> = {
  symbol: (t) => t.symbol,
  opened: (t) => new Date(t.entry_time).getTime(),
  size: (t) => tradeSize(t) ?? null,
  held: (t) => new Date(t.exit_time).getTime() - new Date(t.entry_time).getTime(),
  pips: tradePips,
  r: tradeR,
  result: (t) => t.profit_loss,
};

/** Trades without a value for the column always go last. */
export function sortTrades(trades: Trade[], { key, descending }: Sort): Trade[] {
  const value = SORT_VALUE[key];
  return trades
    .map((trade) => ({ trade, v: value(trade) }))
    .sort((a, b) => {
      if (a.v === null || b.v === null) return a.v === b.v ? 0 : a.v === null ? 1 : -1;
      const order = typeof a.v === 'string' ? a.v.localeCompare(String(b.v)) : a.v - Number(b.v);
      return descending ? -order : order;
    })
    .map(({ trade }) => trade);
}
