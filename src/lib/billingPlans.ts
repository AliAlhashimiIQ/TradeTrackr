/**
 * Single source of truth for paid plan prices.
 *
 * Used by the Settings → Billing pricing cards (display) and by
 * /api/billing/checkout (what Stripe actually charges). Change prices here only.
 *
 * Amounts are in USD cents.
 */

export type PaidTier = 'pro' | 'institutional';
export type BillingInterval = 'monthly' | 'yearly';

export interface PlanPricing {
  tier: PaidTier;
  /** Name shown in the UI and on the Stripe checkout page. */
  displayName: string;
  stripeProductName: string;
  stripeDescription: string;
  /** Charged every month on the monthly plan. */
  monthlyCents: number;
  /** Charged once a year on the yearly plan. */
  yearlyCents: number;
}

export const PLAN_PRICING: Record<PaidTier, PlanPricing> = {
  pro: {
    tier: 'pro',
    displayName: 'Pro Trader',
    stripeProductName: 'TradeTrackr Pro Plan',
    stripeDescription: 'Unlimited trade logging & Advanced Analytics',
    monthlyCents: 1000, // $10 / month
    yearlyCents: 9600, // $96 / year ($8 / month)
  },
  institutional: {
    tier: 'institutional',
    displayName: 'Prop',
    stripeProductName: 'TradeTrackr Prop Plan',
    stripeDescription: 'Unlimited access, Prop Firm Locks & AI Coach',
    monthlyCents: 3000, // $30 / month
    yearlyCents: 28800, // $288 / year ($24 / month)
  },
};

export function isPaidTier(value: unknown): value is PaidTier {
  return value === 'pro' || value === 'institutional';
}

export function isBillingInterval(value: unknown): value is BillingInterval {
  return value === 'monthly' || value === 'yearly';
}

export interface CheckoutPrice {
  tier: PaidTier;
  interval: BillingInterval;
  /** Stripe `recurring.interval`. */
  stripeInterval: 'month' | 'year';
  /** Stripe `unit_amount`, in cents. */
  unitAmountCents: number;
  productName: string;
  description: string;
}

/**
 * Resolve what Stripe should charge for a plan and billing interval.
 * Returns null for unknown input, so callers can reject it rather than guess.
 */
export function getCheckoutPrice(tier: unknown, interval: unknown): CheckoutPrice | null {
  if (!isPaidTier(tier) || !isBillingInterval(interval)) return null;
  const plan = PLAN_PRICING[tier];
  const yearly = interval === 'yearly';
  return {
    tier,
    interval,
    stripeInterval: yearly ? 'year' : 'month',
    unitAmountCents: yearly ? plan.yearlyCents : plan.monthlyCents,
    productName: plan.stripeProductName,
    description: plan.stripeDescription,
  };
}

/** Formats cents as whole dollars when possible: 1000 → "10", 850 → "8.50". */
export function formatUsd(cents: number): string {
  const dollars = cents / 100;
  return Number.isInteger(dollars) ? String(dollars) : dollars.toFixed(2);
}

/** Price per month to display for the selected interval (yearly is spread over 12 months). */
export function getDisplayMonthlyCents(tier: PaidTier, interval: BillingInterval): number {
  const plan = PLAN_PRICING[tier];
  return interval === 'yearly' ? Math.round(plan.yearlyCents / 12) : plan.monthlyCents;
}

/** How much a year of the yearly plan saves versus 12 monthly payments. */
export function getYearlySavingsCents(tier: PaidTier): number {
  const plan = PLAN_PRICING[tier];
  return plan.monthlyCents * 12 - plan.yearlyCents;
}

/** Smallest yearly discount across paid plans, as a whole percent (for the "Save X%" badge). */
export function getMinYearlyDiscountPercent(): number {
  return Math.min(
    ...Object.values(PLAN_PRICING).map((p) =>
      Math.floor(((p.monthlyCents * 12 - p.yearlyCents) / (p.monthlyCents * 12)) * 100)
    )
  );
}
