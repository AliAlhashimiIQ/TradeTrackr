'use client';

import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { X } from 'lucide-react';
import { Segmented } from '@/components/ui/Page';
import type { Replay } from '@/hooks/useReplay';
import { getPipMultiplier, isForexPair, usesLots } from '@/lib/forexUtils';
import { money, moneyTone, pnl, price as showPrice } from '@/lib/format';
import { orderKind, resultOf, sizeForRisk, type Side } from '@/lib/replayEngine';
import { rMultiple } from '@/lib/tradeResult';
import type { Levels } from './ReplayChart';

const SIDES = [{ value: 'Long', label: 'Buy' }, { value: 'Short', label: 'Sell' }] as const;
const WHEN = [{ value: 'now', label: 'Now' }, { value: 'price', label: 'At a price' }] as const;
const SIZING = [{ value: 'risk', label: 'By risk' }, { value: 'size', label: 'By size' }] as const;

const number = (text: string) => {
  const n = Number(text);
  return text.trim() && Number.isFinite(n) && n > 0 ? n : undefined;
};

function Field({ id, label, unit, value, onChange, hint }: {
  id: string;
  label: string;
  unit?: string;
  value: string;
  onChange: (value: string) => void;
  hint?: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-[13px] text-[var(--fg-muted)]">{label}</label>
      <div className="relative">
        <input id={id} type="number" min="0" step="any" inputMode="decimal" value={value} onChange={e => onChange(e.target.value)} className={`input tabular-nums ${unit ? 'pr-12' : ''}`} />
        {unit && <span aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-[var(--fg-subtle)]">{unit}</span>}
      </div>
      {hint && <p className="mt-1 text-xs tabular-nums text-[var(--fg-subtle)]">{hint}</p>}
    </div>
  );
}

/** The order form. While a trade is open it turns into that trade. */
export default function OrderTicket({ symbol, replay, onPreview }: { symbol: string; replay: Replay; onPreview: (levels: Levels | null) => void }) {
  const { position, orders } = replay;
  return (
    <div className="space-y-5">
      {position && <OpenTrade key={position.entryTime} symbol={symbol} replay={replay} />}
      {/* Stays in place while a trade is open, so the next one starts from the same distances. */}
      <div hidden={Boolean(position)}>
        <NewOrder symbol={symbol} replay={replay} onPreview={onPreview} />
      </div>
      {orders.length > 0 && (
        <div className="border-t border-[var(--hairline)] pt-4">
          <h3 className="font-sans text-sm font-semibold text-[var(--foreground)]">Waiting orders</h3>
          <ul className="mt-2 space-y-1">
            {orders.map(o => (
              <li key={o.id} className="flex items-center justify-between gap-2 text-sm tabular-nums">
                <span className="text-[var(--fg-muted)]">{o.type} {o.qty} at <span className="text-[var(--foreground)]">{showPrice(symbol, o.price)}</span></span>
                <button type="button" onClick={() => replay.cancelOrder(o.id)} aria-label={`Cancel ${o.type} at ${showPrice(symbol, o.price)}`} className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--fg-subtle)] hover:bg-[var(--surface-3)] hover:text-[var(--foreground)]">
                  <X className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function NewOrder({ symbol, replay, onPreview }: { symbol: string; replay: Replay; onPreview: (levels: Levels | null) => void }) {
  const { market, balance, behind, timeframe } = replay;
  const [side, setSide] = useState<Side>('Long');
  const [when, setWhen] = useState<'now' | 'price'>('now');
  const [orderPrice, setOrderPrice] = useState('');
  const [stop, setStop] = useState('');
  const [target, setTarget] = useState('');
  const [sizing, setSizing] = useState<'risk' | 'size'>('risk');
  const [risk, setRisk] = useState('1');
  const [size, setSize] = useState('0.1');

  const unit = isForexPair(symbol) ? 'pips' : 'points';
  const sizeUnit = usesLots(symbol) ? 'lots' : 'units';
  const entry = when === 'now' ? market ?? undefined : number(orderPrice);
  const offset = (text: string) => (number(text) ?? 0) / getPipMultiplier(symbol);
  const away = side === 'Long' ? 1 : -1;
  const sl = entry && number(stop) ? entry - away * offset(stop) : undefined;
  const tp = entry && number(target) ? entry + away * offset(target) : undefined;
  const riskMoney = (number(risk) ?? 0) / 100 * balance;
  const qty = sizing === 'size' ? number(size) ?? 0 : entry && sl ? sizeForRisk(symbol, side, entry, sl, riskMoney) : 0;
  const badLevel = (sl !== undefined && sl <= 0) || (tp !== undefined && tp <= 0);

  const loss = entry && sl && qty ? resultOf(symbol, side, entry, sl, qty) : null;
  const gain = entry && tp && qty ? resultOf(symbol, side, entry, tp, qty) : null;

  const preview = useMemo<Levels | null>(
    () => (sl || tp || when === 'price' ? { side, entry: when === 'price' ? entry : undefined, sl, tp } : null),
    [side, when, entry, sl, tp]
  );
  useEffect(() => { onPreview(preview); }, [preview, onPreview]);
  useEffect(() => () => onPreview(null), [onPreview]);

  const missing =
    market === null ? 'Waiting for prices.'
      : behind ? `This ${timeframe} candle is only partly over. Show the next candle, or go back to shorter ones, to trade.`
      : !entry ? 'Enter the price to wait for.'
        : badLevel ? 'The stop or target is below zero.'
          : sizing === 'risk' && !sl ? 'Add a stop, and the size is worked out from your risk.'
            : qty <= 0 ? (sizing === 'risk' ? 'This risk is too small for the stop.' : 'Enter a size.')
              : null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (missing || !entry) return;
    replay.setPlaying(false);
    if (when === 'now') {
      replay.open(side, qty, sl, tp);
    } else {
      replay.placeOrder(side, entry, qty, sl, tp);
      setOrderPrice('');
    }
  };

  const verb = side === 'Long' ? 'Buy' : 'Sell';
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <Segmented label="Direction" options={[...SIDES]} value={side} onChange={setSide} className="w-full [&>button]:flex-1" />
        <Segmented label="When" options={[...WHEN]} value={when} onChange={setWhen} className="w-full [&>button]:flex-1 [&>button]:px-1" />
      </div>
      {when === 'price' && (
        <Field
          id="ticket-price"
          label="Price"
          value={orderPrice}
          onChange={setOrderPrice}
          hint={market === null ? undefined : entry ? `${orderKind(side, entry, market)}. Price is now ${showPrice(symbol, market)}.` : `Price is now ${showPrice(symbol, market)}.`}
        />
      )}
      <div className="grid grid-cols-2 gap-2">
        <Field id="ticket-stop" label="Stop distance" unit={unit} value={stop} onChange={setStop} hint={sl ? showPrice(symbol, sl) : undefined} />
        <Field id="ticket-target" label="Target distance" unit={unit} value={target} onChange={setTarget} hint={tp ? showPrice(symbol, tp) : undefined} />
      </div>
      <div className="space-y-2">
        <Segmented label="Size" options={[...SIZING]} value={sizing} onChange={setSizing} className="w-full [&>button]:flex-1" />
        {sizing === 'risk'
          ? <Field id="ticket-risk" label="Risk of your balance" unit="%" value={risk} onChange={setRisk} hint={`${money(riskMoney)} of ${money(balance)}`} />
          : <Field id="ticket-size" label="Size" unit={sizeUnit} value={size} onChange={setSize} />}
      </div>
      {(loss !== null || gain !== null) && (
        <dl className="space-y-1.5 border-t border-[var(--hairline)] pt-3 text-sm tabular-nums">
          {sizing === 'risk' && <div className="flex justify-between"><dt className="text-[var(--fg-muted)]">Size</dt><dd className="font-medium text-[var(--foreground)]">{qty} {sizeUnit}</dd></div>}
          {loss !== null && <div className="flex justify-between"><dt className="text-[var(--fg-muted)]">At the stop</dt><dd className={`font-medium ${moneyTone(loss)}`}>{pnl(loss)}</dd></div>}
          {gain !== null && <div className="flex justify-between"><dt className="text-[var(--fg-muted)]">At the target</dt><dd className={`font-medium ${moneyTone(gain)}`}>{pnl(gain)}{loss ? ` (${Math.abs(gain / loss).toFixed(1)}R)` : ''}</dd></div>}
        </dl>
      )}
      <div>
        <button type="submit" disabled={Boolean(missing)} className="btn-primary w-full justify-center">
          {when === 'now' ? `${verb}${qty > 0 && !missing ? ` ${qty}` : ''}${market !== null ? ` at ${showPrice(symbol, market)}` : ''}` : `Place ${verb.toLowerCase()} order`}
        </button>
        {missing && <p className="mt-2 text-[13px] leading-relaxed text-[var(--fg-subtle)]">{missing}</p>}
      </div>
    </form>
  );
}

function OpenTrade({ symbol, replay }: { symbol: string; replay: Replay }) {
  const { position, market, floating } = replay;
  const [stop, setStop] = useState(position?.sl ? showPrice(symbol, position.sl).replace(/,/g, '') : '');
  const [target, setTarget] = useState(position?.tp ? showPrice(symbol, position.tp).replace(/,/g, '') : '');
  if (!position || market === null) return null;

  const long = position.type === 'Long';
  const r = rMultiple(position.type, position.entryPrice, market, position.initialSl);

  const apply = (sl: number | undefined, tp: number | undefined) => {
    if (sl !== undefined && (long ? sl >= market : sl <= market)) {
      toast.error(`The stop must be ${long ? 'below' : 'above'} the current price.`);
      return false;
    }
    if (tp !== undefined && (long ? tp <= market : tp >= market)) {
      toast.error(`The target must be ${long ? 'above' : 'below'} the current price.`);
      return false;
    }
    replay.setLevels(sl, tp);
    return true;
  };
  const toEntry = () => {
    if (apply(position.entryPrice, position.tp)) setStop(String(position.entryPrice));
  };
  const inProfit = long ? market > position.entryPrice : market < position.entryPrice;

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm text-[var(--fg-muted)]">
          {long ? 'Bought' : 'Sold'} <span className="tabular-nums text-[var(--foreground)]">{position.qty}</span> at <span className="tabular-nums text-[var(--foreground)]">{showPrice(symbol, position.entryPrice)}</span>
        </p>
        <p className={`mt-1 text-[28px] font-semibold leading-tight tracking-[-0.02em] tabular-nums ${moneyTone(floating)}`}>{pnl(floating)}</p>
        <p className="text-[13px] tabular-nums text-[var(--fg-subtle)]">{r !== null ? `${r > 0 ? '+' : ''}${r}R at ` : 'At '}{showPrice(symbol, market)}</p>
      </div>
      <form
        onSubmit={e => { e.preventDefault(); if (apply(number(stop), number(target))) toast.success('Levels updated'); }}
        className="space-y-2"
      >
        <div className="grid grid-cols-2 gap-2">
          <Field id="open-stop" label="Stop" value={stop} onChange={setStop} />
          <Field id="open-target" label="Target" value={target} onChange={setTarget} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button type="submit" className="btn-secondary h-9 justify-center px-2 py-0 text-[13px]">Update levels</button>
          <button type="button" onClick={toEntry} disabled={!inProfit || position.sl === position.entryPrice} title={inProfit ? undefined : 'Possible once the trade is in profit.'} className="btn-secondary h-9 justify-center px-2 py-0 text-[13px]">Stop to entry</button>
        </div>
      </form>
      <div className="grid grid-cols-2 gap-2 border-t border-[var(--hairline)] pt-4">
        <button type="button" onClick={() => replay.close(0.5)} disabled={position.qty < 0.02} className="btn-secondary justify-center px-2">Close half</button>
        <button type="button" onClick={() => replay.close()} className="btn-primary justify-center px-2">Close trade</button>
      </div>
    </div>
  );
}
