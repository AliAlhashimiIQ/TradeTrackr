'use client';

import toast from 'react-hot-toast';
import { supabase } from './supabaseClient';
import type { BillingInterval, PaidPlanId } from './plans';

async function authHeaders(): Promise<Record<string, string>> {
  const { data: { session } } = await supabase.auth.getSession();
  return {
    'Content-Type': 'application/json',
    ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
  };
}

async function openBillingUrl(endpoint: string, body?: Record<string, string>): Promise<boolean> {
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: await authHeaders(),
      body: body ? JSON.stringify(body) : undefined,
    });
    const data: { url?: string; error?: string } = await res.json().catch(() => ({}));
    if (!res.ok || !data.url) throw new Error(data.error || 'Something went wrong. Please try again.');
    window.location.href = data.url;
    return true;
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Something went wrong. Please try again.');
    return false;
  }
}

/** Sends the signed-in user to Stripe Checkout for a plan. */
export function startCheckout(plan: PaidPlanId, interval: BillingInterval = 'monthly'): Promise<boolean> {
  return openBillingUrl('/api/billing/checkout', { plan, interval });
}

/** Opens the Stripe customer portal (change plan, card, invoices, cancel). */
export function openBillingPortal(): Promise<boolean> {
  return openBillingUrl('/api/billing/portal');
}

/** True when a Supabase/PostgREST error came from a plan limit in the database. */
export function isPlanLimitError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const e = error as { hint?: string; message?: string };
  return e.hint === 'upgrade_required' || /Upgrade to/i.test(e.message ?? '');
}
