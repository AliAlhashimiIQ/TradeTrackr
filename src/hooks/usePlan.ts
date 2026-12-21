'use client';

import useSWR from 'swr';
import { useAuth } from './useAuth';
import { supabase } from '@/lib/supabaseClient';
import { hasFeature, resolvePlan, PLANS, type Feature, type PlanId } from '@/lib/plans';

interface PlanState {
  plan: PlanId;
  status: string | null;
  hasBillingAccount: boolean;
  /** null when the count could not be read: show no allowance rather than a wrong one. */
  tradesThisMonth: number | null;
}

async function fetchPlan(userId: string): Promise<PlanState> {
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const [{ data: profile, error: profileError }, { count, error: countError }] = await Promise.all([
    supabase
      .from('profiles')
      .select('subscription_tier, subscription_status, stripe_customer_id')
      .eq('id', userId)
      .maybeSingle(),
    supabase
      .from('trades')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gte('created_at', monthStart.toISOString()),
  ]);

  // Throw so SWR keeps the last good value and retries, instead of showing a paying user as Free.
  if (profileError) throw profileError;

  return {
    plan: resolvePlan(profile?.subscription_tier, profile?.subscription_status),
    status: profile?.subscription_status ?? null,
    hasBillingAccount: Boolean(profile?.stripe_customer_id),
    tradesThisMonth: countError ? null : count ?? 0,
  };
}

/** The signed-in user's plan, read from the columns only the Stripe webhook can change. */
export function usePlan() {
  const { user } = useAuth();
  const { data, error, isLoading, mutate } = useSWR(
    user?.id ? ['plan', user.id] : null,
    ([, id]: [string, string]) => fetchPlan(id),
    { revalidateOnFocus: true, dedupingInterval: 30_000 }
  );

  const plan: PlanId = data?.plan ?? 'free';
  const def = PLANS[plan];
  const tradeLimit = def.tradesPerMonth;
  const used = data?.tradesThisMonth ?? null;

  return {
    plan,
    planName: def.name,
    status: data?.status ?? null,
    isTrialing: data?.status === 'trialing',
    isPastDue: data?.status === 'past_due',
    hasBillingAccount: data?.hasBillingAccount ?? false,
    tradesThisMonth: used ?? 0,
    tradeLimit,
    tradesLeft: tradeLimit === null || used === null ? null : Math.max(0, tradeLimit - used),
    can: (feature: Feature) => hasFeature(plan, feature),
    isLoading: Boolean(user?.id) && isLoading && !data,
    error,
    refresh: mutate,
  };
}
