import React from 'react';
import { percent, pnl } from '@/lib/format';
import { EmptyNote } from '@/components/ui/Page';

export interface BreakdownRow {
  name: string;
  trades: number;
  winRate: number;
  pnL: number;
}

/**
 * The one way to rank things by money: a bar left or right of a shared zero,
 * then the figures. Used for setups, symbols, sessions, sides and mistakes.
 */
export default function BreakdownTable({ rows, nameLabel, empty, limit }: {
  rows: BreakdownRow[];
  nameLabel: string;
  empty: string;
  limit?: number;
}) {
  if (rows.length === 0) return <EmptyNote>{empty}</EmptyNote>;
  const shown = limit ? rows.slice(0, limit) : rows;
  const low = Math.min(0, ...shown.map((r) => r.pnL));
  const high = Math.max(0, ...shown.map((r) => r.pnL));
  const span = high - low || 1;
  const zero = (-low / span) * 100;

  return (
    <div className="overflow-x-auto">
      <table className="ledger-table">
        <thead>
          <tr>
            <th scope="col">{nameLabel}</th>
            <th scope="col" className="hidden w-[28%] sm:table-cell"><span className="sr-only">Net P&amp;L bar</span></th>
            <th scope="col" className="num">Trades</th>
            <th scope="col" className="num">Won</th>
            <th scope="col" className="num">Net P&amp;L</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((row) => (
            <tr key={row.name}>
              <td className="font-medium !text-[var(--foreground)] sm:whitespace-nowrap">{row.name}</td>
              <td className="hidden sm:table-cell">
                <div className="relative h-2.5" aria-hidden="true">
                  <span className="absolute -inset-y-1 w-px bg-[var(--fg-subtle)] opacity-40" style={{ left: `${zero}%` }} />
                  <span
                    className={`absolute inset-y-0 ${row.pnL >= 0 ? 'rounded-r-[3px] bg-[var(--gain)]' : 'rounded-l-[3px] bg-[var(--loss)]'}`}
                    style={{ left: `${row.pnL >= 0 ? zero : zero - (Math.abs(row.pnL) / span) * 100}%`, width: `${(Math.abs(row.pnL) / span) * 100}%` }}
                  />
                </div>
              </td>
              <td className="num">{row.trades}</td>
              <td className="num">{percent(row.winRate, 0)}</td>
              <td className="num font-semibold" style={{ color: row.pnL > 0 ? 'var(--gain-text)' : row.pnL < 0 ? 'var(--loss)' : 'var(--foreground)' }}>{pnl(row.pnL)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
