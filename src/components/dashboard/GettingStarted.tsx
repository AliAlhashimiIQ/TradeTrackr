'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, X } from 'lucide-react';
import type { Trade } from '@/lib/types';

const DISMISS_KEY = 'tt_getting_started_dismissed';

interface Step {
  id: string;
  title: string;
  detail: string;
  href: string;
  cta: string;
  done: boolean;
}

/**
 * First-week checklist on the dashboard. Every step is detected from real data,
 * so it ticks itself off; it disappears once all steps are done or it is dismissed.
 */
export function GettingStarted({ trades, hasPropRules }: { trades: Trade[]; hasPropRules: boolean }) {
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    try {
      setDismissed(localStorage.getItem(DISMISS_KEY) === '1');
    } catch {
      setDismissed(false);
    }
  }, []);

  const steps: Step[] = useMemo(() => {
    const tradingDays = new Set(
      trades.map((t) => (t.entry_time || t.created_at || '').slice(0, 10)).filter(Boolean)
    ).size;
    const reviewed = trades.some((t) => (t.mistakes && t.mistakes.length > 0) || Boolean(t.emotional_state));
    return [
      {
        id: 'first',
        title: 'Log your first trade',
        detail: 'By hand, or import a statement.',
        href: '/trades/new',
        cta: 'Log a trade',
        done: trades.length > 0,
      },
      {
        id: 'review',
        title: 'Tag a mistake or a mood',
        detail: 'This is what turns a trade list into a cost-of-mistakes report.',
        href: '/trades',
        cta: 'Open trades',
        done: reviewed,
      },
      {
        id: 'rules',
        title: 'Set your prop firm rules',
        detail: 'Pick your firm and account size to track drawdown and daily loss.',
        href: '/settings?tab=account',
        cta: 'Set rules',
        done: hasPropRules,
      },
      {
        id: 'habit',
        title: 'Journal 5 trading days',
        detail: `Patterns start to show after a week. ${Math.min(tradingDays, 5)} of 5 so far.`,
        href: '/trades/new',
        cta: 'Log today',
        done: tradingDays >= 5,
      },
    ];
  }, [trades, hasPropRules]);

  const doneCount = steps.filter((s) => s.done).length;
  if (dismissed || doneCount === steps.length) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* ignore */
    }
  };

  return (
    <section aria-labelledby="getting-started" className="rounded-xl border border-[var(--card-border)] bg-[var(--surface-1)] p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="getting-started" className="text-[15px] font-semibold text-[var(--foreground)]">Getting started</h2>
          <p className="text-[13px] text-[var(--fg-muted)] mt-0.5 tabular-nums">{doneCount} of {steps.length} done</p>
        </div>
        <button type="button" onClick={dismiss} className="p-1.5 -m-1.5 rounded-md text-[var(--fg-muted)] hover:text-[var(--foreground)] hover:bg-[var(--hover-bg)]" aria-label="Hide getting started">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="mt-3 h-1 w-full rounded-full bg-[var(--surface-3)] overflow-hidden" aria-hidden="true">
        <div className="h-full rounded-full bg-brand-600 dark:bg-brand-500 transition-all" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
      </div>
      <ol className="mt-4 grid gap-x-6 sm:grid-cols-2">
        {steps.map((s) => (
          <li key={s.id} className="flex items-start gap-3 py-3 border-b border-[var(--card-border)] sm:[&:nth-last-child(-n+2)]:border-b-0 last:border-b-0">
            <span
              className={`mt-0.5 w-5 h-5 shrink-0 rounded-full flex items-center justify-center ${
                s.done ? 'bg-gain-600 dark:bg-gain-500 text-white' : 'border border-[var(--card-border)]'
              }`}
              aria-hidden="true"
            >
              {s.done && <Check className="w-3 h-3" strokeWidth={3} />}
            </span>
            <div className="flex-1 min-w-0">
              <p className={`text-[14px] font-medium leading-tight ${s.done ? 'text-[var(--fg-muted)]' : 'text-[var(--foreground)]'}`}>
                {s.title}
                <span className="sr-only">{s.done ? ' (done)' : ''}</span>
              </p>
              {!s.done && <p className="text-[12px] text-[var(--fg-muted)] mt-0.5">{s.detail}</p>}
            </div>
            {!s.done && (
              <Link href={s.href} className="text-[13px] font-medium text-brand-700 dark:text-brand-400 hover:underline shrink-0">
                {s.cta}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
