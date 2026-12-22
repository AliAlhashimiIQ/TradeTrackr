'use client';

import React, { useRef, useState } from 'react';
import { toBlob } from 'html-to-image';
import toast from 'react-hot-toast';
import { Dialog } from '@/components/ui/Dialog';
import { Logo } from '@/components/ui/Logo';
import { Segmented } from '@/components/ui/Page';
import { calculatePips, usesLots } from '@/lib/forexUtils';
import { price as formatPrice, pnl } from '@/lib/format';
import { heldFor, rMultiple } from '@/lib/tradeResult';
import type { Trade } from '@/lib/types';

type CardTheme = 'dark' | 'light';

/** Fixed colours: the picture has to look the same wherever it is posted. */
const COLOURS: Record<CardTheme, { page: string; paper: string; ink: string; muted: string; rule: string; gain: string; loss: string }> = {
  dark: { page: '#0b0e13', paper: '#171b22', ink: '#f2f3f6', muted: '#9aa3b0', rule: 'rgba(255,255,255,.16)', gain: '#41ce8a', loss: '#ff7a83' },
  light: { page: '#e9ecf1', paper: '#ffffff', ink: '#0a0d12', muted: '#5b6471', rule: 'rgba(10,13,18,.16)', gain: '#08935c', loss: '#d22c3c' },
};

/** A picture of one trade to post or send. Built in the browser; nothing is uploaded. */
export default function TradeShareDialog({ trade, onClose }: { trade: Trade | null; onClose: () => void }) {
  const card = useRef<HTMLDivElement>(null);
  const [theme, setTheme] = useState<CardTheme>('dark');
  const [hideAmount, setHideAmount] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!trade) return null;

  const c = COLOURS[theme];
  const won = trade.profit_loss > 0;
  const flat = trade.profit_loss === 0;
  const tone = flat ? c.ink : won ? c.gain : c.loss;
  const pips = usesLots(trade.symbol) ? calculatePips(trade.entry_price, trade.exit_price, trade.type, trade.symbol) : null;
  const r = rMultiple(trade.type, trade.entry_price, trade.exit_price, trade.stop_loss);
  const signed = (n: number) => `${n > 0 ? '+' : ''}${n}`;
  const withoutAmount = r !== null ? `${signed(r)}R` : pips !== null ? `${signed(pips)} pips` : flat ? 'Break even' : won ? 'Win' : 'Loss';
  const headline = hideAmount ? withoutAmount : pnl(trade.profit_loss);
  const held = heldFor(trade.entry_time, trade.exit_time);
  const rows = [
    ['Entry', formatPrice(trade.symbol, trade.entry_price)],
    ['Exit', formatPrice(trade.symbol, trade.exit_price)],
    held && ['Held', held],
    trade.strategy && ['Setup', trade.strategy],
    r !== null && !(hideAmount && headline.endsWith('R')) && ['Risk multiple', `${signed(r)}R`],
    pips !== null && !(hideAmount && headline.endsWith('pips')) && ['Pips', signed(pips)],
  ].filter((row): row is [string, string] => Array.isArray(row));

  const picture = async () => {
    if (!card.current) throw new Error('The card is not ready');
    const blob = await toBlob(card.current, { pixelRatio: 3, cacheBust: true });
    if (!blob) throw new Error('The browser returned no image');
    return blob;
  };
  const run = async (action: () => Promise<void>, failure: string) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      if ((error as Error)?.name !== 'AbortError') {
        console.error('Share card:', error);
        toast.error(failure);
      }
    } finally {
      setBusy(false);
    }
  };
  const fileName = `${trade.symbol}-${trade.entry_time.slice(0, 10)}.png`;

  const download = () => run(async () => {
    const url = URL.createObjectURL(await picture());
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'Could not make the picture. Try again.');

  const copyOrShare = () => run(async () => {
    const blob = await picture();
    const file = new File([blob], fileName, { type: 'image/png' });
    if (navigator.maxTouchPoints > 0 && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] });
      return;
    }
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    toast.success('Picture copied. Paste it into a post or chat.');
  }, 'Your browser would not copy the picture. Download it instead.');

  return (
    <Dialog
      open
      onClose={onClose}
      title="Share this trade"
      description="Makes a picture you can post. Your trade stays private."
      footer={
        <>
          <button type="button" onClick={copyOrShare} disabled={busy} className="btn-secondary h-9 py-0">Copy picture</button>
          <button type="button" onClick={download} disabled={busy} className="btn-primary h-9 py-0">{busy ? 'Working…' : 'Download'}</button>
        </>
      }
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented label="Card colour" value={theme} onChange={setTheme} options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }]} />
        <label className="flex cursor-pointer items-center gap-2 text-sm text-[var(--foreground)]">
          <input type="checkbox" checked={hideAmount} onChange={(e) => setHideAmount(e.target.checked)} className="h-4 w-4 accent-brand-600" />
          Hide the dollar amount
        </label>
      </div>
      <div ref={card} style={{ background: c.page, color: c.ink }} className="p-5 sm:p-7">
        <div style={{ background: c.paper, borderColor: c.rule }} className="rounded-lg border px-5 py-5 sm:px-6">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-display text-xl font-semibold">{trade.symbol} <span style={{ color: c.muted }} className="font-normal">{trade.type.toLowerCase()}</span></p>
            <p style={{ color: c.muted }} className="shrink-0 text-[13px]">{new Date(trade.entry_time).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
          </div>
          <p style={{ color: tone }} className="mt-3 font-display text-[40px] font-semibold leading-none tracking-tight">{headline}</p>
          <dl className="mt-6 space-y-2 text-sm">
            {rows.map(([label, value]) => (
              <div key={label} className="flex items-baseline gap-2">
                <dt style={{ color: c.muted }} className="shrink-0">{label}</dt>
                <span style={{ borderColor: c.rule }} className="flex-1 -translate-y-[3px] border-b border-dotted" aria-hidden="true" />
                <dd className="truncate font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <div style={{ borderColor: c.rule }} className="mt-5 flex items-center gap-2 border-t border-dashed pt-4">
            <Logo size={18} />
            <span className="font-display text-sm font-semibold">TradeTrackr</span>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
