/**
 * Utility functions for Forex trading metrics
 */

const CURRENCIES = [
  'USD', 'EUR', 'GBP', 'JPY', 'CHF', 'AUD', 'NZD', 'CAD', 'SGD', 'HKD', 'NOK', 'SEK', 'DKK', 'PLN',
  'HUF', 'CZK', 'TRY', 'ZAR', 'MXN', 'CNH', 'CNY', 'THB', 'ILS', 'INR', 'RUB', 'XAU', 'XAG',
];

/**
 * Brokers add their own endings to symbols (EURUSD.m, XAUUSDm, EURUSD-ECN, GBPUSD_i).
 * Returns the plain instrument so sizing and pips work for all of them.
 */
export const baseSymbol = (symbol: string): string => {
  const upper = (symbol || '').toUpperCase().trim();
  const pair = upper.replace(/[^A-Z0-9]/g, '').slice(0, 6);
  if (CURRENCIES.includes(pair.slice(0, 3)) && CURRENCIES.includes(pair.slice(3, 6))) return pair;
  return upper.split(/[._\-#+!]/)[0].replace(/[^A-Z0-9]/g, '');
};

/**
 * Checks if a symbol is a currency pair (metals quoted as XAUUSD count too)
 */
export const isForexPair = (symbol: string): boolean => {
  const base = baseSymbol(symbol);
  return base.length === 6 && CURRENCIES.includes(base.slice(0, 3)) && CURRENCIES.includes(base.slice(3));
};

/**
 * Checks if a symbol is a JPY pair
 */
export const isJpyPair = (symbol: string): boolean => {
  return symbol.toUpperCase().includes('JPY');
};

/**
 * Gets the pip/point multiplier for a given symbol
 */
export const getPipMultiplier = (symbol: string): number => {
  if (!symbol) return 10000;
  const cleanSymbol = baseSymbol(symbol);

  // Gold
  if (cleanSymbol === 'XAUUSD' || cleanSymbol === 'GOLD') {
    return 10; // 1 pip = 0.1 price move
  }
  // Silver
  if (cleanSymbol === 'XAGUSD' || cleanSymbol === 'SILVER') {
    return 100; // 1 pip = 0.01 price move
  }
  // Cryptos
  const cryptos = ['BTC', 'ETH', 'SOL', 'ADA', 'DOT', 'DOGE', 'XRP', 'LTC', 'LINK', 'BNB', 'SHIB', 'AVAX', 'MATIC'];
  if (cryptos.some(crypto => cleanSymbol.startsWith(crypto))) {
    return 1; // 1 point = 1.0 price move
  }
  // Indices / Futures
  const indices = ['US30', 'NAS100', 'NDX', 'SPX500', 'SPX', 'GER30', 'DE30', 'UK100', 'JPN225', 'HK50', 'US100'];
  if (indices.some(index => cleanSymbol.includes(index))) {
    return 1; // 1 point = 1.0 price move
  }
  
  if (isJpyPair(symbol)) {
    return 100; // 1 pip = 0.01 price move
  }
  
  if (isForexPair(symbol)) {
    return 10000; // 1 pip = 0.0001 price move
  }

  return 1;
};

/**
 * Checks if a symbol uses Lots instead of Quantity (for Forex, Commodities, Crypto, and Indices CFDs)
 */
export const usesLots = (symbol: string): boolean => {
  if (!symbol) return false;
  const cleanSymbol = baseSymbol(symbol);
  
  if (isForexPair(symbol)) return true;
  if (['XAUUSD', 'GOLD', 'XAGUSD', 'SILVER'].includes(cleanSymbol)) return true;
  
  const cryptos = ['BTC', 'ETH', 'SOL', 'ADA', 'DOT', 'DOGE', 'XRP', 'LTC', 'LINK', 'BNB', 'SHIB', 'AVAX', 'MATIC'];
  if (cryptos.some(crypto => cleanSymbol.startsWith(crypto))) return true;
  
  const indices = ['US30', 'NAS100', 'NDX', 'SPX500', 'SPX', 'GER30', 'DE30', 'UK100', 'JPN225', 'HK50', 'US100'];
  if (indices.some(index => cleanSymbol.includes(index))) return true;
  
  return false;
};

/**
 * Calculates pips for a trade
 */
export const calculatePips = (
  entryPrice: number,
  exitPrice: number,
  type: 'Long' | 'Short',
  symbol: string
): number => {
  if (!entryPrice || !exitPrice) return 0;
  
  const diff = type === 'Long' ? exitPrice - entryPrice : entryPrice - exitPrice;
  const multiplier = getPipMultiplier(symbol);
  
  return Number((diff * multiplier).toFixed(1));
};

/**
 * Formats a lot size for display
 */
export const formatLots = (lots?: number): string => {
  if (lots === undefined || lots === null) return '0.00';
  return lots.toFixed(2);
};

/**
 * Formats pips for display
 */
export const formatPips = (pips?: number): string => {
  if (pips === undefined || pips === null) return '0.0';
  return `${pips > 0 ? '+' : ''}${pips.toFixed(1)}`;
};

/**
 * Gets the volume/lot multiplier for a given symbol
 */
export const getSymbolMultiplier = (symbol: string): number => {
  if (!symbol) return 100000;
  const cleanSymbol = baseSymbol(symbol);
  
  // Gold
  if (cleanSymbol === 'XAUUSD' || cleanSymbol === 'GOLD') {
    return 100;
  }
  // Silver
  if (cleanSymbol === 'XAGUSD' || cleanSymbol === 'SILVER') {
    return 5000;
  }
  // Cryptos
  const cryptos = ['BTC', 'ETH', 'SOL', 'ADA', 'DOT', 'DOGE', 'XRP', 'LTC', 'LINK', 'BNB', 'SHIB', 'AVAX', 'MATIC'];
  if (cryptos.some(crypto => cleanSymbol.startsWith(crypto))) {
    return 1;
  }
  // Indices / Futures
  const indices = ['US30', 'NAS100', 'NDX', 'SPX500', 'SPX', 'GER30', 'DE30', 'UK100', 'JPN225', 'HK50', 'US100'];
  if (indices.some(index => cleanSymbol.includes(index))) {
    return 1;
  }
  
  // Standard Forex
  if (isForexPair(symbol)) {
    return 100000;
  }
  
  // Default for stocks / everything else
  return 1;
};

