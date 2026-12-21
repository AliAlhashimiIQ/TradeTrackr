/** The words the app offers for describing a trade. People can always add their own. */

export const MOODS = [
  { value: 'confident', label: 'Confident' },
  { value: 'calm', label: 'Calm' },
  { value: 'neutral', label: 'Neutral' },
  { value: 'anxious', label: 'Anxious' },
  { value: 'fomo', label: 'FOMO' },
  { value: 'revenge', label: 'Revenge' },
  { value: 'fear', label: 'Fear' },
  { value: 'greed', label: 'Greed' },
] as const;

export const moodLabel = (value?: string | null): string => {
  if (!value) return '';
  const known = MOODS.find((m) => m.value === value.toLowerCase());
  return known ? known.label : value.charAt(0).toUpperCase() + value.slice(1);
};

export const PRESET_TAGS = ['Breakout', 'Reversal', 'Trend', 'Scalp', 'Swing', 'News', 'Supply/Demand', 'Prop Firm', 'Sniper Entry'];

export const PRESET_MISTAKES = [
  'FOMO Entry', 'Revenge Trade', 'Moved Stop Loss', 'Too Large Size', 'Early Exit',
  'Late Entry', 'No Plan', 'Overtrading', 'Held Through News',
];

export const COMMON_SYMBOLS = ['XAUUSD', 'EURUSD', 'GBPUSD', 'USDJPY', 'US100', 'US30', 'BTCUSD', 'ETHUSD'];

/** Rules are stored on a setup as a JSON list. */
export function parseRules(rules: unknown): string[] {
  let value = rules;
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch { return []; }
  }
  return Array.isArray(value) ? value.map((r) => String(r).trim()).filter(Boolean) : [];
}

/** Distinct values, most used first. Names that differ only by case count as one. */
export function byUse(values: (string | null | undefined)[]): { name: string; count: number }[] {
  const seen = new Map<string, { name: string; count: number }>();
  values.forEach((value) => {
    const name = value?.trim();
    if (!name) return;
    const key = name.toLowerCase();
    const entry = seen.get(key);
    if (entry) entry.count += 1;
    else seen.set(key, { name, count: 1 });
  });
  return Array.from(seen.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}
