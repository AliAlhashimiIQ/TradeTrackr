'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import {
  CandlestickSeries, ColorType, createChart, createSeriesMarkers, CrosshairMode, LineSeries, LineStyle,
  type IChartApi, type IPriceLine, type ISeriesApi, type ISeriesMarkersPluginApi, type SeriesMarker, type Time, type UTCTimestamp,
} from 'lightweight-charts';
import { useTheme } from 'next-themes';
import type { Indicators } from '@/hooks/useReplay';
import { ema, rsi } from '@/lib/indicators';
import type { Candle, PendingOrder, Position } from '@/lib/replayEngine';
import type { BacktestTrade, Drawing } from '@/lib/types';
import { useSettings } from '@/providers/SettingsProvider';
import { DrawingsLayer } from './drawingsLayer';

export type Tool = 'horizontal' | 'trendline' | 'zone' | null;

export interface Levels { side: 'Long' | 'Short'; entry?: number; sl?: number; tp?: number }

/** Average lines need their own colours: green, red and blue already mean something here. */
export const AVERAGES = [
  { key: 'ema20', period: 20, label: 'EMA 20', color: '#d97706' },
  { key: 'ema50', period: 50, label: 'EMA 50', color: '#8b5cf6' },
  { key: 'ema200', period: 200, label: 'EMA 200', color: '#0d9488' },
] as const;

interface ReplayChartProps {
  symbol: string;
  candles: Candle[];
  /** Changes when a different set of candles is loaded, not when one is added. */
  setKey: string;
  intraday: boolean;
  trades: BacktestTrade[];
  position: Position | null;
  orders: PendingOrder[];
  preview: Levels | null;
  indicators: Indicators;
  drawings: Drawing[];
  tool: Tool;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onDraw: (drawing: Drawing) => void;
}

const at = (time: number) => time as UTCTimestamp;

