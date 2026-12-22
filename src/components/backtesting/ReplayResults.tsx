'use client';

import React, { useMemo, useState } from 'react';
import { Area, CartesianGrid, ComposedChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import toast from 'react-hot-toast';
import { Trash2 } from 'lucide-react';
import { axisMoney, axisProps, CHART, ChartTip, niceTicks } from '@/components/charts/theme';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { EmptyNote, Panel, Stat, StatStrip } from '@/components/ui/Page';
import type { Replay } from '@/hooks/useReplay';
import { money, moneyTone, percent, pnl, price, ratio } from '@/lib/format';
import { replayStats } from '@/lib/replayEngine';
import type { BacktestTrade } from '@/lib/types';

const when = (iso: string) => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' });
const signedR = (r: number | null) => (r === null ? '–' : `${r > 0 ? '+' : ''}${Number(r).toFixed(2)}R`);

function toCsv(trades: BacktestTrade[]): string {
  const cell = (v: unknown) => {
    const text = v == null ? '' : String(v);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const columns: [string, (t: BacktestTrade) => unknown][] = [
    ['Symbol', t => t.symbol], ['Side', t => t.type], ['Size', t => t.quantity], ['Entry price', t => t.entry_price], ['Exit price', t => t.exit_price],
    ['Opened (UTC)', t => t.entry_time], ['Closed (UTC)', t => t.exit_time], ['Result', t => t.profit_loss], ['Pips', t => t.pips], ['R', t => t.r_multiple], ['Closed by', t => t.close_reason],
  ];
  return [columns.map(([name]) => name), ...trades.map(t => columns.map(([, read]) => read(t)))].map(row => row.map(cell).join(',')).join('\n');
}

export default function ReplayResults({ name, replay }: { name: string; replay: Replay }) {
  const { trades, balance, initialBalance, removeTrade } = replay;
  const [removing, setRemoving] = useState<BacktestTrade | null>(null);
  const [busy, setBusy] = useState(false);

  const stats = useMemo(
    () => replayStats(initialBalance, trades.map(t => ({ pnl: Number(t.profit_loss), r: t.r_multiple === null ? null : Number(t.r_multiple) }))),
    [initialBalance, trades]
  );
  const curve = useMemo(() => {
    let running = initialBalance;
    return [{ trade: 0, balance: running }, ...trades.map((t, i) => ({ trade: i + 1, balance: Number((running += Number(t.profit_loss)).toFixed(2)) }))];
  }, [initialBalance, trades]);
  const values = curve.map(p => p.balance);
  const ticks = niceTicks(Math.min(...values), Math.max(...values), 3);

  const download = () => {
    const url = URL.createObjectURL(new Blob([toCsv(trades)], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${name.replace(/[^\w-]+/g, '-').toLowerCase() || 'replay'}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await removeTrade(removing.id);
      setRemoving(null);
    } catch (error) {
      console.error('Replay: could not delete a trade', error);
      toast.error('Could not delete the trade. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <StatStrip columns={5} label="Session results">
        <Stat label="Balance" value={money(balance)} hint={`Started at ${money(initialBalance)}`} />
        <Stat label="Net result" value={trades.length ? pnl(stats.net) : '–'} tone={trades.length ? moneyTone(stats.net) : ''} hint={trades.length ? `${stats.net > 0 ? '+' : ''}${percent((stats.net / initialBalance) * 100)}` : undefined} />
        <Stat label="Win rate" value={stats.winRate === null ? '–' : percent(stats.winRate)} hint={trades.length ? `${trades.length} ${trades.length === 1 ? 'trade' : 'trades'}` : 'No trades yet'} />
        <Stat label="Average R" value={signedR(stats.averageR)} hint={stats.profitFactor === null ? undefined : `Profit factor ${ratio(stats.profitFactor)}`} />
        <Stat label="Deepest drawdown" value={trades.length ? percent(stats.maxDrawdown) : '–'} className="col-span-2 sm:col-span-1" />
      </StatStrip>

      {trades.length > 0 && (
        <div className="grid items-start gap-5 min-[1400px]:grid-cols-[minmax(0,1fr)_380px]">
          <Panel title="Trades" flush action={<button type="button" onClick={download} className="text-[13px] font-medium text-brand-700 underline-offset-4 hover:underline dark:text-brand-400">Download CSV</button>}>
            <div className="max-h-[420px] overflow-auto">
              <table className="ledger-table">
                <thead className="sticky top-0 z-10 bg-[var(--card-bg)]">
                  <tr>
                    <th>Opened</th>
                    <th>Side</th>
                    <th className="num hidden sm:table-cell">Size</th>
                    <th className="num hidden md:table-cell">Entry</th>
                    <th className="num hidden md:table-cell">Exit</th>
                    <th className="hidden lg:table-cell">Closed by</th>
                    <th className="num">R</th>
                    <th className="num">Result</th>
                    <th><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {[...trades].reverse().map(t => (
                    <tr key={t.id}>
                      <td className="whitespace-nowrap tabular-nums">{when(t.entry_time)}</td>
                      <td>{t.type}</td>
                      <td className="num hidden sm:table-cell">{Number(t.quantity)}</td>
                      <td className="num hidden md:table-cell">{price(t.symbol, t.entry_price)}</td>
                      <td className="num hidden md:table-cell">{price(t.symbol, t.exit_price)}</td>
                      <td className="hidden lg:table-cell">{t.close_reason ?? '–'}</td>
                      <td className="num">{signedR(t.r_multiple)}</td>
                      <td className={`num font-semibold ${moneyTone(t.profit_loss)}`}>{pnl(t.profit_loss)}</td>
                      <td className="w-0">
                        <button type="button" onClick={() => setRemoving(t)} aria-label={`Delete the trade opened ${when(t.entry_time)}`} className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--fg-subtle)] hover:bg-[var(--surface-3)] hover:text-[var(--foreground)]">
                          <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
          <Panel title="Balance after each trade">
            <ResponsiveContainer width="100%" height={220}>
              <ComposedChart data={curve} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid stroke={CHART.grid} vertical={false} />
                <XAxis dataKey="trade" {...axisProps} minTickGap={24} />
                <YAxis {...axisProps} width={58} domain={[ticks[0], ticks[ticks.length - 1]]} ticks={ticks} tickFormatter={axisMoney(ticks[0], ticks[ticks.length - 1])} />
                <ReferenceLine y={initialBalance} stroke={CHART.baseline} strokeDasharray="3 3" />
                <Tooltip
                  cursor={{ stroke: CHART.baseline, strokeWidth: 1 }}
                  content={({ active, payload }) => {
                    const point = payload?.[0]?.payload as { trade: number; balance: number } | undefined;
                    return active && point ? <ChartTip title={point.trade ? `After trade ${point.trade}` : 'Start'} rows={[{ label: 'Balance', value: money(point.balance), color: CHART.line }]} /> : null;
                  }}
                />
                <Area dataKey="balance" type="linear" stroke={CHART.line} strokeWidth={2} fill={CHART.line} fillOpacity={0.08} isAnimationActive={false} dot={false} activeDot={{ r: 4, stroke: CHART.surface, strokeWidth: 2 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </Panel>
        </div>
      )}
      {trades.length === 0 && <Panel flush><EmptyNote>Trades you close in this session are listed here, with the result in dollars and in R.</EmptyNote></Panel>}

      <ConfirmModal
        isOpen={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={remove}
        title="Delete this trade?"
        description="It is taken out of this session's results and balance."
        confirmLabel="Delete trade"
        variant="danger"
        isLoading={busy}
      />
    </>
  );
}
