'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  CandlestickSeries, ColorType, LineSeries, createChart, createSeriesMarkers,
  type CandlestickData, type SeriesMarker, type UTCTimestamp,
} from 'lightweight-charts';
import Link from 'next/link';
import { useTheme } from 'next-themes';
import { Segmented } from '@/components/ui/Page';
import type { Trade } from '@/lib/types';

type Interval = '1m' | '5m' | '15m' | '1h' | '4h' | '1d';

const HOUR = 3600;
const DAY = 24 * HOUR;

/** How much history to show on each side of the trade. */
const PADDING: Record<Interval, number> = {
  '1m': DAY, '5m': 3 * DAY, '15m': 7 * DAY, '1h': 20 * DAY, '4h': 40 * DAY, '1d': 180 * DAY,
};

const INTERVALS = (Object.keys(PADDING) as Interval[]).map((value) => ({ value, label: value }));

const seconds = (time: string) => Math.floor(new Date(time).getTime() / 1000);

function defaultInterval(trade: Trade): Interval {
  const held = seconds(trade.exit_time) - seconds(trade.entry_time);
  if (held < 4 * HOUR) return '5m';
  if (held < DAY) return '15m';
  if (held < 7 * DAY) return '1h';
  if (held < 30 * DAY) return '4h';
  return '1d';
}

type Candle = CandlestickData<UTCTimestamp>;

const nearest = (candles: Candle[], time: number): UTCTimestamp =>
  candles.reduce((best, c) => (Math.abs(c.time - time) < Math.abs(best.time - time) ? c : best), candles[0]).time;

/** Market prices around a trade, with where it was opened and closed. */
export default function PriceChart({ trade }: { trade: Trade }) {
  const { resolvedTheme } = useTheme();
  const box = useRef<HTMLDivElement>(null);
  const [interval, setInterval] = useState<Interval>(() => defaultInterval(trade));
  const [candles, setCandles] = useState<Candle[] | null>(null);
  const [message, setMessage] = useState('');

  const { symbol, entry_time, exit_time, entry_price, exit_price, type, stop_loss, take_profit } = trade;

  useEffect(() => {
    const request = new AbortController();
    setCandles(null);
    setMessage('');
    const params = new URLSearchParams({
      symbol,
      interval,
      start: String(seconds(entry_time) - PADDING[interval]),
      end: String(seconds(exit_time) + PADDING[interval]),
    });
    fetch(`/api/charts/history?${params}`, { signal: request.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Chart history ${response.status}`);
        const { data } = (await response.json()) as { data?: Candle[] };
        if (data?.length) setCandles(data);
        else setMessage(interval === '1m' ? 'One-minute prices are only kept for the last 7 days. Try a longer interval.' : `There are no market prices for ${symbol} around this trade.`);
      })
      .catch((error: unknown) => {
        if (request.signal.aborted) return;
        console.error('Could not load price history:', error);
        setMessage(`Market prices for ${symbol} are not available right now.`);
      });
    return () => request.abort();
  }, [symbol, interval, entry_time, exit_time]);

  useEffect(() => {
    if (!box.current || !candles) return;
    const css = getComputedStyle(document.documentElement);
    const token = (name: string) => css.getPropertyValue(name).trim();
    const gain = token('--gain');
    const loss = token('--loss');
    const ink = token('--foreground');
    const line = token('--primary');

    const chart = createChart(box.current, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: 'transparent' }, textColor: token('--fg-subtle'), fontFamily: css.fontFamily },
      grid: { vertLines: { visible: false }, horzLines: { color: token('--hairline') } },
      rightPriceScale: { borderVisible: false },
      timeScale: { borderVisible: false, timeVisible: interval !== '1d', secondsVisible: false },
    });
    const decimals = entry_price < 10 ? 5 : entry_price < 1000 ? 3 : 2;
    const series = chart.addSeries(CandlestickSeries, {
      upColor: gain, downColor: loss, wickUpColor: gain, wickDownColor: loss, borderVisible: false,
      priceFormat: { type: 'price', precision: decimals, minMove: 10 ** -decimals },
    });
    series.setData(candles);

    const opened = nearest(candles, seconds(entry_time));
    const closed = nearest(candles, seconds(exit_time));
    const long = type === 'Long';
    const markers: SeriesMarker<UTCTimestamp>[] = [
      { time: opened, position: long ? 'belowBar' : 'aboveBar', shape: long ? 'arrowUp' : 'arrowDown', color: ink, text: long ? 'Bought' : 'Sold' },
      { time: closed, position: long ? 'aboveBar' : 'belowBar', shape: long ? 'arrowDown' : 'arrowUp', color: ink, text: 'Closed' },
    ];
    createSeriesMarkers(series, markers);
    if (closed > opened) {
      const path = chart.addSeries(LineSeries, { color: line, lineWidth: 2, lineStyle: 2, crosshairMarkerVisible: false, lastValueVisible: false, priceLineVisible: false });
      path.setData([{ time: opened, value: entry_price }, { time: closed, value: exit_price }]);
    }
    if (stop_loss) series.createPriceLine({ price: stop_loss, color: loss, lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: 'Stop' });
    if (take_profit) series.createPriceLine({ price: take_profit, color: gain, lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: 'Target' });

    // Open on the trade itself with some room, not on weeks of candles.
    const from = candles.findIndex((c) => c.time === opened);
    const to = candles.findIndex((c) => c.time === closed);
    const room = Math.max(30, (to - from) * 1.5);
    chart.timeScale().setVisibleLogicalRange({ from: from - room, to: to + room });
    return () => chart.remove();
  }, [candles, interval, entry_time, exit_time, entry_price, exit_price, type, stop_loss, take_profit, resolvedTheme]);

  return (
    <div>
      <Segmented label="Candle length" options={INTERVALS} value={interval} onChange={setInterval} />
      {message ? (
        <p className="py-14 text-center text-sm leading-relaxed text-[var(--fg-subtle)]">
          {message}
          <br />
          <Link href={`/trades/${trade.id}/edit`} className="font-medium text-brand-700 hover:underline dark:text-brand-400">{trade.screenshot_url ? 'Change your own chart' : 'Add your own chart instead'}</Link>
        </p>
      ) : (
        <div className="relative mt-3 h-[340px] sm:h-[420px]">
          {!candles && <p className="absolute inset-0 flex items-center justify-center text-sm text-[var(--fg-subtle)]" aria-live="polite">Loading prices…</p>}
          <div ref={box} className="h-full w-full" role="img" aria-label={`${symbol} price chart around this trade`} />
        </div>
      )}
    </div>
  );
}
