import { describe, expect, it } from 'vitest';
import { guessCsvMapping, parseCsv, parsePositions, readCsvRows, readFileDate } from '../lib/importParsers';
import { shiftedTradeKey } from '../lib/tradeKey';
import { accountBalance, normalizeAccount } from '../lib/accounts';

const read = (csv: string, clock: 'broker' | number = 0) => {
  const rows = readCsvRows(csv);
  return parseCsv(rows, guessCsvMapping(rows[0]), clock);
};

describe('dates in files', () => {
  it('follows the broker clock through the clock change', () => {
    expect(readFileDate('2026.01.15 10:00:00', 'broker')).toBe('2026-01-15T08:00:00.000Z');
    expect(readFileDate('2026.07.15 10:00:00', 'broker')).toBe('2026-07-15T07:00:00.000Z');
    // US summer time starts on 8 March 2026 and ends on 1 November 2026.
    expect(readFileDate('2026.03.06 10:00', 'broker')).toBe('2026-03-06T08:00:00.000Z');
    expect(readFileDate('2026.03.09 10:00', 'broker')).toBe('2026-03-09T07:00:00.000Z');
    expect(readFileDate('2026.10.30 10:00', 'broker')).toBe('2026-10-30T07:00:00.000Z');
    expect(readFileDate('2026.11.02 10:00', 'broker')).toBe('2026-11-02T08:00:00.000Z');
  });
  it('reads common spellings and refuses the rest', () => {
    expect(readFileDate('12/18/2026 2:05 PM', 0)).toBe('2026-12-18T14:05:00.000Z');
    expect(readFileDate('18/12/2026 14:05', 0)).toBe('2026-12-18T14:05:00.000Z');
    expect(readFileDate('05/12/2026 14:05', 0, true)).toBe('2026-12-05T14:05:00.000Z');
    expect(readFileDate('2026-12-18T14:05:00+02:00', 5)).toBe('2026-12-18T12:05:00.000Z');
    expect(readFileDate('cancelled', 0)).toBe('');
    expect(readFileDate('', 0)).toBe('');
  });
});

describe('CSV files', () => {
  it('finds cTrader columns by name', () => {
    const { trades } = read('Symbol,Opening direction,Opening time (UTC+0),Closing time (UTC+0),Entry price,Closing price,Closing Quantity,Net $\nEURUSD,Sell,18/12/2026 09:15:00,18/12/2026 10:00:00,1.1,1.095,"1.00 Lots","1,493.50"\n');
    expect(trades).toHaveLength(1);
    expect(trades[0]).toMatchObject({ symbol: 'EURUSD', type: 'Short', lots: 1, profit_loss: 1493.5, entry_price: 1.1, exit_price: 1.095, entry_time: '2026-12-18T09:15:00.000Z' });
  });
  it('reads a sell that came first as a short, and brackets as a loss', () => {
    const { trades } = read('symbol,buyPrice,sellPrice,pnl,boughtTimestamp,soldTimestamp,qty\nNQZ6,21050,21000,$(1000.00),12/18/2026 10:30:00,12/18/2026 10:00:00,1');
    expect(trades[0]).toMatchObject({ type: 'Short', entry_price: 21000, exit_price: 21050, profit_loss: -1000, entry_time: '2026-12-18T10:00:00.000Z' });
  });
  it('handles semicolons and decimal commas', () => {
    const { trades } = read('Symbol;Type;Open time;Close time;Open price;Close price;Volume;Profit\nUSDJPY;buy;2026.12.18 09:00;2026.12.18 10:00;150,123;150,4231;0,5;99,71');
    expect(trades[0]).toMatchObject({ entry_price: 150.123, lots: 0.5, profit_loss: 99.71 });
  });
  it('takes costs off a result that is before costs, and not off a net one', () => {
    const row = '\nEURUSD,buy,2026-12-18 09:00,50,7';
    expect(read('Symbol,Side,Date,Gross profit,Commission' + row).trades[0].profit_loss).toBe(43);
    expect(read('Symbol,Side,Date,Net profit,Commission' + row).trades[0]).toMatchObject({ profit_loss: 50, commission: -7 });
  });
  it('never invents a date: it leaves the row out and says so', () => {
    const { trades, errors } = read('Symbol,Date,Profit\nEURUSD,soon,50\nEURUSD,2026-12-18,50');
    expect(trades).toHaveLength(1);
    expect(errors[0]).toMatch(/1 row was left out/);
  });
  it('keeps commas and quotes inside quoted cells', () => {
    expect(readCsvRows('a,b\n"x, ""y""","line\nbreak"')).toEqual([['a', 'b'], ['x, "y"', 'line\nbreak']]);
  });
});

describe('MetaTrader statements', () => {
  it('reads an MT4 statement, without deposits, cancelled orders and open trades', () => {
    const rows = [
      ['Account: 1', 'Name: A', 'Currency: USD', 'Leverage: 1:100', '2026 December 18'],
      ['Closed Transactions:'],
      ['Ticket', 'Open Time', 'Type', 'Size', 'Item', 'Price', 'S / L', 'T / P', 'Close Time', 'Price', 'Commission', 'Taxes', 'Swap', 'Profit'],
      ['1', '2026.12.01 08:00:00', 'balance', 'Deposit', '10 000.00'],
      ['2', '2026.12.18 09:15:00', 'sell', '1.00', 'eurusd', '1.10000', '0.00000', '0.00000', '2026.12.18 10:45:00', '1.09500', '-7.00', '0.00', '-1.20', '500.00'],
      ['3', '2026.12.18 11:00:00', 'buy limit', '1.00', 'eurusd', '1.09000', '0', '0', '2026.12.18 12:00:00', '1.09600', 'cancelled'],
      ['Closed P/L:', '491.80'],
      ['Open Trades:'],
      ['4', '2026.12.18 13:00:00', 'buy', '1.00', 'eurusd', '1.09500', '0', '0', '', '1.09600', '0', '0', '0', '100.00'],
    ];
    const trades = parsePositions(rows, 'broker');
    expect(trades).toHaveLength(1);
    expect(trades[0]).toMatchObject({ symbol: 'EURUSD', type: 'Short', lots: 1, profit_loss: 491.8, entry_time: '2026-12-18T07:15:00.000Z' });
  });
  it('knows the same trade read with another time zone', () => {
    const a = { symbol: 'EURUSD', lots: 1, entry_price: 1.1, exit_price: 1.095, entry_time: '2026-01-15T07:15:00Z' };
    expect(shiftedTradeKey(a)).toBe(shiftedTradeKey({ ...a, entry_time: '2026-01-15T08:15:00.000Z' }));
    expect(shiftedTradeKey(a)).not.toBe(shiftedTradeKey({ ...a, exit_price: 1.0951 }));
    expect(shiftedTradeKey({ ...a, exit_price: 0 })).toBeNull();
  });
});

describe('account balance', () => {
  it('uses the broker for synced accounts and the logged results for the rest', () => {
    expect(accountBalance({ balance: 101_500, initial_balance: 100_000, connection_type: 'API' }, 900)).toBe(101_500);
    expect(accountBalance({ balance: 100_000, initial_balance: 100_000, connection_type: 'MANUAL' }, 900)).toBe(100_900);
    expect(accountBalance({ balance: 0, initial_balance: null, connection_type: 'manual' }, 900)).toBeNull();
  });
  it('reads older spellings', () => {
    expect(normalizeAccount({ balance: 0, type: 'prop', connection_type: 'manual' })).toMatchObject({ typeLabel: 'Prop firm', synced: false });
  });
});
