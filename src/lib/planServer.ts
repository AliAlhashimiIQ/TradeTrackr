import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { hasFeature, planForFeature, resolvePlan, PLANS, FEATURE_LABELS, type Feature, type PlanId } from './plans';

/** Service-role client. Server only: bypasses RLS, so never return its results unfiltered. */
export function getAdminClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function getUserPlan(userId: string): Promise<PlanId> {
  const admin = getAdminClient();
  if (!admin) return 'free';
  const { data } = await admin
    .from('profiles')
    .select('subscription_tier, subscription_status')
    .eq('id', userId)
    .maybeSingle();
  return resolvePlan(data?.subscription_tier, data?.subscription_status);
}

/** Returns a 402 response when the user's plan lacks the feature, otherwise null. */
export async function requireFeature(userId: string, feature: Feature): Promise<NextResponse | null> {
  const plan = await getUserPlan(userId);
  if (hasFeature(plan, feature)) return null;
  const needed = planForFeature(feature);
  return NextResponse.json(
    {
      error: `${FEATURE_LABELS[feature]} is part of the ${PLANS[needed].name} plan.`,
      code: 'upgrade_required',
      feature,
      plan: needed,
    },
    { status: 402 }
  );
}

/**
 * Limits for writes the server makes with the service role (the database triggers only
 * check writes made directly by signed-in users). Returns a 402 response when over the limit.
 */
export async function checkTradeQuota(userId: string, adding = 1): Promise<NextResponse | null> {
  const plan = await getUserPlan(userId);
  const limit = PLANS[plan].tradesPerMonth;
  if (limit === null) return null;
  const admin = getAdminClient();
  if (!admin) return null;
  const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)).toISOString();
  const { count } = await admin
    .from('trades')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('created_at', monthStart);
  if ((count ?? 0) + adding <= limit) return null;
  return NextResponse.json(
    { error: `The ${PLANS[plan].name} plan includes ${limit} trades a month. Upgrade to Pro for unlimited trades.`, code: 'upgrade_required', plan: 'pro' },
    { status: 402 }
  );
}

export async function checkAccountQuota(userId: string): Promise<NextResponse | null> {
  const plan = await getUserPlan(userId);
  const limit = PLANS[plan].accounts;
  if (limit === null) return null;
  const admin = getAdminClient();
  if (!admin) return null;
  const { count } = await admin
    .from('trading_accounts')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId);
  if ((count ?? 0) < limit) return null;
  return NextResponse.json(
    {
      error: `Your ${PLANS[plan].name} plan includes ${limit} trading account${limit === 1 ? '' : 's'}. Upgrade to add more.`,
      code: 'upgrade_required',
      plan: plan === 'free' ? 'pro' : 'prop',
    },
    { status: 402 }
  );
}
