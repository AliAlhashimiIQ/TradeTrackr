import Stripe from 'stripe';
import type { BillingInterval, PaidPlanId } from './plans';
import { PLANS } from './plans';

let client: Stripe | null = null;

/** Server-only Stripe client. Returns null when STRIPE_SECRET_KEY is not set. */
export function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  if (!client) client = new Stripe(key);
  return client;
}

/**
 * Line item for a plan. Uses a fixed Stripe Price when one is configured
 * (STRIPE_PRICE_PRO_MONTHLY, STRIPE_PRICE_PRO_YEARLY, STRIPE_PRICE_PROP_MONTHLY,
 * STRIPE_PRICE_PROP_YEARLY), otherwise builds the price from src/lib/plans.ts.
 * The price always comes from the server, never from the browser.
 */
export function lineItemFor(plan: PaidPlanId, interval: BillingInterval): Stripe.Checkout.SessionCreateParams.LineItem {
  const envKey = `STRIPE_PRICE_${plan.toUpperCase()}_${interval.toUpperCase()}`;
  const fixedPrice = process.env[envKey];
  if (fixedPrice) return { price: fixedPrice, quantity: 1 };

  const def = PLANS[plan];
  const dollars = interval === 'yearly' ? def.yearly : def.monthly;
  return {
    quantity: 1,
    price_data: {
      currency: 'usd',
      unit_amount: Math.round(dollars * 100),
      recurring: { interval: interval === 'yearly' ? 'year' : 'month' },
      product_data: {
        name: `TradeTrackr ${def.name}`,
        description: def.tagline,
        metadata: { plan },
      },
    },
  };
}
