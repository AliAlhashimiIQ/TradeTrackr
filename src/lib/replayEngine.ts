import { baseSymbol, getPipMultiplier } from './forexUtils';
import { estimateResult, rMultiple } from './tradeResult';

/**
 * The rules of a chart replay, with no screen or database in it.
 *
 * One candle is revealed at a time. A candle only says how far price went, not
 * in which order, so whenever that matters the result that is worse for the
 * trader is used. A replay should never flatter.
 */

export interface Candle {
  /** Opening time in unix seconds. */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export type Side = 'Long' | 'Short';

export interface Position {
  type: Side;
  entryPrice: number;
  qty: number;
  sl?: number;
  tp?: number;
  /** The first stop. R is measured from it even after the stop has been moved. */
  initialSl?: number;
  entryTime: number;
}

export interface PendingOrder {
  id: string;
  type: 'Buy limit' | 'Sell limit' | 'Buy stop' | 'Sell stop';
  side: Side;
  price: number;
  qty: number;
  sl?: number;
  tp?: number;
  createdTime: number;
}

export type CloseReason = 'Stop' | 'Target' | 'Closed by hand' | 'Part closed';

export interface ClosedTrade {
  type: Side;
  entryPrice: number;
  exitPrice: number;
  entryTime: number;
  exitTime: number;
  qty: number;
  sl?: number;
  tp?: number;
  pnl: number;
  pips: number;
  r: number | null;
  reason: CloseReason;
}

export interface ReplayBook {
  position: Position | null;
  orders: PendingOrder[];
}

export interface StepResult extends ReplayBook {
  filled: PendingOrder | null;
  closed: ClosedTrade | null;
}

/** Why a market can't be replayed for money, or null when it can. */
export function unsupportedReason(symbol: string): string | null {
  if (!baseSymbol(symbol)) return 'Enter a symbol.';
  return estimateResult(symbol, 'Long', 1, 1.1, 1).amount === null
    ? `${baseSymbol(symbol)} does not settle in dollars, so results can't be worked out. Choose a pair with USD in it.`
    : null;
}

export function resultOf(symbol: string, side: Side, entry: number, exit: number, qty: number): number {
  return estimateResult(symbol, side, entry, exit, qty).amount ?? 0;
}

export function closePosition(symbol: string, position: Position, exitPrice: number, exitTime: number, reason: CloseReason, qty = position.qty): ClosedTrade {
  const { type, entryPrice, entryTime, sl, tp, initialSl } = position;
  const move = type === 'Long' ? exitPrice - entryPrice : entryPrice - exitPrice;
  return {
    type, entryPrice, exitPrice, entryTime, exitTime, qty, sl, tp, reason,
    pnl: resultOf(symbol, type, entryPrice, exitPrice, qty),
    pips: Number((move * getPipMultiplier(symbol)).toFixed(1)),
    r: rMultiple(type, entryPrice, exitPrice, initialSl),
  };
}

/** Where an order fills in this candle, or null. A gap past the price fills at the open. */
function fillPrice(order: PendingOrder, c: Candle): number | null {
  const waitsBelow = order.type === 'Buy limit' || order.type === 'Sell stop';
  if (waitsBelow) return c.low <= order.price ? Math.min(order.price, c.open) : null;
  return c.high >= order.price ? Math.max(order.price, c.open) : null;
}

/** Reveals one candle: fills a waiting order, then checks the stop and the target. */
export function step(symbol: string, book: ReplayBook, candle: Candle): StepResult {
  let { position } = book;
  let { orders } = book;
  let filled: PendingOrder | null = null;

  if (!position) {
    for (const order of orders) {
      const price = fillPrice(order, candle);
      if (price === null) continue;
      filled = order;
      orders = orders.filter(o => o.id !== order.id);
      position = { type: order.side, entryPrice: price, qty: order.qty, sl: order.sl, tp: order.tp, initialSl: order.sl, entryTime: candle.time };
      break;
    }
  }
  if (!position) return { position: null, orders, filled, closed: null };

  const long = position.type === 'Long';
  const { sl, tp } = position;
  const stopped = sl !== undefined && (long ? candle.low <= sl : candle.high >= sl);
  // In the candle that opened the trade, the target may have been passed before the fill.
  const reached = !filled && tp !== undefined && (long ? candle.high >= tp : candle.low <= tp);

  if (stopped) {
    // A gap through the stop gets the opening price, not the stop price.
    const from = filled ? position.entryPrice : candle.open;
    const price = long ? Math.min(sl, from) : Math.max(sl, from);
    return { position: null, orders, filled, closed: closePosition(symbol, position, price, candle.time, 'Stop') };
  }
  if (reached) {
    return { position: null, orders, filled, closed: closePosition(symbol, position, tp, candle.time, 'Target') };
  }
  return { position, orders, filled, closed: null };
}

/** What kind of order waits at this price. */
export function orderKind(side: Side, price: number, marketPrice: number): PendingOrder['type'] {
  if (side === 'Long') return price < marketPrice ? 'Buy limit' : 'Buy stop';
  return price > marketPrice ? 'Sell limit' : 'Sell stop';
}

/** Size that loses `risk` dollars at the stop, rounded down to 0.01. */
export function sizeForRisk(symbol: string, side: Side, entry: number, stop: number, risk: number): number {
  const lossPerLot = Math.abs(resultOf(symbol, side, entry, stop, 1));
  if (!(lossPerLot > 0) || !(risk > 0)) return 0;
  return Math.floor((risk / lossPerLot) * 100 + 1e-9) / 100;
}

export interface ReplayStats {
  net: number;
  winRate: number | null;
  averageR: number | null;
  profitFactor: number | null;
  /** Deepest fall from a high, in percent of that high. */
  maxDrawdown: number;
}

export function replayStats(startBalance: number, trades: { pnl: number; r: number | null }[]): ReplayStats {
  let balance = startBalance;
  let peak = startBalance;
  let maxDrawdown = 0;
  let won = 0;
  let lost = 0;
  for (const { pnl } of trades) {
    balance += pnl;
    peak = Math.max(peak, balance);
    maxDrawdown = Math.max(maxDrawdown, peak > 0 ? ((peak - balance) / peak) * 100 : 0);
    if (pnl > 0) won += pnl;
    else lost -= pnl;
  }
  const rs = trades.map(t => t.r).filter((r): r is number => r !== null);
  return {
    net: Number((balance - startBalance).toFixed(2)),
    winRate: trades.length ? (trades.filter(t => t.pnl > 0).length / trades.length) * 100 : null,
    averageR: rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : null,
    profitFactor: lost > 0 ? won / lost : null,
    maxDrawdown,
  };
}
