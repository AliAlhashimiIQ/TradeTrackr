import { describe, it, expect, afterEach } from 'vitest';
import {
  PLANS,
  hasFeature,
  isBillingInterval,
  isPaidPlanId,
  planForFeature,
  resolvePlan,
  yearlySavings,
} from '@/lib/plans';
import { lineItemFor } from '@/lib/stripe';

describe('resolvePlan', () => {
  it('treats missing or unknown tiers as free', () => {
    expect(resolvePlan(null, null)).toBe('free');
    expect(resolvePlan('free', 'active')).toBe('free');
    expect(resolvePlan('enterprise', 'active')).toBe('free');
  });

  it('keeps access while active, trialing or retrying a failed payment', () => {
    expect(resolvePlan('pro', 'active')).toBe('pro');
    expect(resolvePlan('pro', 'trialing')).toBe('pro');
    expect(resolvePlan('prop', 'past_due')).toBe('prop');
  });

  it('drops to free when the subscription has ended', () => {
    expect(resolvePlan('pro', 'canceled')).toBe('free');
    expect(resolvePlan('prop', 'unpaid')).toBe('free');
    expect(resolvePlan('pro', 'incomplete_expired')).toBe('free');
  });

  it('reads the legacy institutional tier as Prop', () => {
    expect(resolvePlan('institutional', 'active')).toBe('prop');
  });
});

describe('features', () => {
  it('gives Free none of the paid features', () => {
    expect(PLANS.free.features).toHaveLength(0);
  });

  it('includes every Pro feature in Prop', () => {
    PLANS.pro.features.forEach((f) => expect(hasFeature('prop', f)).toBe(true));
  });

  it('points each feature at the cheapest plan that has it', () => {
    expect(planForFeature('import')).toBe('pro');
    expect(planForFeature('aiCoach')).toBe('prop');
    expect(planForFeature('propFirm')).toBe('prop');
  });
});

describe('prices', () => {
  it('makes yearly cheaper than twelve monthly payments', () => {
    expect(yearlySavings(PLANS.pro)).toBeGreaterThan(0);
    expect(yearlySavings(PLANS.prop)).toBeGreaterThan(0);
  });

  it('validates plan and interval input from the browser', () => {
    expect(isPaidPlanId('pro')).toBe(true);
    expect(isPaidPlanId('free')).toBe(false);
    expect(isPaidPlanId('institutional')).toBe(false);
    expect(isBillingInterval('yearly')).toBe(true);
    expect(isBillingInterval('weekly')).toBe(false);
  });
});

describe('lineItemFor', () => {
  afterEach(() => {
    delete process.env.STRIPE_PRICE_PRO_MONTHLY;
  });

  it('charges exactly the advertised price when no Stripe price is configured', () => {
    const monthly = lineItemFor('pro', 'monthly');
    expect(monthly.price_data?.unit_amount).toBe(PLANS.pro.monthly * 100);
    expect(monthly.price_data?.recurring?.interval).toBe('month');

    const yearly = lineItemFor('prop', 'yearly');
    expect(yearly.price_data?.unit_amount).toBe(PLANS.prop.yearly * 100);
    expect(yearly.price_data?.recurring?.interval).toBe('year');
  });

  it('uses a fixed Stripe price when one is configured', () => {
    process.env.STRIPE_PRICE_PRO_MONTHLY = 'price_123';
    expect(lineItemFor('pro', 'monthly')).toEqual({ price: 'price_123', quantity: 1 });
  });
});
