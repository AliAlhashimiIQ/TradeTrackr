/**
 * Identifies a trade for duplicate checks. Times are compared as instants, because the
 * database returns "2026-12-21T08:00:00+00:00" for what the importer sent as "…08:00:00.000Z".
 */
export function tradeKey(trade: { symbol?: string | null; entry_time?: string | null; lots?: number | string | null }): string {
  const time = trade.entry_time ? new Date(trade.entry_time).getTime() : NaN;
  return `${trade.symbol ?? ''}|${Number.isNaN(time) ? trade.entry_time ?? '' : time}|${Number(trade.lots) || 0}`;
}

/**
 * The same trade read with a different time zone: same prices, size and minute, some hours apart.
 * Null when the prices are missing, because then too little is left to compare.
 */
export function shiftedTradeKey(trade: {
  symbol?: string | null; entry_time?: string | null; lots?: number | string | null;
  entry_price?: number | string | null; exit_price?: number | string | null;
}): string | null {
  const entry = Number(trade.entry_price), exit = Number(trade.exit_price);
  const time = trade.entry_time ? new Date(trade.entry_time).getTime() : NaN;
  if (!entry || !exit || Number.isNaN(time)) return null;
  return `${trade.symbol ?? ''}|${Number(trade.lots) || 0}|${entry}|${exit}|${time % 3_600_000}`;
}
