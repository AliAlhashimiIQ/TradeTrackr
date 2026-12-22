'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { pnl as signed } from '@/lib/format';
import {
  closePosition, orderKind, resultOf, step as playCandle,
  type Candle, type ClosedTrade, type CloseReason, type PendingOrder, type Position, type Side,
} from '@/lib/replayEngine';
import { addBacktestTrade, deleteBacktestTrade, saveSessionProgress } from '@/lib/services/backtestService';
import type { BacktestingSession, BacktestTrade, Drawing } from '@/lib/types';

export type Timeframe = '1m' | '5m' | '15m' | '1h' | '4h' | '1d';
export type Indicators = NonNullable<BacktestingSession['indicators_config']>;

const DAY = 86_400;
export const TIMEFRAMES: Record<Timeframe, { seconds: number; back: number; ahead: number }> = {
  '1m': { seconds: 60, back: 1 * DAY, ahead: 2 * DAY },
  '5m': { seconds: 300, back: 3 * DAY, ahead: 12 * DAY },
  '15m': { seconds: 900, back: 7 * DAY, ahead: 40 * DAY },
  '1h': { seconds: 3600, back: 30 * DAY, ahead: 150 * DAY },
  '4h': { seconds: 14_400, back: 120 * DAY, ahead: 400 * DAY },
  '1d': { seconds: DAY, back: 500 * DAY, ahead: 1000 * DAY },
};
export const isTimeframe = (value: string): value is Timeframe => value in TIMEFRAMES;

const SAVE_DELAY = 800;
/** Weekends and holidays leave holes, so look this many stretches further before giving up. */
const EMPTY_STRETCHES = 3;

const NO_INDICATORS: Indicators = { ema20: false, ema50: false, ema200: false, rsi: false };

interface History { candles: Candle[]; proxy: string | null }

async function fetchHistory(symbol: string, timeframe: Timeframe, start: number, end: number): Promise<History> {
  const query = new URLSearchParams({ symbol, interval: timeframe, start: String(start), end: String(end) });
  const res = await fetch(`/api/charts/history?${query}`);
  const body: { data?: Candle[]; proxy?: string | null; error?: string } = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || 'Could not load prices.');
  return { candles: body.data ?? [], proxy: body.proxy ?? null };
}

const nowSeconds = () => Math.floor(Date.now() / 1000);

/** Last candle that had finished by `clock`. */
const finishedBy = (candles: Candle[], clock: number, length: number) => {
  let index = -1;
  while (index + 1 < candles.length && candles[index + 1].time + length <= clock) index += 1;
  return index;
};

interface State {
  timeframe: Timeframe;
  candles: Candle[];
  index: number;
  /** Prices up to this moment have been shown. */
  clock: number;
  position: Position | null;
  orders: PendingOrder[];
  drawings: Drawing[];
  indicators: Indicators;
  trades: BacktestTrade[];
  proxy: string | null;
}

