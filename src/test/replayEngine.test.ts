import { describe, expect, it } from 'vitest';
import { closePosition, orderKind, replayStats, sizeForRisk, step, unsupportedReason, type PendingOrder, type Position } from '../lib/replayEngine';
import { ema, rsi } from '../lib/indicators';

const bar = (open: number, high: number, low: number, close: number, time = 100) => ({ time, open, high, low, close });
const long: Position = { type: 'Long', entryPrice: 1.1, qty: 1, sl: 1.095, initialSl: 1.095, tp: 1.11, entryTime: 0 };
const order = (over: Partial<PendingOrder>): PendingOrder => ({ id: 'a', type: 'Buy limit', side: 'Long', price: 1.1, qty: 1, createdTime: 0, ...over });

describe('step', () => {
  it('keeps the trade open while neither level is touched', () => {
    const r = step('EURUSD', { position: long, orders: [] }, bar(1.1, 1.105, 1.098, 1.104));
    expect(r.position).toBe(long);
    expect(r.closed).toBeNull();
  });

  it('closes at the target and at the stop', () => {
    expect(step('EURUSD', { position: long, orders: [] }, bar(1.1, 1.111, 1.099, 1.11)).closed).toMatchObject({ reason: 'Target', pnl: 1000, pips: 100, r: 2 });
    expect(step('EURUSD', { position: long, orders: [] }, bar(1.1, 1.101, 1.094, 1.095)).closed).toMatchObject({ reason: 'Stop', pnl: -500, r: -1 });
  });

  it('takes the stop when one candle touches both', () => {
    expect(step('EURUSD', { position: long, orders: [] }, bar(1.1, 1.12, 1.09, 1.1)).closed?.reason).toBe('Stop');
  });

  it('fills a gap through the stop at the open', () => {
    expect(step('EURUSD', { position: long, orders: [] }, bar(1.09, 1.092, 1.089, 1.091)).closed?.exitPrice).toBe(1.09);
    const short: Position = { type: 'Short', entryPrice: 1.1, qty: 1, sl: 1.105, initialSl: 1.105, entryTime: 0 };
    expect(step('EURUSD', { position: short, orders: [] }, bar(1.108, 1.109, 1.107, 1.108)).closed?.exitPrice).toBe(1.108);
  });

  it('fills waiting orders, and does not credit a target in the same candle', () => {
    const r = step('EURUSD', { position: null, orders: [order({ tp: 1.105, sl: 1.08 })] }, bar(1.106, 1.107, 1.099, 1.101));
    expect(r.filled?.id).toBe('a');
    expect(r.position).toMatchObject({ entryPrice: 1.1, initialSl: 1.08 });
    expect(r.orders).toHaveLength(0);
    expect(r.closed).toBeNull();
  });

  it('fills and stops out in one candle', () => {
    const r = step('EURUSD', { position: null, orders: [order({ sl: 1.095 })] }, bar(1.106, 1.107, 1.09, 1.092));
    expect(r.position).toBeNull();
    expect(r.closed).toMatchObject({ reason: 'Stop', pnl: -500 });
  });

  it('never turns a gap past the stop into a profit', () => {
    const r = step('EURUSD', { position: null, orders: [order({ sl: 1.095 })] }, bar(1.09, 1.093, 1.088, 1.09));
    expect(r.closed?.pnl).toBe(0);
  });

  it('leaves orders alone while a trade is open', () => {
    expect(step('EURUSD', { position: { ...long, sl: undefined, tp: undefined }, orders: [order({})] }, bar(1.1, 1.1, 1.09, 1.09)).orders).toHaveLength(1);
  });
});

describe('results', () => {
  it('converts yen pairs to dollars', () => {
    const p: Position = { type: 'Long', entryPrice: 150, qty: 1, entryTime: 0 };
    expect(closePosition('USDJPY', p, 151, 1, 'Closed by hand').pnl).toBeCloseTo(662.25, 2);
  });

  it('measures R from the first stop after the stop is moved', () => {
    expect(closePosition('EURUSD', { ...long, sl: 1.1 }, 1.105, 1, 'Closed by hand').r).toBe(1);
  });

  it('refuses markets it cannot price in dollars', () => {
    expect(unsupportedReason('EURGBP')).toMatch(/dollars/);
    expect(unsupportedReason('XAUUSD.m')).toBeNull();
    expect(unsupportedReason('')).toBeTruthy();
  });

  it('sizes from risk and never rounds up', () => {
    expect(sizeForRisk('EURUSD', 'Long', 1.1, 1.095, 100)).toBe(0.2);
    expect(sizeForRisk('EURUSD', 'Long', 1.1, 1.0967, 100)).toBe(0.3);
    expect(sizeForRisk('EURUSD', 'Long', 1.1, 1.1, 100)).toBe(0);
  });

  it('names orders by where they wait', () => {
    expect(orderKind('Long', 1, 2)).toBe('Buy limit');
    expect(orderKind('Long', 3, 2)).toBe('Buy stop');
    expect(orderKind('Short', 3, 2)).toBe('Sell limit');
    expect(orderKind('Short', 1, 2)).toBe('Sell stop');
  });

  it('adds up a session', () => {
    const s = replayStats(10000, [{ pnl: 1000, r: 2 }, { pnl: -500, r: -1 }, { pnl: -550, r: null }]);
    expect(s.net).toBe(-50);
    expect(s.maxDrawdown).toBeCloseTo(9.545, 2);
    expect(s.averageR).toBe(0.5);
    expect(s.profitFactor).toBeCloseTo(0.952, 2);
    expect(replayStats(10000, []).winRate).toBeNull();
  });
});

describe('indicators', () => {
  const rising = Array.from({ length: 30 }, (_, i) => bar(i, i, i, i + 1, i));
  it('starts once there are enough candles', () => {
    expect(ema(rising, 20)).toHaveLength(11);
    expect(ema(rising, 20)[0]).toEqual({ time: 19, value: 10.5 });
    expect(ema(rising.slice(0, 5), 20)).toEqual([]);
  });
  it('keeps RSI between 0 and 100', () => {
    expect(rsi(rising)[0]).toEqual({ time: 14, value: 100 });
    expect(rsi(Array.from({ length: 20 }, (_, i) => bar(1, 1, 1, 1, i)))[0].value).toBe(50);
  });
});
