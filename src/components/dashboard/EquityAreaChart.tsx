'use client'

import React from 'react'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine
} from 'recharts'

interface EquityAreaChartProps {
  data: { date: string; equity: number }[];
  initialCapital: number;
}

function fmt(n: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)
}

export default function EquityAreaChart({ data, initialCapital }: EquityAreaChartProps) {
  if (!data.length) return (
    <div className="h-[320px] flex items-center justify-center text-[var(--fg-subtle)] text-sm">Close a trade to start your equity curve.</div>
  )
  const min = Math.min(...data.map(d => d.equity))
  const max = Math.max(...data.map(d => d.equity))
  const isUp = data[data.length - 1].equity >= data[0].equity
  
  return (
    <ResponsiveContainer width="100%" height={340}>
      <AreaChart data={data} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="eqGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={isUp ? '#15b472' : '#eb4750'} stopOpacity={0.16} />
            <stop offset="95%" stopColor={isUp ? '#15b472' : '#eb4750'} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--hairline)" />
        <XAxis dataKey="date" tick={{ fill: '#7d848e', fontSize: 11 }} tickLine={false} axisLine={false}
          tickFormatter={v => new Date(v).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
          interval={Math.floor(data.length / 6)} />
        <YAxis domain={[min * 0.99, max * 1.01]} tick={{ fill: '#7d848e', fontSize: 11 }} tickLine={false}
          axisLine={false} tickFormatter={v => `$${(v / 1000).toFixed(1)}k`} width={50} />
        <Tooltip
          contentStyle={{ background: 'var(--tooltip-bg)', border: 'none', borderRadius: 6, fontSize: 12, color: '#f2f3f6', boxShadow: '0 8px 20px -6px rgba(10,13,18,0.3)' }}
          labelStyle={{ color: '#9aa0aa' }}
          cursor={{ stroke: 'var(--fg-subtle)', strokeWidth: 1, strokeDasharray: '3 3' }}
          itemStyle={{ color: isUp ? '#15b472' : '#eb4750' }}
          formatter={(v: number) => [fmt(v), 'Equity']}
          labelFormatter={v => new Date(v).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
        />
        <ReferenceLine y={initialCapital} stroke="var(--fg-subtle)" strokeOpacity={0.6} strokeDasharray="4 4" label={{ value: 'Start', position: 'insideTopLeft', fill: '#7d848e', fontSize: 11 }} />
        <Area type="monotone" dataKey="equity" stroke={isUp ? '#15b472' : '#eb4750'}
          strokeWidth={2} fill="url(#eqGrad)" dot={false} activeDot={{ r: 4, strokeWidth: 0 }} />
      </AreaChart>
    </ResponsiveContainer>
  )
}
