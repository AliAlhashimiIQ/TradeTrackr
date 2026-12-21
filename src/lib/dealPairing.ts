/**
 * Brokers report deals, not trades: one deal opens a position and another closes it, on the
 * opposite side. This turns a list of deals into closed trades.
 */

export interface Deal {
  /** Links the opening and closing deals. Missing in some statements. */
  positionId?: string;
  symbol: string;
  side: 'buy' | 'sell';
  entry: 'in' | 'out';
  /** ISO time */
  time: string;
  price: number;
  volume: number;
  profit: number;
  commission: number;
  swap: number;
}

export interface ClosedTrade {
  symbol: string;
  type: 'Long' | 'Short';
  entry_time: string;
  exit_time: string;
  entry_price: number;
  exit_price: number;
  lots: number;
  /** After commission and swap. */
  profit_loss: number;
  commission: number;
  swap: number;
}

const EPSILON = 1e-6;
const round = (n: number, d = 2) => Number(n.toFixed(d));

function averagePrice(deals: Deal[]): number {
  const volume = deals.reduce((s, d) => s + d.volume, 0);
  if (!volume) return deals[0]?.price ?? 0;
  return round(deals.reduce((s, d) => s + d.price * d.volume, 0) / volume, 6);
}

function toTrade(opens: Deal[], closes: Deal[]): ClosedTrade {
  const all = [...opens, ...closes];
  const sum = (key: 'profit' | 'commission' | 'swap') => all.reduce((s, d) => s + (d[key] || 0), 0);
  const commission = round(sum('commission'));
  const swap = round(sum('swap'));
  return {
    symbol: opens[0].symbol,
    type: opens[0].side === 'buy' ? 'Long' : 'Short',
    entry_time: opens[0].time,
    exit_time: closes[closes.length - 1].time,
    entry_price: averagePrice(opens),
    exit_price: averagePrice(closes),
    lots: round(opens.reduce((s, d) => s + d.volume, 0), 4),
    profit_loss: round(sum('profit') + sum('commission') + sum('swap')),
    commission,
    swap,
  };
}

/**
 * Only fully closed positions come back. One that is still open, or whose opening deal is
 * outside the list, is left out rather than guessed.
 */
export function pairDeals(deals: Deal[]): ClosedTrade[] {
  const sorted = [...deals].sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());
  const trades: ClosedTrade[] = [];

  const byPosition = new Map<string, Deal[]>();
  const loose: Deal[] = [];
  sorted.forEach((deal) => {
    if (!deal.positionId) {
      loose.push(deal);
      return;
    }
    const list = byPosition.get(deal.positionId) ?? [];
    list.push(deal);
    byPosition.set(deal.positionId, list);
  });

  byPosition.forEach((list) => {
    const opens = list.filter((d) => d.entry === 'in');
    const closes = list.filter((d) => d.entry === 'out');
    if (!opens.length || !closes.length) return;
    const opened = opens.reduce((s, d) => s + d.volume, 0);
    const closed = closes.reduce((s, d) => s + d.volume, 0);
    if (closed + EPSILON < opened) return;
    trades.push(toTrade(opens, closes));
  });

  // Without position ids, match each close to the oldest open deal on the other side.
  const waiting: { open: Deal; closes: Deal[]; left: number }[] = [];
  loose.forEach((deal) => {
    if (deal.entry === 'in') {
      waiting.push({ open: deal, closes: [], left: deal.volume });
      return;
    }
    let left = deal.volume;
    while (left > EPSILON) {
      const match =
        waiting.find((w) => w.open.symbol === deal.symbol && w.open.side !== deal.side && Math.abs(w.left - left) < EPSILON) ??
        waiting.find((w) => w.open.symbol === deal.symbol && w.open.side !== deal.side);
      if (!match) break;
      const used = Math.min(match.left, left);
      const share = deal.volume ? used / deal.volume : 1;
      match.closes.push({
        ...deal,
        volume: used,
        profit: deal.profit * share,
        commission: deal.commission * share,
        swap: deal.swap * share,
      });
      match.left -= used;
      left -= used;
      if (match.left <= EPSILON) {
        waiting.splice(waiting.indexOf(match), 1);
        trades.push(toTrade([match.open], match.closes));
      }
    }
  });

  return trades.sort((a, b) => new Date(a.entry_time).getTime() - new Date(b.entry_time).getTime());
}
