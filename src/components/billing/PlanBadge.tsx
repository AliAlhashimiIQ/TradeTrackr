'use client';

import Link from 'next/link';
import { usePlan } from '@/hooks/usePlan';

/** Sidebar line showing the plan, with the free allowance and a way up. */
export function PlanBadge() {
  const { plan, planName, isTrialing, isPastDue, tradesLeft, isLoading } = usePlan();
  if (isLoading) return <div className="h-9" aria-hidden="true" />;

  if (plan === 'free') {
    return (
      <Link
        href="/settings?tab=billing"
        className="w-full flex items-center justify-between gap-2 h-9 px-2.5 rounded-md text-[13px] text-[var(--fg-muted)] hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)] transition-colors"
      >
        <span className="truncate">
          {tradesLeft === null ? 'Free plan' : <><span className="font-semibold tabular-nums text-[var(--foreground)]">{tradesLeft}</span> free {tradesLeft === 1 ? 'trade' : 'trades'} left</>}
        </span>
        <span className="font-medium text-brand-700 dark:text-brand-400 shrink-0">Upgrade</span>
      </Link>
    );
  }

  return (
    <Link
      href="/settings?tab=billing"
      className="w-full flex items-center justify-between gap-2 h-9 px-2.5 rounded-md text-[13px] text-[var(--fg-muted)] hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)] transition-colors"
    >
      <span className="truncate">
        <span className="font-medium text-[var(--foreground)]">{planName}</span>
        {isTrialing ? ' free trial' : ' plan'}
      </span>
      {isPastDue && <span className="text-loss-700 dark:text-loss-400 font-medium shrink-0">Payment failed</span>}
    </Link>
  );
}
