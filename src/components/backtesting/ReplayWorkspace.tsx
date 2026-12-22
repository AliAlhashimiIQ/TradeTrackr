'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import {
  Activity, ChevronLeft, Maximize2, Minimize2, Minus, MousePointer2, Pause, Play, RectangleHorizontal, SkipBack, SkipForward, Trash2, TrendingUp,
} from 'lucide-react';
import { PageShell, Segmented } from '@/components/ui/Page';
import { TIMEFRAMES, useReplay, type Timeframe } from '@/hooks/useReplay';
import type { BacktestingSession, BacktestTrade, Drawing } from '@/lib/types';
import OrderTicket from './OrderTicket';
import { AVERAGES, type Levels, type Tool } from './ReplayChart';
import ReplayResults from './ReplayResults';

const ReplayChart = dynamic(() => import('./ReplayChart'), { ssr: false });

const LENGTHS = (Object.keys(TIMEFRAMES) as Timeframe[]).map(value => ({ value, label: value }));
const SPEEDS = [
  { value: '1200', label: 'Slow' },
  { value: '500', label: 'Normal' },
  { value: '150', label: 'Fast' },
] as const;
const TOOLS: { tool: Tool; label: string; icon: typeof Minus }[] = [
  { tool: null, label: 'Select', icon: MousePointer2 },
  { tool: 'horizontal', label: 'Price line', icon: Minus },
  { tool: 'trendline', label: 'Trend line', icon: TrendingUp },
  { tool: 'zone', label: 'Zone', icon: RectangleHorizontal },
];

const iconButton = 'flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[var(--fg-muted)] transition-colors duration-150 hover:bg-[var(--surface-3)] hover:text-[var(--foreground)] disabled:pointer-events-none disabled:opacity-40';

const clockText = (seconds: number) =>
  new Date(seconds * 1000).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' });

