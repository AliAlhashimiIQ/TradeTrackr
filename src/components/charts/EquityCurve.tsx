'use client';

import React, { useMemo } from 'react';
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { money, pnl } from '@/lib/format';
import { axisMoney, axisProps, CHART, ChartEmpty, ChartTip, LegendKey, longDate, niceTicks, shortDate, type TipRow } from './theme';

export interface EquityPoint {
  /** YYYY-MM-DD */
  date: string;
  value: number;
}

interface EquityCurveProps {
  data: EquityPoint[];
  /** Same period with some trades taken out. Must start from the same balance. */
  simulatedData?: EquityPoint[];
  simulatedLabel?: string;
  initialCapital: number;
  height?: number;
}

interface Row {
  date: string;
  actual: number;
  simulated?: number;
}

/** Both lines on one list of days; a day without trades keeps the last balance. */
function mergeSeries(actual: EquityPoint[], simulated: EquityPoint[], start: number): Row[] {
  const a = new Map(actual.map((p) => [p.date, p.value]));
  const s = new Map(simulated.map((p) => [p.date, p.value]));
  const days = Array.from(new Set([...a.keys(), ...s.keys()])).sort();
  let lastA = start;
  let lastS = start;
  return days.map((date) => {
    lastA = a.get(date) ?? lastA;
    lastS = s.get(date) ?? lastS;
    return simulated.length ? { date, actual: lastA, simulated: lastS } : { date, actual: lastA };
  });
}

export default function EquityCurve({ data, simulatedData = [], simulatedLabel = 'Without those trades', initialCapital, height = 300 }: EquityCurveProps) {
  const rows = useMemo(() => mergeSeries(data, simulatedData, initialCapital), [data, simulatedData, initialCapital]);
  const compare = simulatedData.length > 0;

  if (rows.length === 0) return <ChartEmpty height={height}>Close a trade and your balance shows up here.</ChartEmpty>;

  const values = rows.flatMap((r) => (r.simulated == null ? [r.actual] : [r.actual, r.simulated])).concat(initialCapital);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const ticks = niceTicks(min, max);
  const floor = ticks[0];
  const ceiling = ticks[ticks.length - 1];

  return (
    <div>
      {compare && (
        <div className="mb-3">
          <LegendKey items={[{ label: 'What happened', color: CHART.line }, { label: simulatedLabel, color: CHART.compare, shape: 'dash' }]} />
        </div>
      )}
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={CHART.grid} />
          <XAxis dataKey="date" {...axisProps} tickFormatter={shortDate} minTickGap={48} dy={6} />
          <YAxis {...axisProps} width={70} domain={[floor, ceiling]} ticks={ticks} tickFormatter={axisMoney(floor, ceiling)} />
          <Tooltip
            cursor={{ stroke: CHART.baseline, strokeWidth: 1 }}
            isAnimationActive={false}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const row = payload[0].payload as Row;
              const tip: TipRow[] = [{ label: 'Balance', value: money(row.actual), color: CHART.line }];
              if (row.simulated != null) {
                tip.push({ label: simulatedLabel, value: money(row.simulated), color: '#f2f3f6', dashed: true });
                tip.push({ label: 'Difference', value: pnl(row.simulated - row.actual) });
              } else {
                tip.push({ label: 'Since start', value: pnl(row.actual - initialCapital) });
              }
              return <ChartTip title={longDate(row.date)} rows={tip} />;
            }}
          />
          <ReferenceLine y={initialCapital} stroke={CHART.baseline} strokeOpacity={0.55} strokeDasharray="4 4" />
          <Area type="linear" dataKey="actual" stroke={CHART.line} strokeWidth={2} fill={CHART.line} fillOpacity={compare ? 0 : 0.08} dot={rows.length === 1} activeDot={{ r: 4, stroke: CHART.surface, strokeWidth: 2 }} isAnimationActive={false} baseValue={floor} />
          {compare && (
            <Line type="linear" dataKey="simulated" stroke={CHART.compare} strokeWidth={2} strokeDasharray="5 4" dot={false} activeDot={{ r: 4, stroke: CHART.surface, strokeWidth: 2 }} isAnimationActive={false} />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
