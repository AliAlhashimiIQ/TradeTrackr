import { describe, expect, it } from 'vitest';
import { parseQuickTrade } from '@/components/layout/CommandPalette';

describe('parseQuickTrade', () => {
  it('reads side, size, symbol and price', () => {
    expect(parseQuickTrade('buy 0.5 eurusd @ 1.0850')).toEqual({ type: 'Long', symbol: 'EURUSD', lots: '0.5', price: '1.0850' });
    expect(parseQuickTrade('/log short 1 XAUUSD at 2350')).toEqual({ type: 'Short', symbol: 'XAUUSD', lots: '1', price: '2350' });
  });

  it('allows the size and the price to be left out', () => {
    expect(parseQuickTrade('sell US30')).toEqual({ type: 'Short', symbol: 'US30', lots: undefined, price: undefined });
  });

  it('keeps broker suffixes', () => {
    expect(parseQuickTrade('buy 2 NAS100.cash')?.symbol).toBe('NAS100.CASH');
  });

  it('ignores ordinary searches', () => {
    expect(parseQuickTrade('analytics')).toBeNull();
    expect(parseQuickTrade('buy')).toBeNull();
  });
});
