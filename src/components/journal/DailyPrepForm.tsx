'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import { Plus, X } from 'lucide-react';
import { JournalSkeleton } from '@/components/ui/SkeletonLoader';
import { PageTabs } from '@/components/ui/Page';
import { useAuth } from '@/hooks/useAuth';
import { localDay } from '@/lib/format';
import { supabase } from '@/lib/supabaseClient';

interface Rule {
  text: string;
  checked: boolean;
}

interface Entry {
  market_bias: string | null;
  confidence_rating: number | null;
  daily_goal: string;
  key_levels: string;
  economic_notes: string;
  discipline_grade: string | null;
  post_market_reflection: string;
  rules_checklist: Rule[];
  chart_url: string;
}

const DEFAULT_RULES: Rule[] = [
  { text: 'Checked the 4H and 1H trend', checked: false },
  { text: 'Checked the calendar for high-impact news', checked: false },
  { text: 'Set the most I can lose today', checked: false },
  { text: 'Every entry risks 1 to make at least 2', checked: false },
];

const BIASES = [
  { value: 'Bullish', hint: 'Looking for longs' },
  { value: 'Bearish', hint: 'Looking for shorts' },
  { value: 'Neutral', hint: 'Range, trade less' },
];

const CONFIDENCE = ['Not sure at all', 'Some doubts', 'Fairly sure', 'Sure', 'Very sure'];

const GRADES = [
  { value: 'A+', hint: 'Followed every rule' },
  { value: 'A', hint: 'Kept to the plan and the risk' },
  { value: 'B', hint: 'Good session, some hesitation' },
  { value: 'C', hint: 'Slipped on a few small rules' },
  { value: 'D', hint: 'Broke rules, impulsive entries' },
  { value: 'F', hint: 'Tilt, revenge or oversized' },
];

const blank = (): Entry => ({
  market_bias: null,
  confidence_rating: null,
  daily_goal: '',
  key_levels: '',
  economic_notes: '',
  discipline_grade: null,
  post_market_reflection: '',
  rules_checklist: DEFAULT_RULES.map((r) => ({ ...r })),
  chart_url: '',
});

const isRule = (value: unknown): value is Rule =>
  typeof value === 'object' && value !== null && typeof (value as Rule).text === 'string';

/** Accepts a database row or a draft kept on this device. */
function toEntry(row: Partial<Record<keyof Entry, unknown>>): Entry {
  const text = (value: unknown) => (typeof value === 'string' ? value : '');
  const rules = Array.isArray(row.rules_checklist) ? row.rules_checklist.filter(isRule).map((r) => ({ text: r.text, checked: Boolean(r.checked) })) : [];
  return {
    market_bias: text(row.market_bias) || null,
    confidence_rating: typeof row.confidence_rating === 'number' ? row.confidence_rating : null,
    daily_goal: text(row.daily_goal),
    key_levels: text(row.key_levels),
    economic_notes: text(row.economic_notes),
    discipline_grade: text(row.discipline_grade) || null,
    post_market_reflection: text(row.post_market_reflection),
    rules_checklist: rules.length ? rules : blank().rules_checklist,
    chart_url: text(row.chart_url),
  };
}

type Status = 'clean' | 'dirty' | 'saving' | 'device';

