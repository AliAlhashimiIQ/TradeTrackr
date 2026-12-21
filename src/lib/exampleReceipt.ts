import type { MistakeCost } from './mistakeCost';

/**
 * Example figures for public pages, always labelled as an example. They match the
 * product screenshots in public/product, so update both together.
 */
export const EXAMPLE_RECEIPT: MistakeCost = {
  lines: [
    { mistake: 'Revenge Trading', trades: 5, net: -1254.03 },
    { mistake: 'Moved Stop Loss', trades: 4, net: -1038.58 },
    { mistake: 'Oversized', trades: 3, net: -592.4 },
    { mistake: 'FOMO', trades: 2, net: -382.87 },
  ],
  mistakeTrades: 14,
  cleanTrades: 28,
  mistakeNet: -3267.88,
  cleanNet: 5017.95,
  net: 1750.07,
};
