'use client';

import React, { useMemo } from 'react';
import type { HeatmapData } from '@/lib/tradeMetrics';
import { pnl, plural } from '@/lib/format';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Net result by weekday and hour of entry, in the trader's own time zone. */
export default function PerformanceHeatmap({ data }: { data: HeatmapData[] }) {
  const { hours, days, cells, peak } = useMemo(() => {
    const active = data.filter((d) => d.trades > 0);
    const order = Array.from(new Set(data.map((d) => d.hour)));
    const used = active.map((d) => order.indexOf(d.hour));
    const from = Math.min(...used);
    const to = Math.max(...used);
    return {
      hours: active.length ? order.slice(from, to + 1) : [],
      days: DAYS.filter((day, i) => i < 5 || active.some((d) => d.day === day)),
      cells: new Map(active.map((d) => [`${d.day}|${d.hour}`, d])),
      peak: Math.max(1, ...active.map((d) => Math.abs(d.pnL))),
    };
  }, [data]);

  if (hours.length === 0) return <p className="py-10 text-center text-sm text-[var(--fg-subtle)]">No trades in this period.</p>;

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-separate border-spacing-[2px]" style={{ tableLayout: 'fixed' }}>
        <caption className="sr-only">Net P&amp;L by weekday and hour of entry</caption>
        <thead>
          <tr>
            <th className="w-12 !bg-transparent" />
            {hours.map((hour, i) => (
              <th key={hour} scope="col" className="pb-1 text-center text-xs font-normal text-[var(--fg-subtle)] !bg-transparent">
                {hours.length > 14 && i % 2 ? <span className="sr-only">{hour}</span> : hour}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {days.map((day) => (
            <tr key={day}>
              <th scope="row" className="pr-2 text-left text-xs font-normal text-[var(--fg-subtle)] !bg-transparent">{day.slice(0, 3)}</th>
              {hours.map((hour) => {
                const cell = cells.get(`${day}|${hour}`);
                if (!cell) return <td key={hour} className="h-9 rounded-[4px] bg-[var(--surface-2)]" />;
                const strength = 16 + Math.sqrt(Math.abs(cell.pnL) / peak) * 54;
                const label = `${day} ${hour}: ${pnl(cell.pnL)}, ${plural(cell.trades, 'trade')}, ${cell.winRate.toFixed(0)}% won`;
                return (
                  <td
                    key={hour}
                    title={label}
                    aria-label={label}
                    className="h-9 rounded-[4px] text-center text-[11px] font-medium tabular-nums text-[var(--foreground)]"
                    style={{ background: `color-mix(in srgb, var(${cell.pnL >= 0 ? '--gain' : '--loss'}) ${strength}%, var(--card-bg))` }}
                  >
                    <span className={hours.length > 14 ? 'hidden 2xl:inline' : ''}>{pnl(cell.pnL, 0)}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
