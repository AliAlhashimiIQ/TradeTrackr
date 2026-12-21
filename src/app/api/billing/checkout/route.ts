import { NextRequest, NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { authenticateRequest } from '@/lib/apiAuth';
import { getAdminClient } from '@/lib/planServer';
import { getStripe, lineItemFor } from '@/lib/stripe';
import { getSiteUrl } from '@/lib/site';
import { isBillingInterval, isPaidPlanId, resolvePlan, TRIAL_DAYS } from '@/lib/plans';

/**
 * Starts a Stripe Checkout session for the signed-in user.
 * Body: { plan: 'pro' | 'prop', interval: 'monthly' | 'yearly' }
 * The amount is decided here from src/lib/plans.ts; nothing price-related is read from the browser.
 */
export async function POST(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if ('error' in auth && auth.error) return auth.error;
  const user = auth.user!;

  const stripe = getStripe();
  const admin = getAdminClient();
  if (!stripe || !admin) {
    console.error('[billing/checkout] Stripe or Supabase service key is not configured');
    return NextResponse.json({ error: 'Payments are not set up yet. Please try again later.' }, { status: 503 });
  }

  let body: { plan?: unknown; interval?: unknown; tier?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  // `tier: 'institutional'` is accepted from older clients and means the Prop plan.
  const requestedPlan = body.plan ?? (body.tier === 'institutional' ? 'prop' : body.tier);
  const interval = body.interval ?? 'monthly';
  if (!isPaidPlanId(requestedPlan) || !isBillingInterval(interval)) {
    return NextResponse.json({ error: 'Unknown plan' }, { status: 400 });
  }

  try {
    const { data: profile } = await admin
      .from('profiles')
      .select('stripe_customer_id, stripe_subscription_id, subscription_tier, subscription_status, email')
      .eq('id', user.id)
      .maybeSingle();

    const siteUrl = getSiteUrl();
    let customerId: string | null = profile?.stripe_customer_id ?? null;

    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email ?? profile?.email ?? undefined,
        metadata: { userId: user.id },
      });
      customerId = customer.id;
      await admin.from('profiles').update({ stripe_customer_id: customerId }).eq('id', user.id);
    }

    // Already subscribed: changing plan happens in the billing portal, so nobody pays twice.
    const currentPlan = resolvePlan(profile?.subscription_tier, profile?.subscription_status);
    if (currentPlan !== 'free' && profile?.stripe_subscription_id) {
      const portal = await stripe.billingPortal.sessions.create({
        customer: customerId,
        return_url: `${siteUrl}/settings?tab=billing`,
      });
      return NextResponse.json({ url: portal.url, portal: true });
    }

    // One free trial per customer.
    const hadSubscriptionBefore = Boolean(profile?.stripe_subscription_id);
    const subscriptionData: Stripe.Checkout.SessionCreateParams.SubscriptionData = {
      metadata: { userId: user.id, plan: requestedPlan },
      ...(TRIAL_DAYS > 0 && !hadSubscriptionBefore ? { trial_period_days: TRIAL_DAYS } : {}),
    };

    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: customerId,
      client_reference_id: user.id,
      line_items: [lineItemFor(requestedPlan, interval)],
      subscription_data: subscriptionData,
      allow_promotion_codes: true,
      billing_address_collection: 'auto',
      success_url: `${siteUrl}/settings?tab=billing&billing=success`,
      cancel_url: `${siteUrl}/settings?tab=billing&billing=canceled`,
      metadata: { userId: user.id, plan: requestedPlan, interval },
    });

    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error('[billing/checkout] Stripe error', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Could not open checkout. Please try again.' }, { status: 500 });
  }
}
