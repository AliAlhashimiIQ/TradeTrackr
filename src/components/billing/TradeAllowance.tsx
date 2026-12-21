'use client';

import React, { useState } from 'react';
import { usePlan } from '@/hooks/usePlan';
import { startCheckout } from '@/lib/billingClient';

/** Free plan only: how many trades are left this month, with a way to lift the limit. */
export function TradeAllowance({ className = '' }: { className?: string }) {
  const { plan, tradeLimit, tradesThisMonth, tradesLeft, isLoading } = usePlan();
  const [busy, setBusy] = useState(false);
  if (isLoading || plan !== 'free' || tradeLimit === null || tradesLeft === null) return null;

  const used = Math.min(tradesThisMonth, tradeLimit);
  const pct = Math.round((used / tradeLimit) * 100);
  const out = tradesLeft === 0;

  return (
    <div className={`rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] px-4 py-3 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-[var(--fg-muted)]">
          {out ? (
            <span className="text-[var(--foreground)] font-medium">You&apos;ve used all {tradeLimit} trades on the Free plan this month.</span>
          ) : (
            <>
              <span className="font-medium text-[var(--foreground)] tabular-nums">{tradesLeft}</span> of {tradeLimit} free trades left this month
            </>
          )}
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            if (!(await startCheckout('pro'))) setBusy(false);
          }}
          className={out ? 'btn-primary h-8 px-3 text-[13px]' : 'text-[13px] font-medium text-brand-700 dark:text-brand-400 hover:underline'}
        >
          {busy ? 'Opening checkout…' : 'Get unlimited trades'}
        </button>
      </div>
      <div className="mt-2 h-1 w-full rounded-full bg-[var(--surface-3)] overflow-hidden" aria-hidden="true">
        <div className={`h-full rounded-full ${out ? 'bg-loss-500' : 'bg-brand-600 dark:bg-brand-500'}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
