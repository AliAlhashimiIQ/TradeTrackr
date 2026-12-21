import type { Trade } from './types';
import { calculateMistakeCost } from './mistakeCost';
import { plural, pnl } from './format';

export interface Finding {
  label: string;
  name: string;
  detail: string;
}

/** Fewer trades than this is luck, not a pattern. */
export const MIN_SAMPLE = 5;

interface Group {
  name: string;
  trades: number;
  wins: number;
  net: number;
}

function group(trades: Trade[], keyOf: (t: Trade) => string | null | undefined): Group[] {
  const map = new Map<string, Group>();
  trades.forEach((t) => {
    const name = keyOf(t);
    if (!name) return;
    const g = map.get(name) || { name, trades: 0, wins: 0, net: 0 };
    g.trades += 1;
    g.net += Number(t.profit_loss) || 0;
    if (t.profit_loss > 0) g.wins += 1;
    map.set(name, g);
  });
  return Array.from(map.values()).filter((g) => g.trades >= MIN_SAMPLE);
}

const describe = (g: Group) => `${pnl(g.net)} from ${plural(g.trades, 'trade')}, ${Math.round((g.wins / g.trades) * 100)}% won.`;

/** The three things worth knowing first, each counted from the trades on screen. */
export function buildFindings(trades: Trade[]): Finding[] {
  const setups = group(trades, (t) => t.strategy);
  const best = [...setups].sort((a, b) => b.net - a.net)[0];
  const places = [
    ...setups,
    ...group(trades, (t) => t.symbol),
    ...group(trades, (t) => new Date(t.entry_time).toLocaleDateString('en-US', { weekday: 'long' }) + 's'),
  ].sort((a, b) => a.net - b.net);
  const worst = places[0];
  const mistake = calculateMistakeCost(trades).lines[0];

  return [
    best && best.net > 0
      ? { label: 'Your best setup', name: best.name, detail: describe(best) }
      : { label: 'Your best setup', name: 'None yet', detail: `No setup is up money over ${MIN_SAMPLE} or more trades in this period.` },
    worst && worst.net < 0
      ? { label: 'Where you lose most', name: worst.name, detail: describe(worst) }
      : { label: 'Where you lose most', name: 'No weak spot', detail: `Nothing you traded ${MIN_SAMPLE} times or more lost money overall.` },
    mistake && mistake.net < 0
      ? { label: 'Your costliest mistake', name: mistake.mistake, detail: `${pnl(mistake.net)} from ${plural(mistake.trades, 'trade')}. Fix this one first.` }
      : { label: 'Your costliest mistake', name: 'None tagged', detail: 'Tag mistakes on your trades to see what each one costs.' },
  ];
}
