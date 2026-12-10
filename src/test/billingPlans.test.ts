import { describe, it, expect } from 'vitest';
import {
  PLAN_PRICING,
  formatUsd,
  getCheckoutPrice,
  getDisplayMonthlyCents,
  getMinYearlyDiscountPercent,
  getYearlySavingsCents,
} from '../lib/billingPlans';

describe('billing plan price lookup', () => {
  it('charges Pro monthly at $10 / month', () => {
    expect(getCheckoutPrice('pro', 'monthly')).toMatchObject({
      tier: 'pro',
      interval: 'monthly',
      stripeInterval: 'month',
      unitAmountCents: 1000,
      productName: 'TradeTrackr Pro Plan',
    });
  });

  it('charges Pro yearly at $96 / year', () => {
    expect(getCheckoutPrice('pro', 'yearly')).toMatchObject({
      stripeInterval: 'year',
      unitAmountCents: 9600,
    });
  });

  it('charges Prop (institutional) monthly at $30 / month', () => {
    expect(getCheckoutPrice('institutional', 'monthly')).toMatchObject({
      tier: 'institutional',
      stripeInterval: 'month',
      unitAmountCents: 3000,
      productName: 'TradeTrackr Prop Plan',
    });
  });

  it('charges Prop (institutional) yearly at $288 / year', () => {
    expect(getCheckoutPrice('institutional', 'yearly')).toMatchObject({
      stripeInterval: 'year',
      unitAmountCents: 28800,
    });
  });

  it('rejects unknown tiers and intervals instead of falling back to a default', () => {
    expect(getCheckoutPrice('free', 'monthly')).toBeNull();
    expect(getCheckoutPrice('enterprise', 'monthly')).toBeNull();
    expect(getCheckoutPrice('pro', 'weekly')).toBeNull();
    expect(getCheckoutPrice('pro', undefined)).toBeNull();
    expect(getCheckoutPrice(undefined, 'yearly')).toBeNull();
    expect(getCheckoutPrice('price_pro_monthly', 'monthly')).toBeNull();
  });

  it('uses the same numbers the pricing cards display', () => {
    for (const tier of ['pro', 'institutional'] as const) {
      const plan = PLAN_PRICING[tier];
      // The monthly card price is exactly what monthly checkout charges.
      expect(getDisplayMonthlyCents(tier, 'monthly')).toBe(getCheckoutPrice(tier, 'monthly')!.unitAmountCents);
      // The "Billed $X annually" figure is exactly what yearly checkout charges.
      expect(plan.yearlyCents).toBe(getCheckoutPrice(tier, 'yearly')!.unitAmountCents);
    }
    expect(formatUsd(getDisplayMonthlyCents('pro', 'yearly'))).toBe('8');
    expect(formatUsd(getDisplayMonthlyCents('institutional', 'yearly'))).toBe('24');
    expect(formatUsd(getYearlySavingsCents('pro'))).toBe('24');
    expect(formatUsd(getYearlySavingsCents('institutional'))).toBe('72');
    expect(getMinYearlyDiscountPercent()).toBe(20);
  });

  it('formats cents', () => {
    expect(formatUsd(1000)).toBe('10');
    expect(formatUsd(850)).toBe('8.50');
  });
});
