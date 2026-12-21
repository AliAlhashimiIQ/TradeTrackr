'use client';

import React from 'react';
import AuthenticatedLayout from '@/components/layout/AuthenticatedLayout';
import { usePlan } from '@/hooks/usePlan';
import { UpgradeCard } from './PlanGate';
import type { Feature } from '@/lib/plans';

interface FeatureRouteProps {
  feature: Feature;
  title: string;
  description: string;
  children: React.ReactNode;
}

/** Wraps a whole page that belongs to a paid plan. The page itself renders only when the plan allows it. */
export function FeatureRoute({ feature, title, description, children }: FeatureRouteProps) {
  const { can, isLoading } = usePlan();
  if (isLoading) {
    return (
      <AuthenticatedLayout>
        <div className="min-h-[60vh]" aria-busy="true" />
      </AuthenticatedLayout>
    );
  }
  if (can(feature)) return <>{children}</>;
  return (
    <AuthenticatedLayout>
      <div className="max-w-3xl mx-auto px-4 py-8 md:py-12">
        <h1 className="text-[28px] leading-tight font-semibold text-[var(--foreground)]">{title}</h1>
        <p className="text-sm text-[var(--fg-muted)] mt-1 mb-8">{description}</p>
        <UpgradeCard feature={feature} />
      </div>
    </AuthenticatedLayout>
  );
}