/** One sheet per trading day: the plan on one side, the review on the other. */
export default function DailyPrepForm({ date, hasTrades, onSaved }: { date: string; hasTrades: boolean; onSaved?: () => void }) {
  const { user } = useAuth();
  const userId = user?.id;
  const draftKey = `journal_${userId}_${date}`;
  const [entry, setEntry] = useState<Entry>(blank);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<Status>('clean');
  const [side, setSide] = useState<'plan' | 'review'>(() => (date < localDay(Date.now()) ? 'review' : 'plan'));
  const [newRule, setNewRule] = useState('');

  useEffect(() => {
    if (!userId) return;
    let current = true;
    (async () => {
      const { data, error } = await supabase.from('daily_journals').select('*').eq('user_id', userId).eq('date', date).maybeSingle();
      if (!current) return;
      if (error) {
        console.error('Journal: could not load entry', error);
        toast.error('Could not load this entry. Check your connection.');
      }
      // A draft exists only when an earlier save did not reach the account
      let draft: Entry | null = null;
      try {
        const stored = localStorage.getItem(draftKey);
        draft = stored ? toEntry(JSON.parse(stored)) : null;
      } catch {
        draft = null;
      }
      setEntry(draft ?? (data ? toEntry(data) : blank()));
      setStatus(draft ? 'device' : 'clean');
      setLoading(false);
    })();
    return () => { current = false; };
  }, [userId, date, draftKey]);

  const change = useCallback((part: Partial<Entry>) => {
    setEntry((e) => ({ ...e, ...part }));
    setStatus('dirty');
  }, []);

  const done = useMemo(() => entry.rules_checklist.filter((r) => r.checked).length, [entry.rules_checklist]);

  const addRule = () => {
    const text = newRule.trim();
    if (!text) return;
    change({ rules_checklist: [...entry.rules_checklist, { text, checked: false }] });
    setNewRule('');
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    setStatus('saving');
    const { error } = await supabase.from('daily_journals').upsert(
      { ...entry, rules_checklist: entry.rules_checklist.map((r) => ({ ...r })), user_id: userId, date, updated_at: new Date().toISOString() },
      { onConflict: 'user_id,date' },
    );
    if (error) {
      console.error('Journal: could not save entry', error);
      try { localStorage.setItem(draftKey, JSON.stringify(entry)); } catch { /* storage full or blocked */ }
      setStatus('device');
      toast.error('Not saved to your account. Your text is kept on this device, so try again in a moment.');
      return;
    }
    try { localStorage.removeItem(draftKey); } catch { /* ignore */ }
    setStatus('clean');
    toast.success('Journal saved');
    onSaved?.();
  };

  if (loading) return <JournalSkeleton />;

  return (
    <form onSubmit={save} className="panel">
      <div className="px-5 pt-4">
        <PageTabs label="Journal side" value={side} onChange={setSide} options={[{ value: 'plan', label: 'Before the open' }, { value: 'review', label: 'After the close' }]} />
      </div>

      {side === 'plan' ? (
        <div>
          <Row label="Market bias" hint="What you expect, before price tells you.">
            <Choices label="Market bias" options={BIASES} value={entry.market_bias} onChange={(market_bias) => change({ market_bias })} />
          </Row>
          <Row label="How sure are you?" hint={entry.confidence_rating ? CONFIDENCE[entry.confidence_rating - 1] : 'From 1 to 5.'}>
            <div role="radiogroup" aria-label="How sure are you, from 1 to 5" className="flex gap-1.5">
              {CONFIDENCE.map((label, i) => (
                <button key={label} type="button" role="radio" aria-checked={entry.confidence_rating === i + 1} aria-label={`${i + 1}, ${label}`} onClick={() => change({ confidence_rating: i + 1 })} className={`chip h-10 w-11 justify-center px-0 tabular-nums ${entry.confidence_rating === i + 1 ? 'chip-on' : ''}`}>
                  {i + 1}
                </button>
              ))}
            </div>
          </Row>
          <Row label="Plan for the day" hint="Setups you will take, risk per trade, when you stop." htmlFor="j-goal">
            <textarea id="j-goal" className="input leading-relaxed" rows={4} value={entry.daily_goal} onChange={(e) => change({ daily_goal: e.target.value })} placeholder="Two trades at most. London breakout only. Done for the day after one loss." />
          </Row>
          <Row label="Key levels" hint="Highs, lows, and where your idea is wrong." htmlFor="j-levels">
            <textarea id="j-levels" className="input leading-relaxed" rows={3} value={entry.key_levels} onChange={(e) => change({ key_levels: e.target.value })} placeholder="EURUSD 1.0850 yesterday's high, 1.0790 Asia low" />
          </Row>
          <Row label="News" hint="Anything that can move price today." htmlFor="j-news">
            <textarea id="j-news" className="input leading-relaxed" rows={2} value={entry.economic_notes} onChange={(e) => change({ economic_notes: e.target.value })} placeholder="CPI at 8:30, FOMC at 14:00" />
          </Row>
          <Row label="Checklist" hint={`${done} of ${entry.rules_checklist.length} done.`}>
            <ul className="-mt-1.5">
              {entry.rules_checklist.map((rule, i) => (
                <li key={`${i}-${rule.text}`} className="group flex items-center gap-1">
                  <label className="flex min-h-[40px] min-w-0 flex-1 cursor-pointer items-center gap-3 text-sm text-[var(--foreground)]">
                    <input type="checkbox" checked={rule.checked} onChange={() => change({ rules_checklist: entry.rules_checklist.map((r, n) => (n === i ? { ...r, checked: !r.checked } : r)) })} className="h-4 w-4 shrink-0 rounded" />
                    <span className={rule.checked ? 'text-[var(--fg-subtle)]' : ''}>{rule.text}</span>
                  </label>
                  <button type="button" onClick={() => change({ rules_checklist: entry.rules_checklist.filter((_, n) => n !== i) })} aria-label={`Remove "${rule.text}"`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[var(--fg-subtle)] hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)] focus-visible:opacity-100 lg:opacity-0 lg:group-hover:opacity-100">
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex gap-2">
              <input className="input h-9 py-0" value={newRule} onChange={(e) => setNewRule(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addRule(); } }} placeholder="Add your own rule" aria-label="Add your own rule" />
              <button type="button" onClick={addRule} disabled={!newRule.trim()} className="btn-secondary h-9 shrink-0 px-3 py-0 text-[13px]"><Plus className="h-4 w-4" />Add</button>
            </div>
          </Row>
        </div>
      ) : (
        <div>
          <Row label="Grade your discipline" hint={entry.discipline_grade ? GRADES.find((g) => g.value === entry.discipline_grade)?.hint : hasTrades ? 'Grade how you traded, not what you made.' : 'Staying out counts too.'}>
            <div role="radiogroup" aria-label="Discipline grade" className="flex flex-wrap gap-1.5">
              {GRADES.map((g) => (
                <button key={g.value} type="button" role="radio" aria-checked={entry.discipline_grade === g.value} aria-label={`${g.value}, ${g.hint}`} title={g.hint} onClick={() => change({ discipline_grade: g.value })} className={`chip h-10 w-11 justify-center px-0 font-semibold ${entry.discipline_grade === g.value ? 'chip-on' : ''}`}>
                  {g.value}
                </button>
              ))}
            </div>
          </Row>
          <Row label="What happened" hint="Did you follow the plan? How did you feel? What changes tomorrow?" htmlFor="j-review">
            <textarea id="j-review" className="input leading-relaxed" rows={9} value={entry.post_market_reflection} onChange={(e) => change({ post_market_reflection: e.target.value })} placeholder="Took the first setup as planned. Moved my stop on the second one because I did not want to be wrong. Tomorrow the stop stays where I put it." />
          </Row>
          <Row label="Chart link" hint="Optional. A TradingView snapshot, for example." htmlFor="j-chart">
            <input id="j-chart" type="url" inputMode="url" className="input" value={entry.chart_url} onChange={(e) => change({ chart_url: e.target.value })} placeholder="https://www.tradingview.com/x/..." />
          </Row>
        </div>
      )}

      <div className="sticky bottom-0 flex items-center justify-between gap-4 rounded-b-[10px] border-t border-[var(--hairline)] bg-[var(--card-bg)] px-5 py-3.5">
        <p className="text-[13px] text-[var(--fg-subtle)]" role="status">
          {status === 'dirty' && 'Unsaved changes'}
          {status === 'device' && <span className="text-amber-700 dark:text-amber-400">Only on this device. Save to keep it in your account.</span>}
        </p>
        <button type="submit" disabled={status === 'saving' || status === 'clean'} className="btn-primary h-10 shrink-0 px-5 py-0">{status === 'saving' ? 'Saving…' : status === 'clean' ? 'Saved' : 'Save journal'}</button>
      </div>
    </form>
  );
}

function Row({ label, hint, htmlFor, children }: { label: string; hint?: React.ReactNode; htmlFor?: string; children: React.ReactNode }) {
  const Label = htmlFor ? 'label' : 'p';
  return (
    <div className="grid gap-x-8 gap-y-3 border-b border-[var(--hairline)] px-5 py-5 last:border-b-0 md:grid-cols-[180px_minmax(0,1fr)]">
      <div>
        <Label {...(htmlFor ? { htmlFor } : {})} className="block text-sm font-semibold text-[var(--foreground)]">{label}</Label>
        {hint && <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--fg-subtle)]">{hint}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function Choices({ label, options, value, onChange }: { label: string; options: { value: string; hint: string }[]; value: string | null; onChange: (value: string) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-1.5 sm:grid-cols-3">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)} className={`chip !h-auto flex-col !items-start !gap-0.5 px-3.5 py-2.5 text-left ${value === o.value ? 'chip-on' : ''}`}>
          <span className="text-sm font-semibold text-[var(--foreground)]">{o.value}</span>
          <span className="text-xs font-normal text-[var(--fg-subtle)]">{o.hint}</span>
        </button>
      ))}
    </div>
  );
}
