import { addTrade } from './tradingApi';
import type { Trade } from './types';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

type Sample = Omit<Trade, 'id' | 'user_id' | 'account_id' | 'created_at' | 'updated_at' | 'entry_time' | 'exit_time' | 'quantity'> & { openedAgo: number; heldMs: number };

const SAMPLES: Sample[] = [
  { symbol: 'EURUSD', type: 'Long', entry_price: 1.0852, exit_price: 1.0894, lots: 1.5, profit_loss: 630, pips: 42, openedAgo: 4 * DAY, heldMs: 0.75 * HOUR, tags: ['Breakout', 'Trend'], mistakes: [], emotional_state: 'confident', notes: 'Took it at support and left near resistance, as planned.' },
  { symbol: 'XAUUSD', type: 'Short', entry_price: 2320.5, exit_price: 2312, lots: 1, profit_loss: 850, pips: 85, openedAgo: 3 * DAY, heldMs: 2 * HOUR, tags: ['Reversal'], mistakes: [], emotional_state: 'calm', notes: 'Short at the double top.' },
  { symbol: 'GBPUSD', type: 'Long', entry_price: 1.2642, exit_price: 1.2612, lots: 2, profit_loss: -600, pips: -30, openedAgo: 2 * DAY, heldMs: 0.5 * HOUR, tags: [], mistakes: ['FOMO Entry', 'Late Entry'], emotional_state: 'anxious' },
  { symbol: 'US100', type: 'Long', entry_price: 19520, exit_price: 19610, lots: 5, profit_loss: 450, pips: 90, openedAgo: DAY, heldMs: 4 * HOUR, tags: ['Breakout', 'News'], mistakes: [], emotional_state: 'greed', notes: 'Rode the move after the CPI release.' },
  { symbol: 'BTCUSD', type: 'Short', entry_price: 66420, exit_price: 66550, lots: 0.1, profit_loss: -13, pips: -130, openedAgo: 6 * HOUR, heldMs: 0.5 * HOUR, tags: ['Scalp'], mistakes: [], emotional_state: 'neutral', notes: 'Small scalp, stopped out.' },
];

/** Five example trades, so a new account has something to look at. */
export async function addSampleTrades(userId: string, accountId: string | null): Promise<number> {
  for (const { openedAgo, heldMs, ...trade } of SAMPLES) {
    const opened = Date.now() - openedAgo;
    await addTrade({
      ...trade,
      id: crypto.randomUUID(),
      user_id: userId,
      account_id: accountId,
      quantity: trade.lots ?? 0,
      entry_time: new Date(opened).toISOString(),
      exit_time: new Date(opened + heldMs).toISOString(),
      created_at: '',
      updated_at: '',
    });
  }
  return SAMPLES.length;
}
