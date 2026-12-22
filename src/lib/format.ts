import { isForexPair, isJpyPair } from './forexUtils';

/**
 * One place for how numbers look in the app.
 *
 * Money always carries its minus sign and thousands separators. Pass `sign`
 * for results (P&L), where a gain should also show its plus.
 */

interface MoneyOptions {
  /** Show "+" on gains. Use for P&L, not for balances. */
  sign?: boolean;
  /** 2 by default; use 0 for dense places such as calendar cells. */
  decimals?: 0 | 2;
}

const moneyFormatters: Record<0 | 2, Intl.NumberFormat> = {
  0: new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 0 }),
  2: new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }),
};

export function money(value: number | null | undefined, { sign = false, decimals = 2 }: MoneyOptions = {}): string {
  const n = Number(value);
  if (value == null || !Number.isFinite(n)) return '—';
  const text = moneyFormatters[decimals].format(Math.abs(n));
  // Decide the sign from the rounded text so -0.004 never prints as "-$0.00".
  const isZero = !/[1-9]/.test(text);
  if (isZero) return text;
  if (n < 0) return `-${text}`;
  return sign ? `+${text}` : text;
}

/** Signed result, e.g. +$1,240.50 or -$300.12. */
export const pnl = (value: number | null | undefined, decimals: 0 | 2 = 2) => money(value, { sign: true, decimals });

/** Short axis label that keeps the minus sign: -$1.2k, $98k. */
export function moneyAxis(value: number): string {
  const abs = Math.abs(value);
  const prefix = value < 0 ? '-$' : '$';
  if (abs >= 1_000_000) return `${prefix}${trim(abs / 1_000_000)}m`;
  if (abs >= 1_000) return `${prefix}${trim(abs / 1_000)}k`;
  return `${prefix}${trim(abs)}`;
}

const trim = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(n < 10 ? 2 : 1).replace(/\.?0+$/, ''));

export function percent(value: number | null | undefined, decimals = 1): string {
  const n = Number(value);
  if (value == null || !Number.isFinite(n)) return '—';
  return `${n.toFixed(decimals)}%`;
}

/** Profit factor and similar ratios, where "no losses yet" is infinite. */
export function ratio(value: number | null | undefined, decimals = 2): string {
  if (value == null || Number.isNaN(Number(value))) return '—';
  if (!Number.isFinite(Number(value)) || Number(value) >= 99) return '∞';
  return Number(value).toFixed(decimals);
}

/** Decimals a price is normally quoted with for this instrument. */
export function priceDecimals(symbol: string, price: number): number {
  const clean = (symbol || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (/^(XAU|XAG|GOLD|SILVER)/.test(clean)) return clean.startsWith('XAG') || clean === 'SILVER' ? 3 : 2;
  if (/^(BTC|ETH|SOL|BNB|LTC)/.test(clean)) return 2;
  if (isJpyPair(clean)) return 3;
  if (isForexPair(clean)) return 5;
  return Math.abs(price) < 10 ? 4 : 2;
}

/** 20883.53814 on US100 becomes 20,883.54; 1.0852 on EURUSD stays 1.08520. */
export function price(symbol: string, value: number | null | undefined): string {
  const n = Number(value);
  if (value == null || !Number.isFinite(n) || n === 0) return '—';
  const d = priceDecimals(symbol, n);
  return n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
}

/** Local calendar day as YYYY-MM-DD. Never use toISOString for "today": it is UTC. */
export function localDay(value: Date | string | number): string {
  const d = new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

/** Text colour for signed money. Zero stays neutral. */
export function moneyTone(value: number | null | undefined): string {
  const n = Number(value) || 0;
  if (Math.abs(n) < 0.005) return 'text-[var(--foreground)]';
  return n > 0 ? 'text-[var(--gain-text)]' : 'text-[var(--loss)]';
}
