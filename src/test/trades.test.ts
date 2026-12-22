import { describe, expect, it } from 'vitest';
import { pairDeals, type Deal } from '../lib/dealPairing';
import { csvCell, tradesToCsv } from '../lib/exportTrades';
import { baseSymbol, getSymbolMultiplier } from '../lib/forexUtils';
import { parseDeals } from '../lib/importParsers';
import { sanitizeTag } from '../lib/sanitize';
import { filterTrades, NO_FILTERS, NONE, sortTrades } from '../lib/tradeFilters';
import { estimateResult, heldFor, rMultiple } from '../lib/tradeResult';
import { reviewReasons } from '../lib/tradeReview';
import { byUse, parseRules } from '../lib/tradeVocab';
import type { Trade } from '../lib/types';

const trade = (values: Partial<Trade>): Trade => ({
  id: 'a', user_id: 'u', symbol: 'EURUSD', type: 'Long', entry_price: 1.1, exit_price: 1.101, quantity: 100000, lots: 1,
  entry_time: '2026-12-10T10:00:00.000Z', exit_time: '2026-12-10T11:00:00.000Z', profit_loss: 100, created_at: '', updated_at: '', ...values,
});

describe('symbols with broker endings', () => {
  it.each([['EURUSD.m', 'EURUSD'], ['XAUUSDm', 'XAUUSD'], ['GBPJPY-ECN', 'GBPJPY'], ['EUR/USD', 'EURUSD'], ['US100.cash', 'US100'], ['AAPL', 'AAPL']])('%s is %s', (raw, base) => {
    expect(baseSymbol(raw)).toBe(base);
  });
  it('sizes them like the plain symbol', () => {
    expect(getSymbolMultiplier('EURUSD.m')).toBe(100000);
    expect(getSymbolMultiplier('XAUUSDm')).toBe(100);
  });
});

describe('estimateResult', () => {
  it('is exact for pairs quoted in dollars', () => {
    expect(estimateResult('EURUSD', 'Long', 1.1, 1.102, 1).amount).toBe(200);
    expect(estimateResult('XAUUSD', 'Short', 2320.5, 2312, 1).amount).toBe(850);
  });
  it('converts pairs that start with USD at the exit price', () => {
    expect(estimateResult('USDJPY', 'Long', 150, 151, 1).amount).toBeCloseTo(662.25, 2);
  });
  it('refuses to guess crosses and non-dollar indices', () => {
    expect(estimateResult('EURGBP', 'Long', 0.85, 0.86, 1)).toEqual({ amount: null, reason: expect.stringContaining('GBP') });
    expect(estimateResult('GER40', 'Long', 18000, 18100, 1).amount).toBeNull();
  });
});

describe('risk and time', () => {
  it('works out R from the stop, and ignores a trailed stop', () => {
    expect(rMultiple('Long', 100, 110, 95)).toBe(2);
    expect(rMultiple('Short', 100, 105, 105)).toBe(-1);
    expect(rMultiple('Long', 100, 110, 104)).toBeNull();
  });
  it('says how long a trade was held', () => {
    expect(heldFor('2026-12-10T10:00:00Z', '2026-12-10T12:15:00Z')).toBe('2h 15m');
    expect(heldFor('2026-12-10T10:00:00Z', '2026-12-12T10:00:00Z')).toBe('2d');
    expect(heldFor('2026-12-10T10:00:00Z', '2026-12-10T10:00:00Z')).toBe('');
  });
});

describe('pairDeals', () => {
  const deal = (values: Partial<Deal>): Deal => ({ positionId: '1', symbol: 'EURUSD', side: 'buy', entry: 'in', time: '2026-12-10T10:00:00Z', price: 1.1, volume: 1, profit: 0, commission: 0, swap: 0, ...values });
  it('takes the direction from the opening deal and nets the costs', () => {
    const [t] = pairDeals([
      deal({ side: 'sell', commission: -3.5 }),
      deal({ side: 'buy', entry: 'out', time: '2026-12-10T12:00:00Z', price: 1.095, profit: 500, commission: -3.5, swap: -1 }),
    ]);
    expect(t).toMatchObject({ type: 'Short', entry_price: 1.1, exit_price: 1.095, lots: 1, profit_loss: 492, commission: -7, swap: -1 });
    expect(t.exit_time).toBe('2026-12-10T12:00:00Z');
  });
  it('joins partial closes and leaves open positions out', () => {
    const half = { side: 'sell' as const, entry: 'out' as const, volume: 0.5 };
    expect(pairDeals([deal({}), deal({ ...half, price: 1.11, profit: 500 })])).toHaveLength(0);
    const [t] = pairDeals([deal({}), deal({ ...half, price: 1.11, profit: 500 }), deal({ ...half, price: 1.12, profit: 1000 })]);
    expect(t.exit_price).toBeCloseTo(1.115);
    expect(t.profit_loss).toBe(1500);
  });
  it('matches by symbol and side when there are no position ids', () => {
    const loose = { positionId: undefined };
    const trades = pairDeals([
      deal(loose), deal({ ...loose, symbol: 'GBPUSD', side: 'sell', price: 1.3 }),
      deal({ ...loose, symbol: 'GBPUSD', entry: 'out', side: 'buy', price: 1.29, profit: 1000, time: '2026-12-10T11:00:00Z' }),
    ]);
    expect(trades).toHaveLength(1);
    expect(trades[0]).toMatchObject({ symbol: 'GBPUSD', type: 'Short', profit_loss: 1000 });
  });
});

