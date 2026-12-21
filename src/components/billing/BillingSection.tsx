'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { Panel } from '@/components/ui/Page';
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
    <div className="space-y-5">
      <Panel
        title="Plan and billing"
        action={hasBillingAccount && (
          <button type="button" onClick={manage} disabled={opening} className="btn-secondary h-9 shrink-0 py-0">{opening ? 'Opening…' : 'Manage billing'}</button>
        )}
      >
        <p className="text-sm text-[var(--fg-muted)]">
          {isLoading ? 'Loading your plan…' : `You are on the ${planName} plan${isTrialing ? ', in your free trial' : ''}.`}
          {hasBillingAccount && ' Invoices, your card and cancelling are under Manage billing.'}
        </p>
        {isPastDue && (
          <p role="alert" className="mt-2 text-sm text-[var(--loss)]">
            Your last payment didn&apos;t go through. Update your card to keep {planName}.
          </p>
        )}
      </Panel>
      <TradeAllowance />
      <PricingCards mode="app" currentPlan={isLoading ? undefined : plan} onManage={hasBillingAccount ? manage : undefined} />
    </div>
  );
}
