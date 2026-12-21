import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { getAdminClient } from '@/lib/planServer';
import { getStripe } from '@/lib/stripe';
import { isPaidPlanId } from '@/lib/plans';

/**
 * Stripe webhook. Point Stripe at https://<your-domain>/api/billing/webhook and subscribe to:
 *   checkout.session.completed, customer.subscription.created,
 *   customer.subscription.updated, customer.subscription.deleted, invoice.payment_failed
 * This is the only place that changes a user's plan.
 */
export async function POST(req: Request) {
  const stripe = getStripe();
  const admin = getAdminClient();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !admin || !secret) {
    console.error('[billing/webhook] Stripe, webhook secret or Supabase service key is not configured');
    return NextResponse.json({ error: 'Not configured' }, { status: 500 });
  }

  const signature = req.headers.get('stripe-signature');
  if (!signature) return NextResponse.json({ error: 'Missing signature' }, { status: 400 });

  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, secret);
  } catch (err) {
    console.error('[billing/webhook] Signature verification failed', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  const customerIdOf = (c: string | Stripe.Customer | Stripe.DeletedCustomer | null): string | null =>
    !c ? null : typeof c === 'string' ? c : c.id;

  /** Copy a subscription's plan and status onto the matching profile. */
  const syncSubscription = async (sub: Stripe.Subscription, userIdHint?: string | null) => {
    const plan = sub.metadata?.plan;
    const customerId = customerIdOf(sub.customer);
    const ended = sub.status === 'canceled' || sub.status === 'incomplete_expired';
    const update = {
      stripe_subscription_id: sub.id,
      subscription_status: sub.status,
      subscription_tier: ended ? 'free' : isPaidPlanId(plan) ? plan : 'pro',
      updated_at: new Date().toISOString(),
    };
    const userId = userIdHint || sub.metadata?.userId;
    const query = admin.from('profiles').update(update);
    const { error } = userId
      ? await query.eq('id', userId)
      : await query.eq('stripe_customer_id', customerId ?? '');
    if (error) throw new Error(`profile update failed: ${error.message}`);
  };

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.metadata?.userId || session.client_reference_id;
        const customerId = customerIdOf(session.customer);
        if (userId && customerId) {
          await admin.from('profiles').update({ stripe_customer_id: customerId }).eq('id', userId);
        }
        if (session.subscription) {
          const subId = typeof session.subscription === 'string' ? session.subscription : session.subscription.id;
          const sub = await stripe.subscriptions.retrieve(subId);
          await syncSubscription(sub, userId);
        }
        break;
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        await syncSubscription(event.data.object as Stripe.Subscription);
        break;
      }
      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId = customerIdOf(invoice.customer);
        if (customerId) {
          await admin
            .from('profiles')
            .update({ subscription_status: 'past_due', updated_at: new Date().toISOString() })
            .eq('stripe_customer_id', customerId);
        }
        break;
      }
      default:
        break;
    }
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('[billing/webhook] Processing failed', event.type, error instanceof Error ? error.message : error);
    // 500 makes Stripe retry the event later.
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}
