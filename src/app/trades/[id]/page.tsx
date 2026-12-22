'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { ChevronLeft, ChevronRight, Pencil, Share2, Trash2 } from 'lucide-react';
import AuthenticatedLayout from '@/components/layout/AuthenticatedLayout';
import ChipPicker from '@/components/trades/ChipPicker';
import TradeNotFound from '@/components/trades/TradeNotFound';
import TradeShareDialog from '@/components/trades/TradeShareDialog';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { LoadError, PageHeader, PageShell, PageTabs, Panel, Stat, StatStrip } from '@/components/ui/Page';
import { useAccount } from '@/hooks/useAccount';
import { useSetups } from '@/hooks/useSetups';
import { useTrade } from '@/hooks/useTrade';
import { useTradeActions } from '@/hooks/useTradeActions';
import { calculatePips, usesLots } from '@/lib/forexUtils';
import { localDay, money, moneyTone, plural, pnl, price } from '@/lib/format';
import { calculateMistakeCost } from '@/lib/mistakeCost';
import { heldFor, rMultiple } from '@/lib/tradeResult';
import { byUse, MOODS, PRESET_MISTAKES, PRESET_TAGS } from '@/lib/tradeVocab';
import type { Trade } from '@/lib/types';
import { resolveTradingViewUrl } from '@/lib/utils';

const PriceChart = dynamic(() => import('@/components/trades/PriceChart'), { ssr: false, loading: () => <div className="h-[420px]" aria-busy="true" /> });

const NOTE_DELAY = 900;

/** Saves on its own a moment after typing stops, and when leaving the field. */
function Notes({ trade, onSave }: { trade: Trade; onSave: (notes: string) => Promise<boolean> }) {
  const [value, setValue] = useState(trade.notes || '');
  const [status, setStatus] = useState<'' | 'saving' | 'saved' | 'failed'>('');
  const saved = useRef(trade.notes || '');
  const latest = useRef(value);
  latest.current = value;
  const save = useRef(onSave);
  save.current = onSave;

  const commit = async () => {
    const text = latest.current;
    if (text === saved.current) return;
    const before = saved.current;
    saved.current = text;
    setStatus('saving');
    const ok = await save.current(text);
    if (!ok) saved.current = before;
    setStatus(ok ? 'saved' : 'failed');
  };

  useEffect(() => {
    if (value === saved.current) return;
    const timer = setTimeout(() => void commit(), NOTE_DELAY);
    return () => clearTimeout(timer);
  }, [value]);

  // Leaving the page before the timer runs must not lose the last words.
  useEffect(() => () => {
    if (latest.current !== saved.current) void save.current(latest.current);
  }, []);

  return (
    <Panel
      title="Notes"
      action={<span aria-live="polite" className={`text-[13px] ${status === 'failed' ? 'text-[var(--loss)]' : 'text-[var(--fg-subtle)]'}`}>{{ '': '', saving: 'Saving…', saved: 'Saved', failed: 'Not saved' }[status]}</span>}
    >
      <textarea
        aria-label="Notes"
        rows={6}
        maxLength={5000}
        value={value}
        onChange={(e) => { setValue(e.target.value); setStatus(''); }}
        onBlur={() => void commit()}
        placeholder={trade.profit_loss < 0 ? 'What would you do differently next time?' : 'What did you do well here?'}
        className="input min-h-[140px] resize-y leading-relaxed"
      />
    </Panel>
  );
}

function ReviewField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-[var(--hairline)] py-3.5 first:border-t-0 first:pt-0 last:pb-0">
      <h3 className="mb-2 font-sans text-[13px] font-normal text-[var(--fg-subtle)]">{label}</h3>
      {children}
    </div>
  );
}

function when(trade: Trade): string {
  const opened = new Date(trade.entry_time);
  const closed = new Date(trade.exit_time);
  const day = (d: Date) => d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  const time = (d: Date) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const start = `${day(opened)}, ${time(opened)}`;
  if (opened.getTime() === closed.getTime()) return start;
  return localDay(opened) === localDay(closed) ? `${start} to ${time(closed)}` : `${start} to ${day(closed)}, ${time(closed)}`;
}

