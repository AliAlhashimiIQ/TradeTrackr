'use client';

import { useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { usePlan } from '@/hooks/usePlan';
import { startCheckout } from '@/lib/billingClient';
import { PLANS, isBillingInterval, isPaidPlanId, type BillingInterval, type PaidPlanId } from '@/lib/plans';

const KEY = 'tt_checkout_intent';
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

interface Intent {
  plan: PaidPlanId;
  interval: BillingInterval;
  at: number;
}

/** Remember which paid plan a visitor picked before they had an account. */
export function saveCheckoutIntent(plan: unknown, interval: unknown) {
  if (!isPaidPlanId(plan)) return;
  const intent: Intent = { plan, interval: isBillingInterval(interval) ? interval : 'monthly', at: Date.now() };
  try {
    localStorage.setItem(KEY, JSON.stringify(intent));
  } catch {
    /* storage unavailable: the user can still upgrade from Settings */
  }
}

function takeIntent(): Intent | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    localStorage.removeItem(KEY);
    const parsed = JSON.parse(raw) as Partial<Intent>;
    if (!isPaidPlanId(parsed.plan) || !isBillingInterval(parsed.interval)) return null;
    if (typeof parsed.at !== 'number' || Date.now() - parsed.at > MAX_AGE_MS) return null;
    return parsed as Intent;
  } catch {
    return null;
  }
}

/**
 * Mounted in the signed-in app. If the user picked a paid plan on the pricing page
 * (saved before sign-up, or passed as ?checkout=pro&interval=yearly), send them to checkout once.
 */
export function CheckoutIntent() {
  const { plan, isLoading } = usePlan();
  const searchParams = useSearchParams();
  const done = useRef(false);

  useEffect(() => {
    if (done.current || isLoading) return;
    const fromUrl = searchParams?.get('checkout');
    const intent: Intent | null = isPaidPlanId(fromUrl)
      ? { plan: fromUrl, interval: isBillingInterval(searchParams?.get('interval')) ? (searchParams!.get('interval') as BillingInterval) : 'monthly', at: Date.now() }
      : takeIntent();
    if (!intent) return;
    done.current = true;
    if (plan !== 'free') return; // already paying; nothing to do
    toast(`Taking you to checkout for ${PLANS[intent.plan].name}…`);
    void startCheckout(intent.plan, intent.interval);
  }, [isLoading, plan, searchParams]);

  return null;
}
