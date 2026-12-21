'use client';

import useSWR from 'swr';
import { useAuth } from './useAuth';
import { supabase } from '@/lib/supabaseClient';
import { hasFeature, resolvePlan, PLANS, type Feature, type PlanId } from '@/lib/plans';

interface PlanState {
  plan: PlanId;
  status: string | null;
  hasBillingAccount: boolean;
  tradesThisMonth: number;
}

async function fetchPlan(userId: string): Promise<PlanState> {
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const [{ data: profile }, { count }] = await Promise.all([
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

  return {
    plan: resolvePlan(profile?.subscription_tier, profile?.subscription_status),
    status: profile?.subscription_status ?? null,
    hasBillingAccount: Boolean(profile?.stripe_customer_id),
    tradesThisMonth: count ?? 0,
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

  return {
    plan,
    planName: def.name,
    status: data?.status ?? null,
    isTrialing: data?.status === 'trialing',
    isPastDue: data?.status === 'past_due',
    hasBillingAccount: data?.hasBillingAccount ?? false,
    tradesThisMonth: data?.tradesThisMonth ?? 0,
    tradeLimit,
    tradesLeft: tradeLimit === null ? null : Math.max(0, tradeLimit - (data?.tradesThisMonth ?? 0)),
    can: (feature: Feature) => hasFeature(plan, feature),
    isLoading: Boolean(user?.id) && isLoading && !data,
    error,
    refresh: mutate,
  };
}