export default function ReplayWorkspace({ session, savedTrades }: { session: BacktestingSession; savedTrades: BacktestTrade[] }) {
  const replay = useReplay(session, savedTrades);
  const { candles, index, clock, timeframe, status, ended, playing, setPlaying, step, back, backBlocked, indicators, drawings, setDrawings, position } = replay;
  const [speed, setSpeed] = useState<typeof SPEEDS[number]['value']>('500');
  const [tool, setTool] = useState<Tool>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [preview, setPreview] = useState<Levels | null>(null);
  const [focus, setFocus] = useState(false);

  const shown = useMemo(() => candles.slice(0, index + 1), [candles, index]);
  const ready = shown.length > 0;
  const loaded = `${timeframe}-${candles[0]?.time ?? 0}`;

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(step, Number(speed));
    return () => clearInterval(timer);
  }, [playing, speed, step]);

  const removeSelected = useCallback(() => {
    setDrawings(drawings.filter(d => d.id !== selected));
    setSelected(null);
  }, [drawings, selected, setDrawings]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || target.closest('input, textarea, select, [role="dialog"], [role="menu"]')) return;
      if (e.key === 'ArrowRight') step();
      else if (e.key === 'ArrowLeft') { if (!backBlocked) back(); }
      else if (e.key === ' ' && !target.closest('button, a')) setPlaying(p => !p);
      else if (e.key === 'Escape') {
        if (tool) setTool(null);
        else if (selected) setSelected(null);
        else setFocus(false);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selected) removeSelected();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, back, backBlocked, setPlaying, tool, selected, removeSelected]);

  const draw = useCallback((drawing: Drawing) => {
    setDrawings([...drawings, drawing]);
    setTool(null);
    setSelected(drawing.id);
  }, [drawings, setDrawings]);

  const averages = AVERAGES.filter(a => indicators[a.key]);

  return (
    <PageShell>
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <Link href="/backtesting" className="-ml-1 inline-flex items-center gap-0.5 text-[13px] font-medium text-[var(--fg-muted)] hover:text-[var(--foreground)]">
            <ChevronLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />Backtesting
          </Link>
          <h1 className="mt-1 truncate text-[26px] font-semibold leading-tight text-[var(--foreground)] sm:text-[28px]">{session.name}</h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            {session.symbol}{session.strategy ? `, testing ${session.strategy}` : ''}
          </p>
        </div>
        <Segmented label="Candle length" options={LENGTHS} value={timeframe} onChange={replay.setTimeframe} />
      </header>

      <div className={focus ? 'fixed inset-0 z-[900] !m-0 flex flex-col overflow-auto bg-[var(--background)] p-3 lg:flex-row lg:gap-3' : 'grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]'}>
        <section aria-label="Replay" className={`panel flex min-w-0 flex-col overflow-hidden ${focus ? 'min-h-[70vh] flex-1' : ''}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline)] px-2 py-1.5">
            <div role="group" aria-label="Drawing tools" className="flex items-center gap-0.5">
              {TOOLS.map(({ tool: value, label, icon: Icon }) => (
                <button
                  key={label}
                  type="button"
                  aria-label={label}
                  title={label}
                  aria-pressed={tool === value}
                  onClick={() => { setTool(value); setSelected(null); }}
                  className={`${iconButton} ${tool === value ? 'bg-[var(--surface-3)] !text-[var(--foreground)]' : ''}`}
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                </button>
              ))}
              {selected && (
                <button type="button" onClick={removeSelected} className="ml-1 inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium text-[var(--loss)] hover:bg-[var(--hover-bg)]">
                  <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />Delete drawing
                </button>
              )}
            </div>
            <div className="flex items-center gap-0.5">
              <Popover className="relative">
                <PopoverButton className="inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium text-[var(--fg-muted)] hover:bg-[var(--surface-3)] hover:text-[var(--foreground)]">
                  <Activity className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />Indicators
                </PopoverButton>
                <PopoverPanel anchor="bottom end" className="z-[950] mt-1 w-48 rounded-lg border border-[var(--card-border)] bg-[var(--surface-raised)] p-1.5 shadow-xl">
                  {[...AVERAGES, { key: 'rsi' as const, label: 'RSI 14', color: 'var(--fg-muted)' }].map(({ key, label, color }) => (
                    <label key={key} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm text-[var(--foreground)] hover:bg-[var(--hover-bg)]">
                      <input type="checkbox" checked={indicators[key]} onChange={() => replay.toggleIndicator(key)} className="h-4 w-4 accent-[var(--primary)]" />
                      {label}
                      <span aria-hidden="true" className="ml-auto w-4 border-t-2" style={{ borderColor: color }} />
                    </label>
                  ))}
                </PopoverPanel>
              </Popover>
              <button type="button" onClick={() => setFocus(f => !f)} aria-label={focus ? 'Leave full screen' : 'Full screen'} title={focus ? 'Leave full screen' : 'Full screen'} className={iconButton}>
                {focus ? <Minimize2 className="h-4 w-4" strokeWidth={1.75} /> : <Maximize2 className="h-4 w-4" strokeWidth={1.75} />}
              </button>
            </div>
          </div>

          <div className={`relative ${focus ? 'min-h-0 flex-1' : 'h-[380px] sm:h-[480px]'}`}>
            {ready && (
              <ReplayChart
                symbol={session.symbol}
                candles={shown}
                setKey={loaded}
                intraday={timeframe !== '1d'}
                trades={replay.trades}
                position={position}
                orders={replay.orders}
                preview={preview}
                indicators={indicators}
                drawings={drawings}
                tool={tool}
                selected={selected}
                onSelect={setSelected}
                onDraw={draw}
              />
            )}
            {averages.length > 0 && ready && (
              <ul className="pointer-events-none absolute left-3 top-2 flex gap-3 text-xs text-[var(--fg-muted)]">
                {averages.map(a => <li key={a.key} className="flex items-center gap-1.5"><span className="w-3 border-t-2" style={{ borderColor: a.color }} />{a.label}</li>)}
              </ul>
            )}
            {status !== 'ready' && (
              <div className={`absolute inset-0 flex items-center justify-center px-6 text-center text-sm leading-relaxed text-[var(--fg-muted)] ${ready ? 'bg-[var(--card-bg)]/70' : ''}`} aria-live="polite">
                {status === 'loading' && 'Loading prices…'}
                {status === 'empty' && (
                  <p className="max-w-[44ch]">
                    There are no {timeframe} candles for {session.symbol} around {clockText(clock).replace(/, \d\d:\d\d$/, '')}. Short candles are only kept for recent weeks, so try a longer length above.
                  </p>
                )}
                {status === 'error' && (
                  <div>
                    <p>Prices could not be loaded.</p>
                    <button type="button" onClick={replay.retry} className="btn-secondary mt-3 h-9 py-0">Try again</button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-[var(--hairline)] px-3 py-2">
            <div className="flex items-center gap-1">
              <button type="button" onClick={back} disabled={!ready || playing || Boolean(backBlocked)} aria-label="Back one candle" title={backBlocked ?? 'Back one candle (left arrow)'} className={iconButton}>
                <SkipBack className="h-[18px] w-[18px]" strokeWidth={1.75} />
              </button>
              <button type="button" onClick={() => setPlaying(p => !p)} disabled={!ready || ended} title="Play or pause (space)" className="btn-primary h-9 w-[92px] justify-center gap-1.5 px-0 py-0">
                {playing ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
                {playing ? 'Pause' : 'Play'}
              </button>
              <button type="button" onClick={step} disabled={!ready || playing || ended} aria-label="Next candle" title="Next candle (right arrow)" className={iconButton}>
                <SkipForward className="h-[18px] w-[18px]" strokeWidth={1.75} />
              </button>
              <Segmented label="Speed" options={[...SPEEDS]} value={speed} onChange={setSpeed} className="ml-1 !hidden sm:!inline-flex" />
            </div>
            <p className="text-[13px] tabular-nums text-[var(--fg-muted)]">{ended ? 'You have reached today. ' : ''}{ready ? `${clockText(clock)} UTC` : ''}</p>
          </div>
        </section>

        <section aria-label="Order" className={`panel p-5 ${focus ? 'mt-3 lg:mt-0 lg:w-[300px] lg:shrink-0 lg:overflow-auto' : 'lg:sticky lg:top-5'}`}>
          <OrderTicket symbol={session.symbol} replay={replay} onPreview={setPreview} />
        </section>
      </div>

      {replay.proxy && ready && (
        <p className="!mt-2 text-[13px] text-[var(--fg-subtle)]">Prices come from {replay.proxy}, so levels can differ a little from your broker&apos;s {session.symbol}.</p>
      )}

      <ReplayResults name={session.name} replay={replay} />

      <p className="max-w-[80ch] text-[13px] leading-relaxed text-[var(--fg-subtle)]">
        A candle doesn&apos;t show whether its high or its low came first. If one candle touches both your stop and your target, the stop counts. Spread and commission are not included.
      </p>
    </PageShell>
  );
}
