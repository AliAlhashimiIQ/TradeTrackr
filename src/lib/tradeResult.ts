import { baseSymbol, getSymbolMultiplier, isForexPair } from './forexUtils';

export interface ResultEstimate {
  /** Profit or loss in dollars before costs, or null when it cannot be worked out from prices alone. */
  amount: number | null;
  /** Why there is no amount, in words for the person filling in the form. */
  reason?: string;
}

const NON_USD_INDICES = /^(GER|DE)(30|40)|^UK100|^JPN225|^JP225|^HK50|^EU50|^STOXX|^FRA40|^AUS200/;

/**
 * What a trade made in dollars, from its prices. Pairs quoted in dollars are exact. Pairs that
 * start with USD are converted at the exit price. Other crosses need a third rate that the form
 * does not have, so they return null instead of a wrong number.
 */
export function estimateResult(symbol: string, type: 'Long' | 'Short', entry: number, exit: number, size: number): ResultEstimate {
  if (!symbol || !(entry > 0) || !(exit > 0) || !(size > 0)) return { amount: null };
  const base = baseSymbol(symbol);
  const move = type === 'Long' ? exit - entry : entry - exit;
  const inQuoteCurrency = move * size * getSymbolMultiplier(base);
  const rounded = (n: number) => ({ amount: Number(n.toFixed(2)) });

  if (isForexPair(base)) {
    if (base.endsWith('USD')) return rounded(inQuoteCurrency);
    if (base.startsWith('USD')) return rounded(inQuoteCurrency / exit);
    return { amount: null, reason: `${base} pays out in ${base.slice(3)}, so copy the result from your broker.` };
  }
  if (NON_USD_INDICES.test(base)) {
    return { amount: null, reason: `${base} is not priced in dollars, so copy the result from your broker.` };
  }
  return rounded(inQuoteCurrency);
}

/** Reward compared with the risk taken at the stop. Null without a usable stop. */
export function rMultiple(type: 'Long' | 'Short', entry: number, exit: number, stop: number | null | undefined): number | null {
  if (!stop || !(entry > 0) || !(exit > 0)) return null;
  const risk = type === 'Long' ? entry - stop : stop - entry;
  // A stop moved past the entry (trailing) no longer says what was risked.
  if (risk <= 0) return null;
  const move = type === 'Long' ? exit - entry : entry - exit;
  return Number((move / risk).toFixed(2));
}

/** "2h 15m", "3d 4h", "45s". Empty when the times are missing or equal. */
export function heldFor(entryTime?: string | null, exitTime?: string | null): string {
  if (!entryTime || !exitTime) return '';
  const seconds = Math.round((new Date(exitTime).getTime() - new Date(entryTime).getTime()) / 1000);
  if (!(seconds > 0)) return '';
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days) return hours % 24 ? `${days}d ${hours % 24}h` : `${days}d`;
  if (hours) return minutes % 60 ? `${hours}h ${minutes % 60}m` : `${hours}h`;
  return minutes ? `${minutes}m` : `${seconds}s`;
}
