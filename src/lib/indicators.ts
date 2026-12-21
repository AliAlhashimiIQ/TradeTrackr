import type { Candle } from './replayEngine';

export interface IndicatorPoint { time: number; value: number }

/** Exponential moving average of the closes, started from a simple average. */
export function ema(candles: Candle[], period: number): IndicatorPoint[] {
  if (candles.length < period) return [];
  const k = 2 / (period + 1);
  let value = candles.slice(0, period).reduce((sum, c) => sum + c.close, 0) / period;
  const points = [{ time: candles[period - 1].time, value }];
  for (let i = period; i < candles.length; i += 1) {
    value = candles[i].close * k + value * (1 - k);
    points.push({ time: candles[i].time, value });
  }
  return points;
}

/** Relative strength index with Wilder's smoothing. */
export function rsi(candles: Candle[], period = 14): IndicatorPoint[] {
  if (candles.length <= period) return [];
  let gain = 0;
  let loss = 0;
  const points: IndicatorPoint[] = [];
  for (let i = 1; i < candles.length; i += 1) {
    const move = candles[i].close - candles[i - 1].close;
    const up = Math.max(move, 0);
    const down = Math.max(-move, 0);
    if (i <= period) {
      gain += up / period;
      loss += down / period;
      if (i < period) continue;
    } else {
      gain = (gain * (period - 1) + up) / period;
      loss = (loss * (period - 1) + down) / period;
    }
    points.push({ time: candles[i].time, value: loss === 0 ? (gain === 0 ? 50 : 100) : 100 - 100 / (1 + gain / loss) });
  }
  return points;
}