describe('statements that only list deals', () => {
  it('become closed trades with the right side', () => {
    const rows = [
      ['Time', 'Deal', 'Symbol', 'Type', 'Direction', 'Volume', 'Price', 'Order', 'Commission', 'Fee', 'Swap', 'Profit', 'Balance', 'Comment'],
      ['2026.12.01 09:00:00', '1', '', 'balance', '', '', '', '', '0.00', '0.00', '0.00', '10 000.00', '10 000.00', ''],
      ['2026.12.01 10:00:00', '2', 'EURUSD', 'sell', 'in', '1.00', '1.10000', '2', '-3.00', '0.00', '0.00', '0.00', '9 997.00', ''],
      ['2026.12.01 11:30:00', '3', 'EURUSD', 'buy', 'out', '1.00', '1.09500', '3', '-3.00', '0.00', '0.00', '500.00', '10 494.00', 'tp 1.095'],
    ];
    const [t, ...rest] = parseDeals(rows, 2);
    expect(rest).toHaveLength(0);
    expect(t).toMatchObject({ symbol: 'EURUSD', type: 'Short', entry_price: 1.1, exit_price: 1.095, lots: 1, profit_loss: 494, commission: -6 });
    expect(t.entry_time).toBe('2026-12-01T08:00:00.000Z');
  });
});

describe('tags', () => {
  it('keep every script and normal punctuation, and lose HTML', () => {
    expect(sanitizeTag('انتقام')).toBe('انتقام');
    expect(sanitizeTag('Supply/Demand')).toBe('Supply/Demand');
    expect(sanitizeTag('RSI < 30 & H4 up')).toBe('RSI < 30 & H4 up');
    expect(sanitizeTag('<b>Trend</b><script>x</script>')).toBe('Trendx');
  });
  it('are counted without caring about case', () => {
    expect(byUse(['FOMO', 'fomo', 'Late', null, ' '])).toEqual([{ name: 'FOMO', count: 2 }, { name: 'Late', count: 1 }]);
    expect(parseRules('["a"," ",1]')).toEqual(['a', '1']);
    expect(parseRules('oops')).toEqual([]);
  });
});

describe('CSV export', () => {
  it('escapes cells and defuses formulas without touching numbers', () => {
    expect(csvCell('a, "b"\nc')).toBe('"a, ""b""\nc"');
    expect(csvCell('=HYPERLINK(1)')).toBe("'=HYPERLINK(1)");
    expect(csvCell(-12.5)).toBe('-12.5');
  });
  it('can be read back by the CSV importer', () => {
    const [header, row] = tradesToCsv([trade({ notes: 'late, again' })]).split('\r\n');
    for (const name of ['symbol', 'type', 'entry_time', 'exit_time', 'entry_price', 'exit_price', 'lots', 'profit_loss']) expect(header.split(',')).toContain(name);
    expect(row).toContain('"late, again"');
  });
});

describe('list filters', () => {
  const list = [
    trade({ id: '1', strategy: 'Breakout', mistakes: ['FOMO Entry'], profit_loss: -50, stop_loss: 1.09 }),
    trade({ id: '2', symbol: 'XAUUSD', notes: 'clean fomo-free entry', profit_loss: 20 }),
    trade({ id: '3', type: 'Short', entry_time: '2026-11-01T10:00:00.000Z', profit_loss: 10 }),
  ];
  const ids = (filters: Partial<typeof NO_FILTERS>) => filterTrades(list, { ...NO_FILTERS, ...filters }, new Date('2026-12-12T12:00:00Z')).map((t) => t.id);
  it('match every field that can be searched', () => {
    expect(ids({ search: 'fomo' })).toEqual(['1', '2']);
    expect(ids({ setup: NONE })).toEqual(['2', '3']);
    expect(ids({ mistake: 'fomo entry' })).toEqual(['1']);
    expect(ids({ period: '7' })).toEqual(['1', '2']);
    expect(ids({ period: 'custom', from: '2026-11-01', to: '2026-11-01' })).toEqual(['3']);
  });
  it('sort with empty values last in both directions', () => {
    expect(sortTrades(list, { key: 'result', descending: true }).map((t) => t.id)).toEqual(['2', '3', '1']);
    expect(sortTrades(list, { key: 'r', descending: true })[0].id).toBe('1');
    expect(sortTrades(list, { key: 'r', descending: false })[0].id).toBe('1');
  });
});

describe('reviewReasons', () => {
  it('asks for a note on losses and mistakes only', () => {
    const list = [
      ...Array.from({ length: 5 }, (_, i) => trade({ id: `s${i}`, profit_loss: -10 })),
      trade({ id: 'big', profit_loss: -200 }), trade({ id: 'noted', profit_loss: -200, notes: 'moved my stop' }),
      trade({ id: 'lucky', mistakes: ['No Plan'] }), trade({ id: 'clean' }),
    ];
    const reasons = reviewReasons(list);
    expect(reasons.get('big')).toBe('large-loss');
    expect(reasons.get('s0')).toBe('loss');
    expect(reasons.get('lucky')).toBe('mistake');
    expect(reasons.has('noted') || reasons.has('clean')).toBe(false);
  });
});