/** Plays a saved session candle by candle and keeps it saved. */
export function useReplay(session: BacktestingSession, savedTrades: BacktestTrade[]) {
  const { id, symbol, user_id: userId } = session;
  const initialBalance = Number(session.initial_balance);
  const startClock = Math.floor(new Date(session.start_date).getTime() / 1000);

  const [state, setState] = useState<State>(() => ({
    timeframe: isTimeframe(session.timeframe) ? session.timeframe : '15m',
    candles: [],
    index: -1,
    clock: Math.max(startClock, session.current_index),
    position: session.active_trade ?? null,
    orders: session.pending_orders ?? [],
    drawings: (session.drawings ?? []).filter(d => ['horizontal', 'trendline', 'zone'].includes(d.type)),
    indicators: { ...NO_INDICATORS, ...session.indicators_config },
    trades: savedTrades,
    proxy: null,
  }));
  const [status, setStatus] = useState<'loading' | 'ready' | 'empty' | 'error'>('loading');
  const [ended, setEnded] = useState(false);
  const [playing, setPlaying] = useState(false);

  // Actions read the newest state from here, so a fast tap or a running timer never works on an old one.
  const latest = useRef(state);
  const change = useCallback((changes: Partial<State>) => {
    latest.current = { ...latest.current, ...changes };
    setState(latest.current);
  }, []);

  const balanceOf = useCallback(
    (trades: BacktestTrade[]) => trades.reduce((sum, t) => sum + Number(t.profit_loss), initialBalance),
    [initialBalance]
  );

  // ── Saving ────────────────────────────────────────────────────────────
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const saveNow = useCallback(async () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    const s = latest.current;
    try {
      await saveSessionProgress(id, {
        current_index: s.clock,
        current_balance: Number(balanceOf(s.trades).toFixed(2)),
        timeframe: s.timeframe,
        active_trade: s.position,
        drawings: s.drawings,
        pending_orders: s.orders,
        indicators_config: s.indicators,
      });
    } catch (error) {
      console.error('Replay: could not save progress', error);
      toast.error('Your progress could not be saved. Check your connection.', { id: 'replay-save' });
    }
  }, [id, balanceOf]);
  const saveSoon = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(saveNow, SAVE_DELAY);
  }, [saveNow]);

  useEffect(() => {
    const flush = () => { if (timer.current) saveNow(); };
    const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      flush();
    };
  }, [saveNow]);

  // ── Prices ────────────────────────────────────────────────────────────
  const request = useRef(0);
  const load = useCallback(async (timeframe: Timeframe) => {
    const mine = ++request.current;
    const { clock, position, orders, candles: shown } = latest.current;
    const { seconds, back, ahead } = TIMEFRAMES[timeframe];
    setStatus('loading');
    setPlaying(false);
    try {
      const end = Math.min(clock + ahead, nowSeconds());
      let history = await fetchHistory(symbol, timeframe, clock - back, end);
      // A source that keeps short candles for a limited time refuses the whole request if it starts too early.
      if (!history.candles.length) history = await fetchHistory(symbol, timeframe, clock, end);
      if (mine !== request.current) return;
      const { candles, proxy } = history;
      if (!candles.length) {
        change({ timeframe, candles: [], index: -1 });
        setStatus('empty');
        return;
      }
      const index = Math.max(0, finishedBy(candles, clock, seconds));
      const next = candles[index + 1];
      if ((position || orders.length) && shown.length && next && next.time < clock) {
        // The next long candle began before now: its range would test the trade against prices already seen.
        toast('Longer candles are available once the current one is complete, or after you close this trade.', { duration: 5000 });
        setStatus('ready');
        return;
      }
      change({ timeframe, candles, index, proxy, clock: Math.max(clock, candles[index].time + seconds) });
      setEnded(false);
      setStatus('ready');
      saveSoon();
    } catch (error) {
      if (mine !== request.current) return;
      console.error('Replay: could not load prices', error);
      if (!shown.length) change({ timeframe });
      setStatus('error');
    }
  }, [symbol, change, saveSoon]);

  useEffect(() => { load(latest.current.timeframe); }, [load]);

  const extending = useRef<Promise<boolean> | null>(null);
  /** Adds the next stretch of prices. False when there are none left. */
  const extend = useCallback((): Promise<boolean> => {
    if (extending.current) return extending.current;
    const work = (async () => {
      const mine = request.current;
      const { timeframe, candles } = latest.current;
      const { ahead } = TIMEFRAMES[timeframe];
      const last = candles[candles.length - 1].time;
      let from = last + 1;
      for (let i = 0; i < EMPTY_STRETCHES && from < nowSeconds(); i += 1) {
        const { candles: more } = await fetchHistory(symbol, timeframe, from, Math.min(from + ahead, nowSeconds()));
        if (mine !== request.current) return true;
        const fresh = more.filter(c => c.time > last);
        if (fresh.length) {
          change({ candles: [...latest.current.candles, ...fresh] });
          return true;
        }
        from += ahead;
      }
      return false;
    })().finally(() => { extending.current = null; });
    extending.current = work;
    return work;
  }, [symbol, change]);

  // ── Trades ────────────────────────────────────────────────────────────
  /** Stores a finished trade first, so the balance can't move without a trade to explain it. */
  const record = useCallback(async (closed: ClosedTrade): Promise<BacktestTrade | null> => {
    try {
      return await addBacktestTrade({
        session_id: id,
        user_id: userId,
        symbol,
        type: closed.type,
        entry_price: closed.entryPrice,
        exit_price: closed.exitPrice,
        entry_time: new Date(closed.entryTime * 1000).toISOString(),
        exit_time: new Date(closed.exitTime * 1000).toISOString(),
        quantity: closed.qty,
        profit_loss: closed.pnl,
        pips: closed.pips,
        stop_loss: closed.sl ?? null,
        take_profit: closed.tp ?? null,
        r_multiple: closed.r,
        close_reason: closed.reason,
      });
    } catch (error) {
      console.error('Replay: could not save a trade', error);
      toast.error('The trade could not be saved, so the replay has stopped here. Try again.');
      return null;
    }
  }, [id, userId, symbol]);

  const announce = (closed: ClosedTrade) => {
    const r = closed.r === null ? '' : `, ${closed.r > 0 ? '+' : ''}${closed.r}R`;
    toast(`${closed.reason}: ${signed(closed.pnl)}${r}`, { icon: null });
  };

  const busy = useRef(false);
  const step = useCallback(async () => {
    if (busy.current || latest.current.index < 0) return;
    busy.current = true;
    try {
      let s = latest.current;
      if (s.index >= s.candles.length - 1) {
        const more = await extend().catch(() => null);
        if (more === null) {
          setPlaying(false);
          toast.error('The next prices could not be loaded. Try again.');
          return;
        }
        s = latest.current;
        if (!more || s.index >= s.candles.length - 1) {
          setPlaying(false);
          setEnded(true);
          return;
        }
      } else if (s.candles.length - s.index < 40) {
        extend().catch(() => undefined);
      }
      const candle = s.candles[s.index + 1];
      const result = playCandle(symbol, { position: s.position, orders: s.orders }, candle);
      let trades = s.trades;
      if (result.closed) {
        const saved = await record(result.closed);
        if (!saved) {
          setPlaying(false);
          return;
        }
        trades = [...latest.current.trades, saved];
      }
      change({
        index: s.index + 1,
        clock: candle.time + TIMEFRAMES[s.timeframe].seconds,
        position: result.position,
        orders: result.orders,
        trades,
      });
      if (result.filled) toast(`${result.filled.type} filled`, { icon: null });
      if (result.closed) announce(result.closed);
      if (result.filled || result.closed) setPlaying(false);
      saveSoon();
    } finally {
      busy.current = false;
    }
  }, [symbol, extend, record, change, saveSoon]);

  const lastExit = state.trades.reduce((max, t) => Math.max(max, new Date(t.exit_time).getTime() / 1000), 0);
  const shownCandle = state.candles[state.index];
  const backBlocked =
    state.index < 1 ? 'This is the first candle.'
      : state.position || state.orders.length ? 'You can go back after this trade is closed.'
        : shownCandle.time <= lastExit ? 'You can’t go back past a finished trade.'
          : shownCandle.time + TIMEFRAMES[state.timeframe].seconds <= startClock ? 'This is where the session starts.'
            : null;

  const back = useCallback(() => {
    const s = latest.current;
    if (busy.current || s.index < 1) return;
    change({ index: s.index - 1, clock: s.candles[s.index].time });
    setEnded(false);
    saveSoon();
  }, [change, saveSoon]);

  const market = shownCandle?.close ?? null;
  // After switching to longer candles part-way through one, the last finished candle is behind
  // prices already seen. Trading at it would be trading with hindsight.
  const upcoming = state.candles[state.index + 1];
  const behind = Boolean(upcoming && upcoming.time < state.clock);

  const open = useCallback((side: Side, qty: number, sl?: number, tp?: number) => {
    const s = latest.current;
    const candle = s.candles[s.index];
    if (!candle || s.position) return;
    change({ position: { type: side, entryPrice: candle.close, qty, sl, tp, initialSl: sl, entryTime: candle.time } });
    saveSoon();
  }, [change, saveSoon]);

  const placeOrder = useCallback((side: Side, price: number, qty: number, sl?: number, tp?: number) => {
    const s = latest.current;
    const candle = s.candles[s.index];
    if (!candle) return;
    change({
      orders: [...s.orders, { id: crypto.randomUUID(), type: orderKind(side, price, candle.close), side, price, qty, sl, tp, createdTime: candle.time }],
    });
    saveSoon();
  }, [change, saveSoon]);

  const cancelOrder = useCallback((orderId: string) => {
    change({ orders: latest.current.orders.filter(o => o.id !== orderId) });
    saveSoon();
  }, [change, saveSoon]);

  const setLevels = useCallback((sl: number | undefined, tp: number | undefined) => {
    const { position } = latest.current;
    if (!position) return;
    const risksMoney = sl !== undefined && (position.type === 'Long' ? sl < position.entryPrice : sl > position.entryPrice);
    change({ position: { ...position, sl, tp, initialSl: position.initialSl ?? (risksMoney ? sl : undefined) } });
    saveSoon();
  }, [change, saveSoon]);

  const close = useCallback(async (fraction = 1) => {
    const s = latest.current;
    const candle = s.candles[s.index];
    if (!s.position || !candle || busy.current) return;
    busy.current = true;
    setPlaying(false);
    try {
      const part = Math.round(s.position.qty * fraction * 100) / 100;
      const all = fraction >= 1 || part <= 0 || part >= s.position.qty;
      const qty = all ? s.position.qty : part;
      const reason: CloseReason = all ? 'Closed by hand' : 'Part closed';
      const closed = closePosition(symbol, s.position, candle.close, candle.time, reason, qty);
      const saved = await record(closed);
      if (!saved) return;
      const position = latest.current.position;
      change({
        trades: [...latest.current.trades, saved],
        position: all || !position ? null : { ...position, qty: Number((position.qty - qty).toFixed(4)) },
      });
      announce(closed);
      saveSoon();
    } finally {
      busy.current = false;
    }
  }, [symbol, record, change, saveSoon]);

  const removeTrade = useCallback(async (tradeId: string) => {
    await deleteBacktestTrade(tradeId);
    change({ trades: latest.current.trades.filter(t => t.id !== tradeId) });
    saveSoon();
  }, [change, saveSoon]);

  const setDrawings = useCallback((drawings: Drawing[]) => { change({ drawings }); saveSoon(); }, [change, saveSoon]);
  const toggleIndicator = useCallback((key: keyof Indicators) => {
    const { indicators } = latest.current;
    change({ indicators: { ...indicators, [key]: !indicators[key] } });
    saveSoon();
  }, [change, saveSoon]);

  const balance = useMemo(() => balanceOf(state.trades), [balanceOf, state.trades]);
  const floating = state.position && market !== null
    ? resultOf(symbol, state.position.type, state.position.entryPrice, market, state.position.qty)
    : 0;

  return {
    ...state, status, ended, playing, setPlaying, market, behind, balance, floating, initialBalance, backBlocked,
    step, back, open, placeOrder, cancelOrder, setLevels, close, removeTrade, setDrawings, toggleIndicator,
    setTimeframe: load,
    retry: () => load(state.timeframe),
  };
}

export type Replay = ReturnType<typeof useReplay>;
