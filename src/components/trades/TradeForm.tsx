'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { ImagePlus, X } from 'lucide-react';
import ChipPicker from '@/components/trades/ChipPicker';
import { Panel, Segmented } from '@/components/ui/Page';
import { useAccount } from '@/hooks/useAccount';
import { useAuth } from '@/hooks/useAuth';
import { useSetups } from '@/hooks/useSetups';
import { useTrades } from '@/hooks/useTrades';
import { isPlanLimitError } from '@/lib/billingClient';
import { calculatePips, getSymbolMultiplier, usesLots } from '@/lib/forexUtils';
import { money, moneyTone, plural, pnl } from '@/lib/format';
import { calculateMistakeCost } from '@/lib/mistakeCost';
import { uploadTradeScreenshot } from '@/lib/supabaseClient';
import { estimateResult, heldFor, rMultiple } from '@/lib/tradeResult';
import { byUse, COMMON_SYMBOLS, MOODS, PRESET_MISTAKES, PRESET_TAGS } from '@/lib/tradeVocab';
import type { Trade } from '@/lib/types';
import { resolveTradingViewUrl, toLocalDatetimeLocal } from '@/lib/utils';

interface FormState {
  symbol: string;
  type: 'Long' | 'Short';
  accountId: string;
  entry: string;
  exit: string;
  size: string;
  opened: string;
  closed: string;
  result: string;
  stop: string;
  target: string;
  costs: string;
  setup: string;
  tags: string[];
  mistakes: string[];
  mood: string;
  notes: string;
  screenshotUrl: string;
}

type NumberField = 'entry' | 'exit' | 'size' | 'result' | 'stop' | 'target' | 'costs';

const text = (value: number | null | undefined) => (value === null || value === undefined ? '' : String(value));
const number = (value: string): number | null => {
  if (!value.trim()) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

function emptyForm(): FormState {
  const now = toLocalDatetimeLocal(new Date().toISOString());
  return {
    symbol: '', type: 'Long', accountId: '', entry: '', exit: '', size: '', opened: now, closed: now, result: '',
    stop: '', target: '', costs: '', setup: '', tags: [], mistakes: [], mood: '', notes: '', screenshotUrl: '',
  };
}

function formFrom(trade: Trade): FormState {
  return {
    symbol: trade.symbol,
    type: trade.type,
    accountId: trade.account_id || '',
    entry: text(trade.entry_price),
    exit: text(trade.exit_price),
    size: text(usesLots(trade.symbol) ? trade.lots ?? trade.quantity : trade.quantity),
    opened: toLocalDatetimeLocal(trade.entry_time),
    closed: toLocalDatetimeLocal(trade.exit_time),
    result: text(trade.profit_loss),
    stop: trade.stop_loss ? text(trade.stop_loss) : '',
    target: trade.take_profit ? text(trade.take_profit) : '',
    costs: trade.commission ? text(Math.abs(trade.commission)) : '',
    setup: trade.strategy || '',
    tags: trade.tags || [],
    mistakes: trade.mistakes || [],
    mood: trade.emotional_state?.toLowerCase() || '',
    notes: trade.notes || '',
    screenshotUrl: trade.screenshot_url || '',
  };
}

/** Reads /trades/new?symbol=…&type=…, used by the command bar. */
function formFromUrl(): Partial<FormState> {
  const params = new URLSearchParams(window.location.search);
  const type = params.get('type')?.toLowerCase();
  const values: Partial<FormState> = {
    symbol: params.get('symbol')?.toUpperCase(),
    type: type ? (type === 'short' || type === 'sell' ? 'Short' : 'Long') : undefined,
    entry: params.get('entry_price') ?? undefined,
    exit: params.get('exit_price') ?? undefined,
    size: params.get('lots') ?? params.get('quantity') ?? undefined,
    notes: params.get('notes') ?? undefined,
  };
  return Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined));
}

/** Label on the left, control on the right; stacked on a phone. */
function Row({ label, htmlFor, hint, error, optional, children }: {
  label: string;
  htmlFor?: string;
  hint?: React.ReactNode;
  error?: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  const Label = htmlFor ? 'label' : 'span';
  return (
    <div className="grid gap-x-6 gap-y-1.5 border-t border-[var(--hairline)] py-3.5 first:border-t-0 first:pt-0 last:pb-0 sm:grid-cols-[132px_minmax(0,1fr)]">
      <Label {...(htmlFor ? { htmlFor } : {})} className="text-sm font-medium text-[var(--foreground)] sm:pt-2">
        {label}
        {optional && <span className="ml-1.5 font-normal text-[var(--fg-subtle)] sm:ml-0 sm:block sm:text-xs">Optional</span>}
      </Label>
      <div className="min-w-0">
        {children}
        {error ? <p role="alert" className="mt-1.5 text-[13px] text-[var(--loss)]">{error}</p> : hint ? <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--fg-subtle)]">{hint}</p> : null}
      </div>
    </div>
  );
}

