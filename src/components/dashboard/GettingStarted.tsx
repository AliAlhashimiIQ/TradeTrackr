'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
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
        href: '/settings?tab=propfirm',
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

  const next = steps.find((s) => !s.done) ?? steps[0];

  return (
    <section aria-label="Getting started" className="panel flex flex-wrap items-center gap-x-6 gap-y-3 py-3.5 pl-5 pr-3">
      <div className="w-36 shrink-0">
        <p className="text-[13px] tabular-nums text-[var(--fg-muted)]">Setup, {doneCount} of {steps.length} done</p>
        <div className="mt-2 flex gap-1" aria-hidden="true">
          {steps.map((s) => <span key={s.id} className={`h-1 flex-1 rounded-full ${s.done ? 'bg-brand-600 dark:bg-brand-500' : 'bg-[var(--surface-3)]'}`} />)}
        </div>
      </div>
      <p className="order-last w-full min-w-0 text-sm text-[var(--fg-muted)] sm:order-none sm:w-auto sm:flex-1">
        <span className="font-semibold text-[var(--foreground)]">{next.title}.</span> {next.detail}
      </p>
      <div className="ml-auto flex items-center gap-1">
        <Link href={next.href} className="btn-secondary h-9 px-3.5 py-0 text-[13px]">{next.cta}</Link>
        <button type="button" onClick={dismiss} className="flex h-9 w-9 items-center justify-center rounded-md text-[var(--fg-subtle)] hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)]" aria-label="Hide setup steps">
          <X className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
