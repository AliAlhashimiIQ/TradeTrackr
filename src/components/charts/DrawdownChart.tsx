'use client';

import React from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { TimeSeriesPerformance } from '@/lib/tradeMetrics';
import { money, percent } from '@/lib/format';
import { axisProps, CHART, ChartEmpty, ChartTip, longDate, niceTicks, shortDate } from './theme';

/** How far below its own peak the account went each day. */
export default function DrawdownChart({ data, height = 240 }: { data: TimeSeriesPerformance[]; height?: number }) {
  if (data.length === 0) return <ChartEmpty height={height}>Drawdown appears once you have closed trades.</ChartEmpty>;
  const rows = data.map((d) => ({ date: d.date, dd: -d.drawdownPercent, amount: d.drawdown }));
  const ticks = niceTicks(Math.min(...rows.map((r) => r.dd), -0.5), 0, 3);

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={CHART.grid} />
        <XAxis dataKey="date" {...axisProps} tickFormatter={shortDate} minTickGap={48} dy={6} />
        <YAxis {...axisProps} width={52} domain={[ticks[0], 0]} ticks={ticks} tickFormatter={(v: number) => `${v}%`} />
        <Tooltip
          cursor={{ stroke: CHART.baseline, strokeWidth: 1 }}
          isAnimationActive={false}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const row = payload[0].payload as (typeof rows)[number];
            return <ChartTip title={longDate(row.date)} rows={[{ label: 'Below peak', value: percent(row.dd, 2), color: CHART.loss }, { label: 'Amount', value: money(-row.amount) }]} />;
          }}
        />
        <Area type="linear" dataKey="dd" stroke={CHART.loss} strokeWidth={2} fill={CHART.loss} fillOpacity={0.1} dot={false} activeDot={{ r: 4, stroke: CHART.surface, strokeWidth: 2 }} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