function NumberInput({ id, value, onChange, label, prefix, invalid }: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  /** Shown above the box when several boxes share a row. */
  label?: string;
  prefix?: string;
  invalid?: boolean;
}) {
  return (
    <div className="min-w-0 flex-1">
      {label && <label htmlFor={id} className="mb-1 block text-[13px] text-[var(--fg-subtle)]">{label}</label>}
      <div className="relative">
        {prefix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[var(--fg-subtle)]" aria-hidden="true">{prefix}</span>}
        <input
          id={id}
          type="number"
          inputMode="decimal"
          step="any"
          value={value}
          aria-invalid={invalid || undefined}
          onChange={(e) => onChange(e.target.value)}
          onWheel={(e) => e.currentTarget.blur()}
          className={`input h-10 py-0 tabular-nums ${prefix ? 'pl-7' : ''} ${invalid ? '!border-[var(--loss)]' : ''}`}
        />
      </div>
    </div>
  );
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

interface TradeFormProps {
  /** Present when editing. */
  trade?: Trade;
  onSubmit: (trade: Partial<Trade>, options: { another: boolean }) => Promise<void>;
  onCancel: () => void;
}

export default function TradeForm({ trade, onSubmit, onCancel }: TradeFormProps) {
  const { user } = useAuth();
  const { accounts, selectedAccountIds } = useAccount();
  const { setups, createSetup } = useSetups();
  const { trades: history } = useTrades('all', 'all');

  const initial = useMemo(() => (trade ? formFrom(trade) : emptyForm()), [trade]);
  const [form, setForm] = useState<FormState>(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  // The broker's figure wins: once a result was typed or loaded, prices never overwrite it.
  const [resultIsOwn, setResultIsOwn] = useState(Boolean(trade));
  const [saving, setSaving] = useState<'' | 'save' | 'another'>('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [chartLink, setChartLink] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const set = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
  };

  useEffect(() => {
    if (!trade) setForm((current) => ({ ...current, ...formFromUrl() }));
  }, [trade]);

  useEffect(() => {
    if (trade || form.accountId || !accounts.length) return;
    const chosen = selectedAccountIds !== 'all' && selectedAccountIds.length === 1 ? selectedAccountIds[0] : accounts[0].id;
    setForm((current) => ({ ...current, accountId: chosen }));
  }, [trade, form.accountId, accounts, selectedAccountIds]);

  useEffect(() => {
    if (!file) {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // ── What the numbers say ────────────────────────────────────────────────
  const entry = number(form.entry);
  const exit = number(form.exit);
  const size = number(form.size);
  const stop = number(form.stop);
  const target = number(form.target);
  const costs = Math.abs(number(form.costs) ?? 0);
  const symbol = form.symbol.trim().toUpperCase();
  const inLots = !symbol || usesLots(symbol);

  const estimate = estimateResult(symbol, form.type, entry ?? 0, exit ?? 0, size ?? 0);
  const suggested = estimate.amount === null ? null : Number((estimate.amount - costs).toFixed(2));
  const result = resultIsOwn ? number(form.result) : suggested;
  const pips = entry && exit && inLots && symbol ? calculatePips(entry, exit, form.type, symbol) : null;
  const r = entry && exit ? rMultiple(form.type, entry, exit, stop) : null;
  const held = heldFor(form.opened, form.closed);

  const pricesChanged = (['symbol', 'type', 'entry', 'exit', 'size', 'costs'] as const).some((key) => form[key] !== initial[key]);
  const offerSuggestion = resultIsOwn && suggested !== null && result !== suggested && (!trade || pricesChanged);

  const stopPast = Boolean(stop && entry && (form.type === 'Long' ? stop >= entry : stop <= entry));
  const targetWrongSide = Boolean(target && entry && (form.type === 'Long' ? target <= entry : target >= entry));

  // ── Choices, most used first ────────────────────────────────────────────
  const quickSymbols = useMemo(() => {
    const used = byUse(history.map((t) => t.symbol)).map((s) => s.name);
    return Array.from(new Set([...used, ...COMMON_SYMBOLS])).slice(0, 6);
  }, [history]);
  const mistakeOptions = useMemo(() => Array.from(new Set([...byUse(history.flatMap((t) => t.mistakes || [])).map((m) => m.name), ...PRESET_MISTAKES])), [history]);
  const tagOptions = useMemo(() => Array.from(new Set([...byUse(history.flatMap((t) => t.tags || [])).map((m) => m.name), ...PRESET_TAGS])), [history]);
  const setup = setups.find((s) => s.name === form.setup);
  const rules = setup?.rules ?? [];
  const freeTags = form.tags.filter((tag) => !rules.includes(tag));
  const rulesKept = rules.filter((rule) => form.tags.includes(rule)).length;

  const mistakeHistory = useMemo(() => calculateMistakeCost(history.filter((t) => t.id !== trade?.id)).lines, [history, trade?.id]);
  const worstPicked = form.mistakes
    .map((name) => mistakeHistory.find((line) => line.mistake.toLowerCase() === name.toLowerCase()))
    .filter((line): line is NonNullable<typeof line> => Boolean(line && line.net < 0))
    .sort((a, b) => a.net - b.net)[0];

  const chooseSetup = async ([name]: string[]) => {
    // Ticked rules belong to the old setup, so they go with it.
    setForm((current) => ({ ...current, setup: name ?? '', tags: current.tags.filter((tag) => !rules.includes(tag)) }));
    if (!name || setups.some((s) => s.name === name)) return;
    try {
      await createSetup(name);
      toast.success(`“${name}” added to your playbook`);
    } catch (error) {
      console.error('Could not create setup:', error);
      toast.error('Could not add the setup to your playbook. The trade will still keep its name.');
    }
  };

  const takeImage = (image: File | undefined | null) => {
    if (!image) return;
    if (!image.type.startsWith('image/')) return toast.error('Choose an image file.');
    if (image.size > MAX_IMAGE_BYTES) return toast.error('Images must be under 5 MB.');
    setFile(image);
  };

  const addChartLink = () => {
    const link = chartLink.trim();
    if (!/^https:\/\/\S+$/i.test(link)) return toast.error('Paste a full link that starts with https://');
    set('screenshotUrl', link);
    setFile(null);
    setChartLink('');
  };

  // ── Saving ──────────────────────────────────────────────────────────────
  const validate = () => {
    const found: Partial<Record<keyof FormState, string>> = {};
    if (!symbol) found.symbol = 'Enter the symbol you traded.';
    if (!entry || entry <= 0) found.entry = 'Enter the entry price.';
    if (!exit || exit <= 0) found.exit = 'Enter the exit price.';
    if (!size || size <= 0) found.size = `Enter the ${inLots ? 'lot size' : 'quantity'}.`;
    if (!form.opened) found.opened = 'Enter when you opened the trade.';
    if (!form.closed) found.closed = 'Enter when you closed the trade.';
    else if (form.opened && form.closed < form.opened) found.closed = 'The trade cannot close before it opens.';
    if (result === null && !found.entry && !found.exit && !found.size) found.result = estimate.reason ?? 'Enter the profit or loss from your broker.';
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) formRef.current?.querySelector<HTMLElement>(`#trade-${first}`)?.focus();
    return !first;
  };

  const save = async (another: boolean) => {
    if (saving || !user || !validate()) return;
    setSaving(another ? 'another' : 'save');
    try {
      const id = trade?.id ?? crypto.randomUUID();
      const screenshot = file ? await uploadTradeScreenshot(file, user.id, id) : form.screenshotUrl;
      const amount = size ?? 0;
      // Keep seconds from the broker when the minute was not changed.
      const time = (value: string, before: string, original?: string) => (original && value === before ? original : new Date(value).toISOString());
      await onSubmit(
        {
          ...(trade ? {} : { id }),
          user_id: user.id,
          account_id: form.accountId || null,
          symbol,
          type: form.type,
          entry_price: entry ?? 0,
          exit_price: exit ?? 0,
          entry_time: time(form.opened, initial.opened, trade?.entry_time),
          exit_time: time(form.closed, initial.closed, trade?.exit_time),
          lots: inLots ? amount : undefined,
          quantity: inLots ? amount * getSymbolMultiplier(symbol) : amount,
          profit_loss: result ?? 0,
          pips: pips ?? undefined,
          r_multiple: r ?? undefined,
          stop_loss: stop ?? undefined,
          take_profit: target ?? undefined,
          commission: costs ? -costs : 0,
          strategy: form.setup || null,
          tags: form.tags,
          mistakes: form.mistakes,
          emotional_state: form.mood || undefined,
          notes: form.notes.trim(),
          screenshot_url: screenshot || null,
        },
        { another }
      );
      toast.success(trade ? 'Changes saved' : 'Trade logged');
      if (another) {
        setForm({ ...emptyForm(), accountId: form.accountId, symbol: form.symbol, opened: form.closed, closed: form.closed });
        setFile(null);
        setResultIsOwn(false);
        window.scrollTo({ top: 0 });
        document.getElementById('trade-entry')?.focus({ preventScroll: true });
      }
    } catch (error) {
      console.error('Could not save trade:', error);
      if (isPlanLimitError(error)) toast.error((error as { message: string }).message, { duration: 7000 });
      else toast.error('Could not save the trade. Your entries are still here, so try again.');
    } finally {
      setSaving('');
    }
  };

  const image = preview || (form.screenshotUrl ? resolveTradingViewUrl(form.screenshotUrl) : '');
  const saveLabel = trade ? 'Save changes' : 'Save trade';
  const field = (name: NumberField) => ({ id: `trade-${name}`, value: form[name], onChange: (value: string) => set(name, value), invalid: Boolean(errors[name]) });

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void save(false);
      }}
      onPaste={(e) => {
        const pasted = Array.from(e.clipboardData.files)[0];
        if (pasted?.type.startsWith('image/')) takeImage(pasted);
      }}
      className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]"
    >
      <div className="min-w-0 space-y-5">
        <Panel title="The trade">
          <Row label="Symbol" htmlFor="trade-symbol" error={errors.symbol}>
            <input
              id="trade-symbol"
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={24}
              value={form.symbol}
              onChange={(e) => set('symbol', e.target.value.toUpperCase())}
              placeholder="EURUSD"
              className={`input h-10 py-0 font-semibold ${errors.symbol ? '!border-[var(--loss)]' : ''}`}
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {quickSymbols.map((name) => (
                <button key={name} type="button" onClick={() => set('symbol', name)} className={`chip !h-7 !px-2.5 ${symbol === name ? 'chip-on' : ''}`}>{name}</button>
              ))}
            </div>
          </Row>
          <Row label="Side">
            <Segmented label="Side" value={form.type} onChange={(value) => set('type', value)} options={[{ value: 'Long', label: 'Long' }, { value: 'Short', label: 'Short' }]} />
          </Row>
          {accounts.length > 0 && (
            <Row label="Account" htmlFor="trade-account">
              <select id="trade-account" value={form.accountId} onChange={(e) => set('accountId', e.target.value)} className="input h-10 py-0">
                <option value="">No account</option>
                {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
              </select>
            </Row>
          )}
          <Row label="Prices and size" error={errors.entry || errors.exit || errors.size}>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <NumberInput {...field('entry')} label="Entry" />
              <NumberInput {...field('exit')} label="Exit" />
              <div className="col-span-2 sm:col-span-1"><NumberInput {...field('size')} label={inLots ? 'Lots' : 'Quantity'} /></div>
            </div>
          </Row>
          <Row label="Time" error={errors.opened || errors.closed} hint={held ? `Held for ${held}.` : 'Your own time zone. The hour feeds your time-of-day stats.'}>
            <div className="grid gap-3 sm:grid-cols-2">
              {([['opened', 'Opened'], ['closed', 'Closed']] as const).map(([name, label]) => (
                <div key={name} className="min-w-0">
                  <label htmlFor={`trade-${name}`} className="mb-1 block text-[13px] text-[var(--fg-subtle)]">{label}</label>
                  <input
                    id={`trade-${name}`}
                    type="datetime-local"
                    value={form[name]}
                    onChange={(e) => {
                      const value = e.target.value;
                      set(name, value);
                      if (name === 'opened' && value && form.closed < value) set('closed', value);
                    }}
                    className={`input h-10 min-w-0 py-0 tabular-nums ${errors[name] ? '!border-[var(--loss)]' : ''}`}
                  />
                </div>
              ))}
            </div>
          </Row>
          <Row
            label="Costs"
            htmlFor="trade-costs"
            optional
            hint="Commission and fees, as a positive number."
          >
            <NumberInput {...field('costs')} prefix="$" />
          </Row>
          <Row
            label="Result"
            htmlFor="trade-result"
            error={errors.result}
            hint={
              offerSuggestion ? (
                <>
                  Your prices come to {pnl(suggested)}.{' '}
                  <button type="button" onClick={() => setResultIsOwn(false)} className="font-medium text-brand-700 underline-offset-2 hover:underline dark:text-brand-400">Use that instead</button>
                </>
              ) : estimate.reason && result === null ? (
                estimate.reason
              ) : resultIsOwn ? (
                'Profit or loss after costs, as your broker shows it.'
              ) : (
                'Worked out from your prices. Type over it if your broker shows something else.'
              )
            }
          >
            <NumberInput
              id="trade-result"
              prefix="$"
              value={resultIsOwn ? form.result : text(suggested)}
              onChange={(value) => {
                setResultIsOwn(value !== '');
                set('result', value);
              }}
              invalid={Boolean(errors.result)}
            />
          </Row>
          <Row
            label="Plan"
            optional
            hint={
              stopPast ? 'This stop is past your entry. That is fine if you trailed it, but risk cannot be worked out from it.'
                : targetWrongSide ? `For a ${form.type.toLowerCase()} trade the target is normally ${form.type === 'Long' ? 'above' : 'below'} the entry.`
                : 'Add your original stop to see the result in R.'
            }
          >
            <div className="grid grid-cols-2 gap-3">
              <NumberInput {...field('stop')} label="Stop loss" />
              <NumberInput {...field('target')} label="Take profit" />
            </div>
          </Row>
        </Panel>

        <Panel title="The review" description="This is what makes the numbers useful later. Ten seconds is enough.">
          <Row label="Setup" hint={rules.length ? undefined : 'The pattern or plan you were trading.'}>
            <ChipPicker noun="setup" single value={form.setup ? [form.setup] : []} options={setups.map((s) => s.name)} onChange={chooseSetup} placeholder="Choose a setup" />
            {rules.length > 0 && (
              <fieldset className="mt-3">
                <legend className="text-[13px] text-[var(--fg-subtle)]">Which rules did you follow? {rulesKept} of {rules.length}</legend>
                <div className="mt-1.5 space-y-1.5">
                  {rules.map((rule) => (
                    <label key={rule} className="flex cursor-pointer items-start gap-2.5 text-sm text-[var(--foreground)]">
                      <input
                        type="checkbox"
                        checked={form.tags.includes(rule)}
                        onChange={(e) => set('tags', e.target.checked ? [...form.tags, rule] : form.tags.filter((tag) => tag !== rule))}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600"
                      />
                      <span>{rule}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
          </Row>
          <Row label="Mistakes" hint={form.mistakes.length ? undefined : 'Leave empty if you followed your plan, even on a loss.'}>
            <ChipPicker noun="mistake" tone="loss" value={form.mistakes} options={mistakeOptions} onChange={(value) => set('mistakes', value)} placeholder="Add a mistake" />
          </Row>
          <Row label="Mood">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Mood">
              {MOODS.map((mood) => (
                <button key={mood.value} type="button" aria-pressed={form.mood === mood.value} onClick={() => set('mood', form.mood === mood.value ? '' : mood.value)} className={`chip !h-[30px] !px-2.5 ${form.mood === mood.value ? 'chip-on' : ''}`}>
                  {mood.label}
                </button>
              ))}
            </div>
          </Row>
          <Row label="Tags">
            <ChipPicker noun="tag" value={freeTags} options={tagOptions.filter((tag) => !rules.includes(tag))} onChange={(value) => set('tags', [...form.tags.filter((tag) => rules.includes(tag)), ...value])} placeholder="Add a tag" />
          </Row>
          <Row label="Notes" htmlFor="trade-notes">
            <textarea id="trade-notes" rows={4} maxLength={5000} value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Why you took it, and what you would do differently" className="input leading-relaxed" />
          </Row>
          <Row label="Chart">
            <input ref={fileInput} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label="Chart image" onChange={(e) => { takeImage(e.target.files?.[0]); e.target.value = ''; }} />
            {image ? (
              <div className="relative overflow-hidden rounded-lg border border-[var(--card-border)]">
                {/* eslint-disable-next-line @next/next/no-img-element -- user uploads and outside links */}
                <img src={image} alt="Your chart for this trade" className="max-h-80 w-full bg-[var(--surface-2)] object-contain" />
                <button type="button" onClick={() => { setFile(null); set('screenshotUrl', ''); }} className="btn-secondary absolute right-2 top-2 h-8 px-2.5 py-0 text-[13px]">
                  <X className="h-3.5 w-3.5" aria-hidden="true" /> Remove
                </button>
              </div>
            ) : (
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); takeImage(e.dataTransfer.files[0]); }}
                className="rounded-lg border border-dashed border-[var(--border)] p-4"
              >
                <button type="button" onClick={() => fileInput.current?.click()} className="btn-secondary h-9 py-0">
                  <ImagePlus className="h-4 w-4" aria-hidden="true" /> Upload image
                </button>
                <span className="mt-2 block text-[13px] text-[var(--fg-subtle)] sm:ml-3 sm:mt-0 sm:inline">or drop or paste one here, up to 5 MB</span>
                <div className="mt-3 flex gap-2">
                  <input
                    type="url"
                    aria-label="Chart link"
                    value={chartLink}
                    onChange={(e) => setChartLink(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addChartLink(); } }}
                    placeholder="Or paste a TradingView snapshot link"
                    className="input h-9 py-0"
                  />
                  <button type="button" onClick={addChartLink} disabled={!chartLink.trim()} className="btn-secondary h-9 shrink-0 py-0 disabled:opacity-50">Add link</button>
                </div>
              </div>
            )}
          </Row>
        </Panel>
      </div>

      {/* The ticket: what this trade adds up to, always in view. */}
      <aside aria-label="Summary" className="sticky bottom-0 z-20 -mx-4 border-t border-[var(--card-border)] bg-[var(--card-bg)] px-4 py-3 sm:mx-0 sm:rounded-lg sm:border sm:px-5 lg:bottom-auto lg:top-5 lg:py-5">
        <div className="flex items-center justify-between gap-4 lg:block">
          <div className="min-w-0">
            <p className="truncate text-sm text-[var(--fg-muted)]">{symbol || 'New trade'}, {form.type.toLowerCase()}{size ? `, ${size} ${inLots ? (size === 1 ? 'lot' : 'lots') : 'units'}` : ''}</p>
            <p className={`text-xl font-semibold tabular-nums tracking-tight lg:mt-1 lg:text-[30px] lg:leading-tight ${result === null ? 'text-[var(--fg-subtle)]' : moneyTone(result)}`}>{result === null ? '$0.00' : pnl(result)}</p>
          </div>
          <div className="flex shrink-0 gap-2 lg:hidden">
            <button type="button" onClick={onCancel} className="btn-ghost h-10 px-3 py-0">Cancel</button>
            <button type="submit" disabled={Boolean(saving)} className="btn-primary h-10 py-0">{saving === 'save' ? 'Saving…' : saveLabel}</button>
          </div>
        </div>
        <dl className="mt-4 hidden border-t border-[var(--hairline)] text-sm lg:block">
          {([
            ['Pips', pips === null ? '—' : `${pips > 0 ? '+' : ''}${pips}`],
            ['Risk multiple', r === null ? '—' : `${r > 0 ? '+' : ''}${r.toFixed(2)}R`],
            ['Held', held || '—'],
            ['Costs', costs ? money(-costs) : '—'],
          ] as const).map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 border-b border-[var(--hairline)] py-2">
              <dt className="text-[var(--fg-subtle)]">{label}</dt>
              <dd className="tabular-nums text-[var(--foreground)]">{value}</dd>
            </div>
          ))}
        </dl>
        {worstPicked && (
          <p className="mt-4 hidden text-[13px] leading-relaxed text-[var(--fg-muted)] lg:block">
            {worstPicked.mistake} has already cost you <span className="font-semibold text-[var(--loss)]">{money(Math.abs(worstPicked.net))}</span> over {plural(worstPicked.trades, 'trade')}.
          </p>
        )}
        <div className="mt-5 hidden flex-col gap-2 lg:flex">
          <button type="submit" disabled={Boolean(saving)} className="btn-primary h-10 py-0">{saving === 'save' ? 'Saving…' : saveLabel}</button>
          {!trade && <button type="button" onClick={() => void save(true)} disabled={Boolean(saving)} className="btn-secondary h-10 py-0">{saving === 'another' ? 'Saving…' : 'Save and log another'}</button>}
          <button type="button" onClick={onCancel} className="btn-ghost h-9 py-0">Cancel</button>
        </div>
      </aside>
    </form>
  );
}
