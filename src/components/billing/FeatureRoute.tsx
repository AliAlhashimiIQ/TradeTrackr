'use client';

import React from 'react';
import AuthenticatedLayout from '@/components/layout/AuthenticatedLayout';
import { PageHeader, PageShell } from '@/components/ui/Page';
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
      <PageShell>
        <PageHeader title={title} description={description} />
        <UpgradeCard feature={feature} />
      </PageShell>
    </AuthenticatedLayout>
  );
}
