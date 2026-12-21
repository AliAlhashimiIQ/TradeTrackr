'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { PLANS, TRIAL_DAYS, monthlyEquivalent, yearlySavings, type BillingInterval, type PlanId } from '@/lib/plans';
import { startCheckout } from '@/lib/billingClient';

interface PricingCardsProps {
  /** public: buttons go to sign-up. app: buttons open Stripe Checkout for the signed-in user. */
  mode: 'public' | 'app';
  currentPlan?: PlanId;
  /** In app mode, a paid customer changes plan in the Stripe portal instead. */
  onManage?: () => void;
}

const ORDER: PlanId[] = ['free', 'pro', 'prop'];

function formatPrice(n: number): string {
  return Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`;
}

export function IntervalToggle({ value, onChange }: { value: BillingInterval; onChange: (v: BillingInterval) => void }) {
  const best = Math.max(yearlySavings(PLANS.pro), yearlySavings(PLANS.prop));
  return (
    <div role="radiogroup" aria-label="Billing period" className="inline-flex rounded-lg border border-[var(--card-border)] bg-[var(--surface-2)] p-1 text-[13px]">
      {(['monthly', 'yearly'] as const).map(v => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={`h-8 px-3 rounded-md font-medium transition-colors ${
            value === v
              ? 'bg-[var(--card-bg)] text-[var(--foreground)] shadow-sm border border-[var(--card-border)]'
              : 'text-[var(--fg-muted)] hover:text-[var(--foreground)] border border-transparent'
          }`}
        >
          {v === 'monthly' ? 'Monthly' : `Yearly${best > 0 ? ' · 2 months free' : ''}`}
        </button>
      ))}
    </div>
  );
}

export function PricingCards({ mode, currentPlan, onManage }: PricingCardsProps) {
  const [interval, setInterval] = useState<BillingInterval>('monthly');
  // Inside the app the cards sit in a narrow panel, so each plan becomes one row.
  const rows = mode === 'app';
  const [busy, setBusy] = useState<PlanId | null>(null);

  const choose = async (plan: PlanId) => {
    if (plan === 'free') return;
    setBusy(plan);
    const ok = await startCheckout(plan, interval);
    if (!ok) setBusy(null);
  };

  return (
    <div>
      <div className="flex justify-center mb-8">
        <IntervalToggle value={interval} onChange={setInterval} />
      </div>
      <div className={rows ? 'grid grid-cols-1 gap-3' : 'grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch'}>
        {ORDER.map(id => {
          const p = PLANS[id];
          const featured = id === 'prop';
          const isCurrent = currentPlan === id;
          const price = id === 'free' ? 0 : interval === 'yearly' ? monthlyEquivalent(p) : p.monthly;
          const signupHref = id === 'free' ? '/signup' : `/signup?plan=${id}&interval=${interval}`;

          let action: React.ReactNode;
          if (mode === 'public') {
            action = (
              <Link href={signupHref} className={`${featured ? 'btn-primary' : 'btn-secondary'} w-full h-11 justify-center`}>
                {id === 'free' ? 'Start free' : TRIAL_DAYS > 0 ? `Start ${TRIAL_DAYS}-day free trial` : `Get ${p.name}`}
              </Link>
            );
          } else if (isCurrent) {
            action = (
              <button type="button" disabled className="btn-secondary w-full h-11 justify-center opacity-70 cursor-default">
                Your current plan
              </button>
            );
          } else if (id === 'free') {
            action = currentPlan && currentPlan !== 'free' && onManage ? (
              <button type="button" onClick={onManage} className="btn-secondary w-full h-11 justify-center">
                Switch to Free
              </button>
            ) : null;
          } else if (currentPlan && currentPlan !== 'free' && onManage) {
            action = (
              <button type="button" onClick={onManage} className={`${featured ? 'btn-primary' : 'btn-secondary'} w-full h-11 justify-center`}>
                Switch to {p.name}
              </button>
            );
          } else {
            action = (
              <button
                type="button"
                onClick={() => choose(id)}
                disabled={busy !== null}
                className={`${featured ? 'btn-primary' : 'btn-secondary'} w-full h-11 justify-center`}
              >
                {busy === id ? 'Opening checkout…' : TRIAL_DAYS > 0 ? `Start ${TRIAL_DAYS}-day free trial` : `Upgrade to ${p.name}`}
              </button>
            );
          }

          return (
            <div
              key={id}
              className={`relative rounded-xl border bg-[var(--card-bg)] ${rows ? 'p-5 grid gap-4 md:grid-cols-[200px_1fr_auto] md:gap-8 md:items-center' : 'flex flex-col p-6'} ${
                featured ? 'border-brand-600 dark:border-brand-500 ring-1 ring-brand-600/20' : 'border-[var(--card-border)]'
              }`}
            >
              {featured && (
                <span className="absolute -top-3 left-6 rounded-full bg-brand-600 px-2.5 py-0.5 text-[12px] font-medium text-white">
                  For prop firm accounts
                </span>
              )}
              <div>
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-[15px] font-semibold text-[var(--foreground)]">{p.name}</h3>
                {isCurrent && <span className="text-[12px] font-medium text-gain-700 dark:text-gain-400">Current plan</span>}
              </div>
              <p className="mt-0.5 text-[13px] text-[var(--fg-muted)]">{p.tagline}</p>

              <div className={`${rows ? 'mt-3' : 'mt-6'} flex items-baseline gap-1.5`}>
                <span className="text-4xl font-semibold tabular-nums tracking-tight text-[var(--foreground)]">{formatPrice(price)}</span>
                <span className="text-[13px] text-[var(--fg-muted)]">/ month</span>
              </div>
              <p className={`mt-1 text-[12px] text-[var(--fg-muted)] ${rows ? '' : 'h-5'}`}>
                {id === 'free'
                  ? 'Free forever'
                  : interval === 'yearly'
                  ? `${formatPrice(p.yearly)} billed yearly, save ${formatPrice(yearlySavings(p))}`
                  : `Billed monthly · ${formatPrice(p.yearly)} if paid yearly`}
              </p>

              </div>
              <ul className={rows ? 'space-y-1.5 text-[13px] text-[var(--fg-muted)]' : 'mt-6 mb-8 space-y-2.5 text-[14px] text-[var(--fg-muted)] flex-1'}>
                {p.highlights.map(h => (
                  <li key={h} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 mt-0.5 shrink-0 text-brand-600 dark:text-brand-400" strokeWidth={2} aria-hidden="true" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
              {rows ? <div className="md:w-48">{action}</div> : action}
            </div>
          );
        })}
      </div>
      <p className="mt-6 text-center text-[13px] text-[var(--fg-muted)]">
        {TRIAL_DAYS > 0 ? `Paid plans start with a ${TRIAL_DAYS}-day free trial. ` : ''}
        Cancel any time from Settings. Payments are handled by Stripe; we never see your card number.
      </p>
    </div>
  );
}