export default function ReplayChart(props: ReplayChartProps) {
  const { symbol, candles, setKey, intraday, trades, position, orders, preview, indicators, drawings, tool, selected } = props;
  const { resolvedTheme } = useTheme();
  const { colorblindMode } = useSettings();
  const box = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const series = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const markers = useRef<ISeriesMarkersPluginApi<Time> | null>(null);
  const layer = useRef<DrawingsLayer | null>(null);
  const shown = useRef<{ key: string; length: number }>({ key: '', length: 0 });
  const live = useRef(props);
  live.current = props;
  const firstPoint = useRef<{ time: number; price: number } | null>(null);
  const look = `${resolvedTheme}-${colorblindMode}`;

  const times = useMemo(() => candles.map(c => c.time), [candles]);
  const timesRef = useRef(times);
  timesRef.current = times;

  // The chart itself. Built once per look.
  useEffect(() => {
    if (!box.current) return;
    const css = getComputedStyle(document.documentElement);
    const token = (name: string) => css.getPropertyValue(name).trim();
    const c = createChart(box.current, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: token('--fg-subtle'),
        fontFamily: getComputedStyle(document.body).fontFamily,
        panes: { separatorColor: token('--card-border') },
      },
      grid: { vertLines: { visible: false }, horzLines: { color: token('--hairline') } },
      rightPriceScale: { borderVisible: false },
      crosshair: { mode: CrosshairMode.Normal },
      timeScale: { borderVisible: false, secondsVisible: false, rightOffset: 12, barSpacing: 8 },
    });
    const s = c.addSeries(CandlestickSeries, {
      upColor: token('--gain'), downColor: token('--loss'), wickUpColor: token('--gain'), wickDownColor: token('--loss'), borderVisible: false,
    });
    const drawn = new DrawingsLayer({ line: token('--fg-muted'), selected: token('--primary') });
    s.attachPrimitive(drawn);
    chart.current = c;
    series.current = s;
    layer.current = drawn;
    markers.current = createSeriesMarkers(s, []);
    shown.current = { key: '', length: 0 };

    const pointOf = (x: number, y: number) => {
      const list = timesRef.current;
      const price = s.coordinateToPrice(y);
      if (price === null || !list.length) return null;
      const time = (c.timeScale().coordinateToTime(x) as number | null) ?? list[list.length - 1];
      return { time, price: Number(price) };
    };
    const render = (extra?: Drawing) => {
      const { drawings: own, selected: chosen } = live.current;
      drawn.update(extra ? [...own, extra] : own, extra ? extra.id : chosen, timesRef.current);
    };

    c.subscribeClick(param => {
      if (!param.point || param.paneIndex) return;
      const { tool: using, onDraw, onSelect } = live.current;
      if (!using) {
        onSelect(drawn.find(param.point.x, param.point.y));
        return;
      }
      const here = pointOf(param.point.x, param.point.y);
      if (!here) return;
      if (using === 'horizontal') {
        onDraw({ id: crypto.randomUUID(), type: 'horizontal', price: here.price });
      } else if (!firstPoint.current) {
        firstPoint.current = here;
      } else {
        onDraw({ id: crypto.randomUUID(), type: using, p1: firstPoint.current, p2: here });
        firstPoint.current = null;
      }
    });
    c.subscribeCrosshairMove(param => {
      const { tool: using } = live.current;
      if (!param.point || !firstPoint.current || !using || using === 'horizontal') return;
      const here = pointOf(param.point.x, param.point.y);
      if (here) render({ id: 'draft', type: using, p1: firstPoint.current, p2: here });
    });

    return () => {
      chart.current = null;
      series.current = null;
      layer.current = null;
      markers.current = null;
      c.remove();
    };
  }, [look]);

  // Candles: add one when stepping forward, replace all otherwise.
  useEffect(() => {
    const s = series.current;
    const c = chart.current;
    if (!s || !c || !candles.length) return;
    const last = candles[candles.length - 1];
    if (shown.current.key === setKey && candles.length === shown.current.length + 1) {
      s.update({ ...last, time: at(last.time) });
    } else if (shown.current.key !== setKey || candles.length !== shown.current.length) {
      const decimals = last.close < 10 ? 5 : last.close < 1000 ? 3 : 2;
      s.applyOptions({ priceFormat: { type: 'price', precision: decimals, minMove: 10 ** -decimals } });
      s.setData(candles.map(x => ({ ...x, time: at(x.time) })));
      if (shown.current.key !== setKey) {
        c.timeScale().applyOptions({ timeVisible: intraday });
        const wide = box.current ? Math.floor(box.current.clientWidth / 9) : 120;
        c.timeScale().setVisibleLogicalRange({ from: candles.length - wide + 12, to: candles.length + 12 });
      }
    }
    shown.current = { key: setKey, length: candles.length };
  }, [candles, setKey, intraday, look]);

  // Averages and RSI.
  const lines = useRef(new Map<string, ISeriesApi<'Line'>>());
  useEffect(() => { lines.current = new Map(); }, [look]);
  useEffect(() => {
    const c = chart.current;
    if (!c) return;
    const css = getComputedStyle(document.documentElement);
    const show = (key: string, on: boolean, make: () => ISeriesApi<'Line'>, points: () => { time: number; value: number }[]) => {
      const line = lines.current.get(key);
      if (!on) {
        if (line) {
          c.removeSeries(line);
          lines.current.delete(key);
        }
        return;
      }
      const target = line ?? make();
      lines.current.set(key, target);
      target.setData(points().map(p => ({ time: at(p.time), value: p.value })));
    };
    const quiet = { lineWidth: 2 as const, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false };
    for (const { key, period, color } of AVERAGES) {
      show(key, indicators[key], () => c.addSeries(LineSeries, { ...quiet, color }), () => ema(candles, period));
    }
    show('rsi', indicators.rsi, () => {
      const line = c.addSeries(LineSeries, { ...quiet, color: css.getPropertyValue('--fg-muted').trim(), lastValueVisible: true, priceFormat: { type: 'price', precision: 0, minMove: 1 } }, 1);
      for (const price of [30, 70]) {
        line.createPriceLine({ price, color: css.getPropertyValue('--fg-subtle').trim(), lineWidth: 1, lineStyle: LineStyle.Dotted, axisLabelVisible: false, title: '' });
      }
      c.panes()[1]?.setHeight(90);
      return line;
    }, () => rsi(candles));
  }, [candles, indicators, look]);

  // Entry, stop, target and waiting orders.
  const levels = useRef<IPriceLine[]>([]);
  useEffect(() => {
    const s = series.current;
    if (!s) return;
    const css = getComputedStyle(document.documentElement);
    const color = { entry: css.getPropertyValue('--primary').trim(), sl: css.getPropertyValue('--loss').trim(), tp: css.getPropertyValue('--gain').trim(), wait: css.getPropertyValue('--fg-muted').trim() };
    const add = (price: number | undefined, tint: string, title: string, style = LineStyle.Dashed) => {
      if (price) levels.current.push(s.createPriceLine({ price, color: tint, lineWidth: 1, lineStyle: style, axisLabelVisible: true, title }));
    };
    if (position) {
      add(position.entryPrice, color.entry, position.type === 'Long' ? 'Bought' : 'Sold');
      add(position.sl, color.sl, 'Stop');
      add(position.tp, color.tp, 'Target');
    } else if (preview) {
      add(preview.entry, color.entry, preview.side === 'Long' ? 'Buy at' : 'Sell at', LineStyle.Dotted);
      add(preview.sl, color.sl, 'Stop', LineStyle.Dotted);
      add(preview.tp, color.tp, 'Target', LineStyle.Dotted);
    }
    for (const o of orders) add(o.price, color.wait, o.type);
    return () => {
      if (series.current === s) levels.current.forEach(l => s.removePriceLine(l));
      levels.current = [];
    };
  }, [position, orders, preview, look]);

  // Where trades were opened and closed.
  const last = times[times.length - 1] ?? 0;
  useEffect(() => {
    const css = getComputedStyle(document.documentElement);
    const ink = css.getPropertyValue('--foreground').trim();
    const list: SeriesMarker<Time>[] = [];
    const candleOf = (time: number) => {
      const all = timesRef.current;
      if (!all.length || time < all[0] || time > all[all.length - 1]) return null;
      let found = all[0];
      for (const t of all) {
        if (t > time) break;
        found = t;
      }
      return at(found);
    };
    const mark = (time: number, buy: boolean, text: string) => {
      const candle = candleOf(time);
      if (candle) list.push({ time: candle, position: buy ? 'belowBar' : 'aboveBar', shape: buy ? 'arrowUp' : 'arrowDown', color: ink, text });
    };
    for (const t of trades) {
      const long = t.type === 'Long';
      mark(new Date(t.entry_time).getTime() / 1000, long, long ? 'Buy' : 'Sell');
      mark(new Date(t.exit_time).getTime() / 1000, !long, 'Close');
    }
    if (position) mark(position.entryTime, position.type === 'Long', position.type === 'Long' ? 'Buy' : 'Sell');
    list.sort((a, b) => Number(a.time) - Number(b.time));
    markers.current?.setMarkers(list);
  }, [trades, position, setKey, last, look]);

  useEffect(() => {
    if (!tool) firstPoint.current = null;
    layer.current?.update(drawings, selected, times);
  }, [drawings, selected, times, tool, look]);

  return (
    <div
      ref={box}
      role="img"
      aria-label={`${symbol} price chart, revealed one candle at a time`}
      className={`h-full w-full ${tool ? 'cursor-crosshair' : ''}`}
    />
  );
}
