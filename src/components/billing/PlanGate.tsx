'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import ProductShot from '@/components/marketing/ProductShot';
import { SHOTS } from '@/components/marketing/shots';
import { usePlan } from '@/hooks/usePlan';
import { startCheckout } from '@/lib/billingClient';
import { FEATURE_LABELS, PLANS, TRIAL_DAYS, planForFeature, type Feature } from '@/lib/plans';

const FEATURE_PITCH: Record<Feature, string> = {
  import: 'Bring in a full MT4 or MT5 statement or a CSV in one go, instead of typing trades by hand.',
  brokerSync: 'Keep your broker account in sync so new trades show up without importing.',
  advancedStats: 'See risk-adjusted returns, drawdown depth and export your full history.',
  propFirm: 'Track your challenge against the firm’s drawdown and daily loss rules, and get warned before you breach.',
  whatIf: 'See your equity curve with the rule-breaking trades taken out, and what those habits cost you.',
  aiCoach: 'Get a plain-language read on your patterns: when you overtrade, which setups pay and which habits cost money.',
  backtesting: 'Replay past sessions one candle at a time and practise your setups without risking an account.',
};

/** What the page looks like on the plan, for features that have a screen of their own. */
const FEATURE_SHOT: Partial<Record<Feature, (typeof SHOTS)[keyof typeof SHOTS]>> = {
  propFirm: SHOTS.prop,
  whatIf: SHOTS.whatif,
  backtesting: SHOTS.replay,
};

interface PlanGateProps {
  feature: Feature;
  children: React.ReactNode;
  /** compact: a one-line notice instead of a card */
  variant?: 'card' | 'compact';
  className?: string;
}

/** Shows children when the user's plan includes the feature, otherwise an upgrade card. */
export function PlanGate({ feature, children, variant = 'card', className = '' }: PlanGateProps) {
  const { can, isLoading } = usePlan();
  if (isLoading) return <div className={`min-h-[120px] ${className}`} aria-busy="true" />;
  if (can(feature)) return <>{children}</>;
  return <UpgradeCard feature={feature} variant={variant} className={className} />;
}

export function UpgradeCard({ feature, variant = 'card', className = '' }: Omit<PlanGateProps, 'children'>) {
  const needed = PLANS[planForFeature(feature)];
  const shot = FEATURE_SHOT[feature];
  const [busy, setBusy] = useState(false);

  const onUpgrade = async () => {
    setBusy(true);
    const ok = await startCheckout(needed.id === 'free' ? 'pro' : needed.id);
    if (!ok) setBusy(false);
  };

  if (variant === 'compact') {
    return (
      <div className={`flex flex-wrap items-center justify-between gap-3 panel px-4 py-3 ${className}`}>
        <p className="flex items-center gap-2 text-[13px] text-[var(--fg-muted)]">
          <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            <span className="font-medium text-[var(--foreground)]">{FEATURE_LABELS[feature]}</span> is part of {needed.name}.
          </span>
        </p>
        <button type="button" onClick={onUpgrade} disabled={busy} className="btn-primary h-8 px-3 text-[13px]">
          {busy ? 'Opening checkout…' : `Try ${needed.name} free`}
        </button>
      </div>
    );
  }

  return (
    <div className={`panel p-6 sm:p-8 ${className}`}>
      <div className="max-w-lg">
        <p className="flex items-center gap-2 text-[13px] font-medium text-[var(--fg-muted)]">
          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
          {needed.name} plan
        </p>
        <h3 className="mt-2 text-lg font-semibold tracking-tight text-[var(--foreground)]">{FEATURE_LABELS[feature]}</h3>
        <p className="mt-2 text-[14px] leading-relaxed text-[var(--fg-muted)]">{FEATURE_PITCH[feature]}</p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="button" onClick={onUpgrade} disabled={busy} className="btn-primary h-10 px-4">
            {busy ? 'Opening checkout…' : TRIAL_DAYS > 0 ? `Start ${TRIAL_DAYS}-day free trial` : `Upgrade to ${needed.name}`}
          </button>
          <Link href="/settings?tab=billing" className="text-[13px] font-medium text-[var(--fg-muted)] hover:text-[var(--foreground)]">
            Compare plans
          </Link>
        </div>
        <p className="mt-3 text-[12px] text-[var(--fg-muted)]">
          ${needed.monthly} a month after the trial. Cancel any time before it ends and you pay nothing.
        </p>
      </div>
      {shot && (
        <figure className="mt-8 border-t border-[var(--hairline)] pt-6">
          <figcaption className="mb-4 text-[13px] text-[var(--fg-subtle)]">What it looks like, with example trades</figcaption>
          <div className="max-w-[960px] overflow-hidden rounded-[10px] border border-[var(--card-border)]">
            <ProductShot {...shot} />
          </div>
        </figure>
      )}
    </div>
  );
}
