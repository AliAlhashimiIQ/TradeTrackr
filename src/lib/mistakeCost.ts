import type { Trade } from './types';

type MistakeTrade = { profit_loss: Trade['profit_loss']; mistakes?: string[] | null };

export interface MistakeLine {
  mistake: string;
  trades: number;
  /** Net P&L of every trade tagged with this mistake. Negative means it cost money. */
  net: number;
}

export interface MistakeCost {
  /** One line per mistake, most expensive first. A trade with two mistakes appears on both lines. */
  lines: MistakeLine[];
  /** Trades with at least one mistake, each counted once. */
  mistakeTrades: number;
  cleanTrades: number;
  /** Net P&L of all mistake trades, each counted once. */
  mistakeNet: number;
  /** Net P&L of the trades with no mistake. */
  cleanNet: number;
  /** mistakeNet + cleanNet */
  net: number;
}

/**
 * What broken rules did to the account.
 *
 * Uses the net result, wins included: a FOMO entry that happened to win still
 * counts, so the figure cannot be inflated by leaving lucky trades out.
 */
export function calculateMistakeCost(trades: MistakeTrade[]): MistakeCost {
  const byMistake = new Map<string, MistakeLine>();
  let mistakeTrades = 0;
  let mistakeNet = 0;
  let cleanNet = 0;

  for (const trade of trades) {
    const result = Number(trade.profit_loss) || 0;
    const names = new Set((trade.mistakes || []).map((m) => m.trim()).filter(Boolean));
    if (names.size === 0) {
      cleanNet += result;
      continue;
    }
    mistakeTrades += 1;
    mistakeNet += result;
    names.forEach((mistake) => {
      const line = byMistake.get(mistake) || { mistake, trades: 0, net: 0 };
      line.trades += 1;
      line.net += result;
      byMistake.set(mistake, line);
    });
  }

  return {
    lines: Array.from(byMistake.values()).sort((a, b) => a.net - b.net),
    mistakeTrades,
    cleanTrades: trades.length - mistakeTrades,
    mistakeNet,
    cleanNet,
    net: mistakeNet + cleanNet,
  };
}