export default function TradePage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { trade, newer, older, trades, isLoading, error, retry } = useTrade(params.id);
  const { accounts } = useAccount();
  const { setups, createSetup } = useSetups();
  const { saveTrade, removeTrades } = useTradeActions();
  const [sharing, setSharing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [tab, setTab] = useState<'mine' | 'market'>('mine');

  const costs = useMemo(() => calculateMistakeCost(trades).lines, [trades]);
  const mistakeOptions = useMemo(() => Array.from(new Set([...byUse(trades.flatMap((t) => t.mistakes || [])).map((m) => m.name), ...PRESET_MISTAKES])), [trades]);
  const tagOptions = useMemo(() => Array.from(new Set([...byUse(trades.flatMap((t) => t.tags || [])).map((m) => m.name), ...PRESET_TAGS])), [trades]);

  if (isLoading || error || !trade) {
    return (
      <AuthenticatedLayout>
        <PageShell>
          {isLoading ? <div className="h-[60vh]" aria-busy="true" aria-label="Loading trade" /> : error ? <LoadError what="this trade" onRetry={retry} /> : <TradeNotFound />}
        </PageShell>
      </AuthenticatedLayout>
    );
  }

  const inLots = usesLots(trade.symbol);
  const pips = inLots ? calculatePips(trade.entry_price, trade.exit_price, trade.type, trade.symbol) : null;
  const r = rMultiple(trade.type, trade.entry_price, trade.exit_price, trade.stop_loss);
  const size = inLots ? trade.lots ?? trade.quantity : trade.quantity;
  const rules = setups.find((s) => s.name === trade.strategy)?.rules ?? [];
  const tags = trade.tags || [];
  const mistakes = trade.mistakes || [];
  const mistakeLines = mistakes.map((name) => costs.find((line) => line.mistake.toLowerCase() === name.toLowerCase())).filter((line): line is NonNullable<typeof line> => Boolean(line));
  const image = trade.screenshot_url ? resolveTradingViewUrl(trade.screenshot_url) : '';
  const account = accounts.find((a) => a.id === trade.account_id);

  const chooseSetup = async ([name]: string[]) => {
    await saveTrade(trade, { strategy: name ?? null, tags: tags.filter((tag) => !rules.includes(tag)) });
    if (!name || setups.some((s) => s.name === name)) return;
    try {
      await createSetup(name);
    } catch (e) {
      console.error('Could not create setup:', e);
      toast.error('Could not add the setup to your playbook.');
    }
  };
  const remove = async () => {
    setDeleting(true);
    const ok = await removeTrades([trade.id]);
    setDeleting(false);
    setConfirmDelete(false);
    if (ok) {
      toast.success('Trade deleted');
      router.push('/trades');
    }
  };

  const details: [string, React.ReactNode][] = [
    ['Entry', price(trade.symbol, trade.entry_price)],
    ['Exit', price(trade.symbol, trade.exit_price)],
    ['Stop loss', price(trade.symbol, trade.stop_loss)],
    ['Take profit', price(trade.symbol, trade.take_profit)],
    ['Commission', trade.commission ? money(-Math.abs(trade.commission)) : '—'],
    ['Swap', trade.swap ? pnl(trade.swap) : '—'],
    ['Account', account?.name ?? '—'],
  ];
  const step = 'btn-secondary h-9 w-9 px-0 py-0 aria-disabled:pointer-events-none aria-disabled:opacity-40';

  return (
    <AuthenticatedLayout>
      <PageShell>
        <PageHeader
          title={<>{trade.symbol} <span className="font-normal text-[var(--fg-muted)]">{trade.type.toLowerCase()}</span></>}
          description={when(trade)}
          actions={
            <>
              <Link href={older ? `/trades/${older.id}` : '#'} aria-disabled={!older} aria-label="Earlier trade" title="Earlier trade" className={step}><ChevronLeft className="h-4 w-4" /></Link>
              <Link href={newer ? `/trades/${newer.id}` : '#'} aria-disabled={!newer} aria-label="Later trade" title="Later trade" className={step}><ChevronRight className="h-4 w-4" /></Link>
              <button type="button" onClick={() => setConfirmDelete(true)} aria-label="Delete trade" title="Delete trade" className="btn-secondary h-9 w-9 px-0 py-0"><Trash2 className="h-4 w-4" /></button>
              <button type="button" onClick={() => setSharing(true)} className="btn-secondary h-9 py-0"><Share2 className="h-4 w-4" aria-hidden="true" /> Share</button>
              <Link href={`/trades/${trade.id}/edit`} className="btn-primary h-9 py-0"><Pencil className="h-4 w-4" aria-hidden="true" /> Edit</Link>
            </>
          }
        />

        <StatStrip columns={5} label="Result">
          <Stat label="Net result" value={pnl(trade.profit_loss)} tone={moneyTone(trade.profit_loss)} className="col-span-2 sm:col-span-1" />
          <Stat label="Risk multiple" value={r === null ? '—' : `${r > 0 ? '+' : ''}${r.toFixed(2)}R`} hint={r !== null ? undefined : trade.stop_loss ? 'Stop is past the entry' : 'Needs a stop loss'} />
          <Stat label="Pips" value={pips === null ? '—' : `${pips > 0 ? '+' : ''}${pips.toLocaleString('en-US')}`} />
          <Stat label="Held" value={heldFor(trade.entry_time, trade.exit_time) || '—'} />
          <Stat label={inLots ? 'Lots' : 'Quantity'} value={size ?? '—'} />
        </StatStrip>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-5">
            <section className="panel p-5">
              {image && (
                <div className="mb-4">
                  <PageTabs label="Chart" value={tab} onChange={setTab} options={[{ value: 'mine', label: 'Your chart' }, { value: 'market', label: 'Market prices' }]} />
                </div>
              )}
              {image && tab === 'mine' ? (
                <a href={image} target="_blank" rel="noopener noreferrer" aria-label="Open your chart full size">
                  {/* eslint-disable-next-line @next/next/no-img-element -- user uploads and outside links */}
                  <img src={image} alt={`Your ${trade.symbol} chart`} className="max-h-[560px] w-full rounded-md object-contain" />
                </a>
              ) : (
                <PriceChart key={trade.id} trade={trade} />
              )}
            </section>
            {trade.video_url && (
              <Panel title="Recording">
                <video src={resolveTradingViewUrl(trade.video_url)} controls preload="metadata" className="w-full rounded-md" />
              </Panel>
            )}
            <Notes key={trade.id} trade={trade} onSave={(notes) => saveTrade(trade, { notes })} />
          </div>

          <div className="min-w-0 space-y-5">
            <Panel title="Review">
              <ReviewField label="Mistakes">
                <ChipPicker noun="mistake" tone="loss" value={mistakes} options={mistakeOptions} onChange={(value) => void saveTrade(trade, { mistakes: value })} placeholder="Add a mistake" />
                {mistakeLines.map((line) => (
                  <p key={line.mistake} className="mt-2.5 text-[13px] leading-relaxed text-[var(--fg-muted)]">
                    {line.mistake}: <span className={`font-semibold tabular-nums ${moneyTone(line.net)}`}>{pnl(line.net)}</span> over {plural(line.trades, 'trade')} so far.
                  </p>
                ))}
              </ReviewField>
              <ReviewField label="Setup">
                <ChipPicker noun="setup" single value={trade.strategy ? [trade.strategy] : []} options={setups.map((s) => s.name)} onChange={chooseSetup} placeholder="Choose a setup" />
                {rules.length > 0 && (
                  <div className="mt-3 space-y-1.5">
                    {rules.map((rule) => (
                      <label key={rule} className="flex cursor-pointer items-start gap-2.5 text-sm text-[var(--foreground)]">
                        <input
                          type="checkbox"
                          checked={tags.includes(rule)}
                          onChange={(e) => void saveTrade(trade, { tags: e.target.checked ? [...tags, rule] : tags.filter((tag) => tag !== rule) })}
                          className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600"
                        />
                        <span>{rule}</span>
                      </label>
                    ))}
                  </div>
                )}
              </ReviewField>
              <ReviewField label="Mood">
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Mood">
                  {MOODS.map((mood) => {
                    const on = trade.emotional_state?.toLowerCase() === mood.value;
                    return <button key={mood.value} type="button" aria-pressed={on} onClick={() => void saveTrade(trade, { emotional_state: on ? undefined : mood.value })} className={`chip !h-[30px] !px-2.5 ${on ? 'chip-on' : ''}`}>{mood.label}</button>;
                  })}
                </div>
              </ReviewField>
              <ReviewField label="Tags">
                <ChipPicker noun="tag" value={tags.filter((tag) => !rules.includes(tag))} options={tagOptions.filter((tag) => !rules.includes(tag))} onChange={(value) => void saveTrade(trade, { tags: [...tags.filter((tag) => rules.includes(tag)), ...value] })} placeholder="Add a tag" />
              </ReviewField>
            </Panel>
            <Panel title="Details">
              <dl className="text-sm">
                {details.map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4 border-t border-[var(--hairline)] py-2 first:border-t-0 first:pt-0 last:pb-0">
                    <dt className="text-[var(--fg-subtle)]">{label}</dt>
                    <dd className="truncate tabular-nums text-[var(--foreground)]">{value}</dd>
                  </div>
                ))}
              </dl>
            </Panel>
          </div>
        </div>
      </PageShell>

      <TradeShareDialog trade={sharing ? trade : null} onClose={() => setSharing(false)} />
      <ConfirmModal
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={remove}
        title="Delete this trade?"
        description={`The ${trade.symbol} trade and its notes are removed for good, and your stats change with it.`}
        confirmLabel="Delete trade"
        variant="danger"
        isLoading={deleting}
      />
    </AuthenticatedLayout>
  );
}
