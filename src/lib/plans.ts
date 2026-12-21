/**
 * Plans, prices and limits: the single source of truth.
 *
 * Every price a customer sees (landing page, /pricing, Settings → Billing) and every
 * price Stripe charges is read from here, so the two can never disagree.
 * To change a price, change it here (and, if you use fixed Stripe Price IDs, create
 * the matching price in Stripe and set the STRIPE_PRICE_* env variables).
 */

export type PlanId = 'free' | 'pro' | 'prop';
export type PaidPlanId = Exclude<PlanId, 'free'>;
export type BillingInterval = 'monthly' | 'yearly';

export type Feature =
  | 'import'          // MT4/MT5 statement and CSV import
  | 'brokerSync'      // live broker account sync
  | 'advancedStats'   // Sharpe, Sortino, drawdown, export
  | 'propFirm'        // prop firm rule tracking and daily loss locks
  | 'whatIf'          // results without mistakes
  | 'aiCoach'         // AI pattern and psychology coach
  | 'backtesting';    // replay and backtesting sessions

export interface PlanDef {
  id: PlanId;
  name: string;
  tagline: string;
  /** Price in whole US dollars per month when billed monthly. */
  monthly: number;
  /** Price in whole US dollars per year when billed yearly. */
  yearly: number;
  /** Manual trades per calendar month. null = unlimited. */
  tradesPerMonth: number | null;
  /** Trading accounts. null = unlimited. */
  accounts: number | null;
  features: Feature[];
  /** Bullet points shown on pricing cards. */
  highlights: string[];
}

export const TRIAL_DAYS = 7;

export const PLANS: Record<PlanId, PlanDef> = {
  free: {
    id: 'free',
    name: 'Free',
    tagline: 'To try the journal',
    monthly: 0,
    yearly: 0,
    tradesPerMonth: 25,
    accounts: 1,
    features: [],
    highlights: [
      '25 trades a month',
      'P&L calendar and core stats',
      'Journal, tags and mistakes',
      '1 trading account',
    ],
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    tagline: 'For traders who log every trade',
    monthly: 10,
    yearly: 96,
    tradesPerMonth: null,
    accounts: 3,
    features: ['import', 'brokerSync', 'advancedStats'],
    highlights: [
      'Unlimited trades',
      'MT4, MT5 and CSV import',
      'Sharpe, Sortino and drawdown stats',
      'Up to 3 trading accounts',
    ],
  },
  prop: {
    id: 'prop',
    name: 'Prop',
    tagline: 'For funded and challenge accounts',
    monthly: 30,
    yearly: 288,
    tradesPerMonth: null,
    accounts: null,
    features: ['import', 'brokerSync', 'advancedStats', 'propFirm', 'whatIf', 'aiCoach', 'backtesting'],
    highlights: [
      'Everything in Pro',
      'Prop firm drawdown and daily loss locks',
      'What-if: your results without mistakes',
      'AI coach for patterns and psychology',
      'Unlimited trading accounts',
      'Early access to chart replay',
    ],
  },
};

export const PAID_PLANS: PaidPlanId[] = ['pro', 'prop'];

/** The cheapest plan that includes a feature. */
export function planForFeature(feature: Feature): PaidPlanId {
  return PLANS.pro.features.includes(feature) ? 'pro' : 'prop';
}

export const FEATURE_LABELS: Record<Feature, string> = {
  import: 'Statement and CSV import',
  brokerSync: 'Broker sync',
  advancedStats: 'Advanced stats and export',
  propFirm: 'Prop firm rule tracking',
  whatIf: 'What-if analysis',
  aiCoach: 'AI coach',
  backtesting: 'Chart replay (early access)',
};

/** Stripe statuses that still give access to the paid plan. past_due keeps access while Stripe retries the card. */
const ACCESS_STATUSES = new Set(['active', 'trialing', 'past_due']);

/**
 * Work out the effective plan from the profile columns the Stripe webhook maintains.
 * Accepts the legacy 'institutional' value as the Prop plan.
 */
export function resolvePlan(tier: string | null | undefined, status: string | null | undefined): PlanId {
  const normalized = tier === 'institutional' ? 'prop' : tier;
  if (normalized !== 'pro' && normalized !== 'prop') return 'free';
  if (status && !ACCESS_STATUSES.has(status)) return 'free';
  return normalized;
}

export function hasFeature(plan: PlanId, feature: Feature): boolean {
  return PLANS[plan].features.includes(feature);
}

export function isPaidPlanId(value: unknown): value is PaidPlanId {
  return value === 'pro' || value === 'prop';
}

export function isBillingInterval(value: unknown): value is BillingInterval {
  return value === 'monthly' || value === 'yearly';
}

/** Monthly equivalent of the yearly price, for display. */
export function monthlyEquivalent(plan: PlanDef): number {
  return Math.round((plan.yearly / 12) * 100) / 100;
}

export function yearlySavings(plan: PlanDef): number {
  return plan.monthly * 12 - plan.yearly;
}
