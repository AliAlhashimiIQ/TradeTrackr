/**
 * Identifies a trade for duplicate checks. Times are compared as instants, because the
 * database returns "2026-12-21T08:00:00+00:00" for what the importer sent as "…08:00:00.000Z".
 */
export function tradeKey(trade: { symbol?: string | null; entry_time?: string | null; lots?: number | string | null }): string {
  const time = trade.entry_time ? new Date(trade.entry_time).getTime() : NaN;
  return `${trade.symbol ?? ''}|${Number.isNaN(time) ? trade.entry_time ?? '' : time}|${Number(trade.lots) || 0}`;
}
