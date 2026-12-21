import React from 'react';
import { money, moneyAxis } from '@/lib/format';

/**
 * One look for every chart. Green and red only ever mean money made or lost;
 * the equity line is brand blue, comparisons are ink.
 */
export const CHART = {
  line: 'var(--primary)',
  compare: 'var(--foreground)',
  gain: 'var(--gain)',
  loss: 'var(--loss)',
  grid: 'var(--hairline)',
  baseline: 'var(--fg-subtle)',
  surface: 'var(--card-bg)',
};

export const axisProps = {
  tick: { fill: 'var(--fg-subtle)', fontSize: 12 },
  tickLine: false,
  axisLine: false,
} as const;

/** Full dollars while the range is small, so neighbouring ticks never read the same. */
export const axisMoney = (min: number, max: number) => (value: number) =>
  max - min < 10_000 ? money(Math.round(value), { decimals: 0 }) : moneyAxis(value);

/** Round tick values (1, 2, 2.5 or 5 times a power of ten) that cover min to max. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  const span = max - min || Math.abs(max) || 1;
  const raw = span / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * power >= raw) ?? 10) * power;
  const first = Math.floor(min / step + 1e-9);
  const last = Math.ceil(max / step - 1e-9);
  return Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toPrecision(12)));
}

export const shortDate = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export const longDate = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

export interface TipRow {
  label: string;
  value: string;
  /** Mark colour, drawn as a small key beside the row. */
  color?: string;
  dashed?: boolean;
}

export function ChartTip({ title, rows }: { title: string; rows: TipRow[] }) {
  return (
    <div className="pointer-events-none min-w-[150px] rounded-md bg-[var(--tooltip-bg)] px-3 py-2.5 text-xs text-[#f2f3f6] shadow-xl">
      <p className="mb-1.5 text-[#b9bfc8]">{title}</p>
      <dl className="space-y-1">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-5">
            <dt className="flex items-center gap-1.5 text-[#b9bfc8]">
              {row.color && <span className="inline-block w-3 border-t-2" style={{ borderColor: row.color, borderStyle: row.dashed ? 'dashed' : 'solid' }} />}
              {row.label}
            </dt>
            <dd className="font-semibold tabular-nums">{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function LegendKey({ items }: { items: { label: string; color: string; shape?: 'line' | 'dash' | 'box' }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--fg-muted)]">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          {item.shape === 'box' ? (
            <span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: item.color }} />
          ) : (
            <span className="w-4 border-t-2" style={{ borderColor: item.color, borderStyle: item.shape === 'dash' ? 'dashed' : 'solid' }} />
          )}
          {item.label}
        </li>
      ))}
    </ul>
  );
}

export function ChartEmpty({ height = 280, children }: { height?: number; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-center px-6 text-center text-sm text-[var(--fg-subtle)]" style={{ height }}>
      {children}
    </div>
  );
}
