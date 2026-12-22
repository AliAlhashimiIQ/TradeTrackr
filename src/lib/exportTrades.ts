import type { Trade } from './types';
import { moodLabel } from './tradeVocab';

/**
 * One CSV cell. Quotes what needs quoting, and stops a note that starts with "=" from running
 * as a formula when the file is opened in a spreadsheet. Plain numbers are left alone.
 */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function tradesToCsv(trades: Trade[], accountNames: Record<string, string> = {}): string {
  const columns: [string, (t: Trade) => unknown][] = [
    ['symbol', (t) => t.symbol],
    ['type', (t) => t.type],
    ['entry_time', (t) => t.entry_time],
    ['exit_time', (t) => t.exit_time],
    ['entry_price', (t) => t.entry_price],
    ['exit_price', (t) => t.exit_price],
    ['lots', (t) => t.lots ?? t.quantity],
    ['profit_loss', (t) => t.profit_loss],
    ['commission', (t) => t.commission],
    ['swap', (t) => t.swap],
    ['stop_loss', (t) => t.stop_loss],
    ['take_profit', (t) => t.take_profit],
    ['setup', (t) => t.strategy],
    ['mistakes', (t) => (t.mistakes || []).join('; ')],
    ['mood', (t) => moodLabel(t.emotional_state)],
    ['tags', (t) => (t.tags || []).join('; ')],
    ['account', (t) => (t.account_id ? accountNames[t.account_id] : '')],
    ['notes', (t) => t.notes],
  ];
  const rows = [columns.map(([name]) => name).join(','), ...trades.map((t) => columns.map(([, get]) => csvCell(get(t))).join(','))];
  return rows.join('\r\n');
}

export function downloadTradesCsv(trades: Trade[], accountNames?: Record<string, string>): void {
  // The byte-order mark makes Excel read Arabic and other non-Latin notes correctly.
  const blob = new Blob(['\uFEFF', tradesToCsv(trades, accountNames)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `tradetrackr-trades-${new Date().toLocaleDateString('en-CA')}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
