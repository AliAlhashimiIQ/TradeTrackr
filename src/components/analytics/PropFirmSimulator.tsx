'use client'

import React, { useDeferredValue, useMemo, useState } from 'react'
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { axisMoney, axisProps, CHART, ChartTip, LegendKey, niceTicks } from '@/components/charts/theme'
import { Panel } from '@/components/ui/Page'
import { CHALLENGE_RUNS, simulateChallenge } from '@/lib/challengeSim'
import { money, moneyTone, pnl } from '@/lib/format'

interface Props {
  accountSize?: number
  targetPercent?: number
  maxTotalLossPercent?: number
  /** The trader's own numbers, used as the starting point. */
  winRate?: number
  rewardRisk?: number
}

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n))

/** "What if I trade the challenge like this?" answered by playing it out many times. */
export default function PropFirmSimulator({ accountSize = 100000, targetPercent = 8, maxTotalLossPercent = 10, winRate: ownWinRate, rewardRisk: ownRewardRisk }: Props) {
  const usesOwn = ownWinRate != null && ownRewardRisk != null
  const [winRate, setWinRate] = useState(() => clamp(Math.round(ownWinRate ?? 50), 20, 85))
  const [rewardRisk, setRewardRisk] = useState(() => clamp(Math.round((ownRewardRisk ?? 1.5) * 10) / 10, 0.5, 5))
  const [riskPercent, setRiskPercent] = useState(1)
  const [tradesPerDay, setTradesPerDay] = useState(2)

  const input = useDeferredValue(useMemo(() => ({
    accountSize, targetPercent, maxLossPercent: maxTotalLossPercent, winRate, rewardRisk, riskPercent, tradesPerDay,
  }), [accountSize, targetPercent, maxTotalLossPercent, winRate, rewardRisk, riskPercent, tradesPerDay]))
  const result = useMemo(() => simulateChallenge(input), [input])
  const rows = result.days.map(d => ({ ...d, band: [d.low, d.high] as [number, number] }))

  const target = accountSize * (1 + targetPercent / 100)
  const floor = accountSize * (1 - maxTotalLossPercent / 100)
  const pad = (target - floor) * 0.06
  const ticks = niceTicks(floor, target).filter(t => t >= floor && t <= target + pad)

  return (
    <Panel
      title="Try the challenge before you pay for it"
      description={`${CHALLENGE_RUNS.toLocaleString('en-US')} simulated runs of a ${money(accountSize, { decimals: 0 })} account: reach +${targetPercent}% before losing ${maxTotalLossPercent}%.${usesOwn ? ' It starts from your own win rate and reward for risk.' : ''}`}
    >
      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <div className="space-y-5">
          <Slider label="Win rate" value={winRate} min={20} max={85} step={1} onChange={setWinRate} display={`${winRate}%`} />
          <Slider label="Reward for risk" value={rewardRisk} min={0.5} max={5} step={0.1} onChange={setRewardRisk} display={`${rewardRisk.toFixed(1)}R`} />
          <Slider label="Risk per trade" value={riskPercent} min={0.2} max={3} step={0.1} onChange={setRiskPercent} display={`${riskPercent.toFixed(1)}%`} />
          <Slider label="Trades per day" value={tradesPerDay} min={0.5} max={8} step={0.5} onChange={setTradesPerDay} display={tradesPerDay.toFixed(1)} />
        </div>

        <div className="min-w-0">
          <dl className="mb-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
            <Figure label="You pass" value={`${Math.round(result.passRate)}%`} />
            <Figure label="You hit the loss limit" value={`${Math.min(Math.round(result.failRate), 100 - Math.round(result.passRate))}%`} />
            <Figure label="Typical time to pass" value={result.medianDays ? `${result.medianDays} days` : 'Not reached'} />
            <Figure label="Average trade" value={pnl(result.expectancy, 0)} tone={moneyTone(result.expectancy)} />
          </dl>
          <LegendKey items={[
            { label: 'Middle run', color: CHART.line },
            { label: '8 in 10 runs', color: 'color-mix(in srgb, var(--primary) 30%, transparent)', shape: 'box' },
            { label: `Target ${money(target, { decimals: 0 })}`, color: CHART.gain, shape: 'dash' },
            { label: `Loss limit ${money(floor, { decimals: 0 })}`, color: CHART.loss, shape: 'dash' },
          ]} />
          <div className="mt-3">
            <ResponsiveContainer width="100%" height={260}>
              <ComposedChart data={rows} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
                <CartesianGrid vertical={false} stroke={CHART.grid} />
                <XAxis dataKey="day" type="number" domain={[0, 'dataMax']} {...axisProps} dy={6} tickFormatter={(d: number) => (d === 0 ? 'Start' : `Day ${d}`)} minTickGap={40} />
                <YAxis {...axisProps} width={70} domain={[floor - pad, target + pad]} ticks={ticks} tickFormatter={axisMoney(floor, target)} />
                <Tooltip
                  isAnimationActive={false}
                  cursor={{ stroke: CHART.baseline, strokeWidth: 1 }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null
                    const row = payload[0].payload as (typeof rows)[number]
                    return <ChartTip title={`Day ${row.day}`} rows={[
                      { label: 'Good run', value: money(row.high, { decimals: 0 }) },
                      { label: 'Middle run', value: money(row.mid, { decimals: 0 }), color: CHART.line },
                      { label: 'Bad run', value: money(row.low, { decimals: 0 }) },
                    ]} />
                  }}
                />
                <ReferenceLine y={target} stroke={CHART.gain} strokeDasharray="4 4" />
                <ReferenceLine y={floor} stroke={CHART.loss} strokeDasharray="4 4" />
                <Area dataKey="band" stroke="none" fill={CHART.line} fillOpacity={0.16} isAnimationActive={false} activeDot={false} />
                <Line dataKey="mid" stroke={CHART.line} strokeWidth={2} dot={false} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[var(--fg-subtle)]">
            Assumes every trade risks the same amount and ignores the daily loss limit, fees and news rules. Real results vary more than this.
          </p>
        </div>
      </div>
    </Panel>
  )
}

function Slider({ label, value, min, max, step, onChange, display }: {
  label: string; value: number; min: number; max: number; step: number; onChange: (n: number) => void; display: string
}) {
  return (
    <label className="block">
      <span className="flex justify-between text-[13px]">
        <span className="text-[var(--fg-muted)]">{label}</span>
        <span className="font-semibold tabular-nums text-[var(--foreground)]">{display}</span>
      </span>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(Number(e.target.value))}
        className="range mt-2"
        style={{ '--fill': `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties}
      />
    </label>
  )
}

function Figure({ label, value, tone = 'text-[var(--foreground)]' }: { label: string; value: string; tone?: string }) {
  return (
    <div>
      <dt className="text-[13px] text-[var(--fg-subtle)]">{label}</dt>
      <dd className={`mt-0.5 text-xl font-semibold tabular-nums tracking-tight ${tone}`}>{value}</dd>
    </div>
  )
}
