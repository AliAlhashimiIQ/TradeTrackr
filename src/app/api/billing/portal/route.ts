import { NextRequest, NextResponse } from 'next/server';
import { authenticateRequest } from '@/lib/apiAuth';
import { getAdminClient } from '@/lib/planServer';
import { getStripe } from '@/lib/stripe';
import { getSiteUrl } from '@/lib/site';

/** Opens the Stripe customer portal: change plan, update card, download invoices, cancel. */
export async function POST(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if ('error' in auth && auth.error) return auth.error;
  const user = auth.user!;

  const stripe = getStripe();
  const admin = getAdminClient();
  if (!stripe || !admin) {
    return NextResponse.json({ error: 'Payments are not set up yet.' }, { status: 503 });
  }

  const { data: profile } = await admin
    .from('profiles')
    .select('stripe_customer_id')
    .eq('id', user.id)
    .maybeSingle();

  if (!profile?.stripe_customer_id) {
    return NextResponse.json({ error: 'No billing account yet. Choose a plan first.' }, { status: 404 });
  }

  try {
    const session = await stripe.billingPortal.sessions.create({
      customer: profile.stripe_customer_id,
      return_url: `${getSiteUrl()}/settings?tab=billing`,
    });
    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error('[billing/portal] Stripe error', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Could not open the billing portal. Please try again.' }, { status: 500 });
  }
}
