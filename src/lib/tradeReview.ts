import type { Trade } from './types';

export type ReviewReason = 'large-loss' | 'mistake' | 'loss';

export const REVIEW_REASONS: Record<ReviewReason, string> = {
  'large-loss': 'Large loss, no note',
  mistake: 'Mistake tagged, no note',
  loss: 'Loss, no note',
};

const isTagged = (trade: Trade) => (trade.mistakes || []).some((m) => m.trim());

/** Trades worth a sentence: a loss or a tagged mistake with nothing written yet. */
export function reviewReasons(trades: Trade[]): Map<string, ReviewReason> {
  const losses = trades.filter((t) => t.profit_loss < 0);
  const averageLoss = losses.length ? losses.reduce((s, t) => s + Math.abs(t.profit_loss), 0) / losses.length : 0;
  const reasons = new Map<string, ReviewReason>();
  trades.forEach((trade) => {
    if (trade.notes?.trim()) return;
    if (trade.profit_loss < 0 && losses.length >= 5 && Math.abs(trade.profit_loss) > averageLoss * 2) reasons.set(trade.id, 'large-loss');
    else if (isTagged(trade)) reasons.set(trade.id, 'mistake');
    else if (trade.profit_loss < 0) reasons.set(trade.id, 'loss');
  });
  return reasons;
}
