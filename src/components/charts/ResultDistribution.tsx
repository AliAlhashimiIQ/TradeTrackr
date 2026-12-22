'use client';

import React, { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { money, moneyAxis, plural } from '@/lib/format';
import { axisProps, CHART, ChartEmpty, ChartTip } from './theme';

const NICE_STEPS = [1, 2, 2.5, 5, 10];

/** Round bucket width so about 12 buckets cover the range, with zero always on an edge. */
export function buildBuckets(results: number[], target = 12) {
  if (results.length === 0) return [];
  const min = Math.min(...results, 0);
  const max = Math.max(...results, 0);
  const raw = (max - min) / target || 1;
  const power = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = (NICE_STEPS.find((n) => n * power >= raw) ?? 10) * power;
  const first = Math.floor(min / step);
  const last = Math.max(first, Math.ceil(max / step) - 1);
  const buckets = Array.from({ length: last - first + 1 }, (_, i) => ({ from: (first + i) * step, to: (first + i + 1) * step, count: 0 }));
  results.forEach((value) => {
    // A result sitting exactly on an edge belongs to the bucket nearer zero.
    const index = value > 0 ? Math.ceil(value / step) - 1 : Math.floor(value / step);
    buckets[Math.min(Math.max(index - first, 0), buckets.length - 1)].count += 1;
  });
  return buckets;
}

export default function ResultDistribution({ results, height = 240 }: { results: number[]; height?: number }) {
  const rows = useMemo(() => buildBuckets(results).map((b) => ({ ...b, mid: (b.from + b.to) / 2 })), [results]);
  if (rows.length === 0) return <ChartEmpty height={height}>Every closed trade lands in one of these buckets.</ChartEmpty>;

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 4 }} barCategoryGap={2}>
        <CartesianGrid vertical={false} stroke={CHART.grid} />
        <XAxis dataKey="from" {...axisProps} tickFormatter={moneyAxis} minTickGap={24} dy={6} />
        <YAxis {...axisProps} width={36} allowDecimals={false} tickCount={4} />
        <Tooltip
          cursor={{ fill: 'var(--hover-bg)' }}
          isAnimationActive={false}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const row = payload[0].payload as (typeof rows)[number];
            return <ChartTip title={`${money(row.from, { decimals: 0 })} to ${money(row.to, { decimals: 0 })}`} rows={[{ label: 'Count', value: plural(row.count, 'trade') }, { label: 'Share', value: `${((row.count / results.length) * 100).toFixed(0)}%` }]} />;
          }}
        />
        <ReferenceLine y={0} stroke={CHART.baseline} strokeOpacity={0.6} />
        <Bar dataKey="count" radius={[3, 3, 0, 0]} isAnimationActive={false}>
          {rows.map((row) => <Cell key={row.from} fill={row.from >= 0 ? CHART.gain : CHART.loss} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
