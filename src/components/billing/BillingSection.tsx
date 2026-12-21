'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { usePlan } from '@/hooks/usePlan';
import { openBillingPortal } from '@/lib/billingClient';
import { PricingCards } from './PricingCards';
import { TradeAllowance } from './TradeAllowance';

export function BillingSection() {
  const { plan, planName, isTrialing, isPastDue, hasBillingAccount, isLoading, refresh } = usePlan();
  const searchParams = useSearchParams();
  const [opening, setOpening] = useState(false);
  const announced = useRef(false);

  // Coming back from Stripe Checkout.
  useEffect(() => {
    if (announced.current) return;
    const result = searchParams?.get('billing');
    if (result === 'success') {
      announced.current = true;
      toast.success('Thanks! Your plan is being activated. This can take a few seconds.', { duration: 6000 });
      // The webhook updates the plan; check again a few times.
      const timers = [1500, 4000, 9000].map(ms => setTimeout(() => refresh(), ms));
      return () => timers.forEach(clearTimeout);
    }
    if (result === 'canceled') {
      announced.current = true;
      toast('Checkout canceled. You have not been charged.');
    }
  }, [searchParams, refresh]);

  const manage = async () => {
    setOpening(true);
    if (!(await openBillingPortal())) setOpening(false);
  };

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 mb-8 border-b border-[var(--card-border)]">
        <div>
          <h2 className="text-xl font-semibold text-[var(--foreground)]">Plan and billing</h2>
          <p className="text-sm text-[var(--fg-muted)] mt-1">
            {isLoading
              ? 'Loading your plan…'
              : plan === 'free'
              ? 'You are on the Free plan.'
              : `You are on the ${planName} plan${isTrialing ? ', in your free trial' : ''}.`}
          </p>
          {isPastDue && (
            <p className="mt-2 text-sm text-loss-700 dark:text-loss-400">
              Your last payment didn&apos;t go through. Update your card to keep {planName}.
            </p>
          )}
        </div>
        {hasBillingAccount && (
          <button type="button" onClick={manage} disabled={opening} className="btn-secondary h-10 px-4 shrink-0">
            {opening ? 'Opening…' : 'Manage billing'}
          </button>
        )}
      </div>

      <TradeAllowance className="mb-8" />

      <PricingCards mode="app" currentPlan={isLoading ? undefined : plan} onManage={hasBillingAccount ? manage : undefined} />

      {hasBillingAccount && (
        <p className="mt-4 text-center text-[13px] text-[var(--fg-muted)]">
          Invoices, card details and cancellation are under Manage billing.
        </p>
      )}
    </div>
  );
}
