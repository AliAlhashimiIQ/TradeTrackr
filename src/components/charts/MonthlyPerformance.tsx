'use client';

import React from 'react';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { MonthlyPerformance as MonthRow } from '@/lib/tradeMetrics';
import { moneyAxis, percent, pnl } from '@/lib/format';
import { axisProps, CHART, ChartEmpty, ChartTip, niceTicks } from './theme';

export default function MonthlyPerformance({ data, height = 240 }: { data: MonthRow[]; height?: number }) {
  if (data.length === 0) return <ChartEmpty height={height}>Each month you trade gets a bar here.</ChartEmpty>;
  const labelled = data.length <= 8;
  const ticks = niceTicks(Math.min(0, ...data.map((m) => m.pnL)), Math.max(0, ...data.map((m) => m.pnL)), 3);

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 20, right: 8, left: 0, bottom: 4 }}>
        <CartesianGrid vertical={false} stroke={CHART.grid} />
        <XAxis dataKey="month" {...axisProps} tickFormatter={(m: string) => m.split(' ')[0]} dy={6} />
        <YAxis {...axisProps} width={56} tickFormatter={moneyAxis} domain={[ticks[0], ticks[ticks.length - 1]]} ticks={ticks} />
        <Tooltip
          cursor={{ fill: 'var(--hover-bg)' }}
          isAnimationActive={false}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const row = payload[0].payload as MonthRow;
            return <ChartTip title={row.month} rows={[{ label: 'Net P&L', value: pnl(row.pnL) }, { label: 'Trades', value: String(row.trades) }, { label: 'Win rate', value: percent(row.winRate) }, { label: 'Average day', value: pnl(row.avgDailyPnL) }]} />;
          }}
        />
        <ReferenceLine y={0} stroke={CHART.baseline} strokeOpacity={0.6} />
        <Bar dataKey="pnL" maxBarSize={44} radius={[4, 4, 0, 0]} isAnimationActive={false}>
          {data.map((row) => <Cell key={row.month} fill={row.pnL >= 0 ? CHART.gain : CHART.loss} />)}
          {labelled && <LabelList dataKey="pnL" position="top" formatter={(v: number) => pnl(v, 0)} style={{ fill: 'var(--fg-muted)', fontSize: 12, fontVariantNumeric: 'tabular-nums' }} />}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
