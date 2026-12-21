'use client';

import React, { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { BillingSection } from '@/components/billing/BillingSection';
import { PlanGate } from '@/components/billing/PlanGate';
import AuthenticatedLayout from '@/components/layout/AuthenticatedLayout';
import DataPanel from '@/components/settings/DataPanel';
import PreferencesPanel from '@/components/settings/PreferencesPanel';
import ProfilePanel from '@/components/settings/ProfilePanel';
import PropFirmPanel from '@/components/settings/PropFirmPanel';
import { PageHeader, PageShell } from '@/components/ui/Page';
import { SettingsSkeleton } from '@/components/ui/SkeletonLoader';

const SECTIONS = [
  { id: 'preferences', label: 'Preferences', view: <PreferencesPanel /> },
  { id: 'profile', label: 'Profile', view: <ProfilePanel /> },
  { id: 'propfirm', label: 'Prop firm', view: <PlanGate feature="propFirm"><PropFirmPanel /></PlanGate> },
  { id: 'billing', label: 'Plan and billing', view: <BillingSection /> },
  { id: 'data', label: 'Your data', view: <DataPanel /> },
] as const;

type SectionId = typeof SECTIONS[number]['id'];

/** Names used by links made before the sections were merged. */
const OLD_NAMES: Record<string, SectionId> = { general: 'preferences', notifications: 'preferences', account: 'propfirm', danger: 'data' };

function Settings() {
  const router = useRouter();
  const tab = useSearchParams()?.get('tab') ?? '';
  const current = SECTIONS.find(s => s.id === (OLD_NAMES[tab] ?? tab)) ?? SECTIONS[0];

  // On phones the section list scrolls sideways: keep the open one in view.
  useEffect(() => {
    document.querySelector('#settings-nav [aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [current.id]);

  return (
    <PageShell className="max-w-[1000px]">
      <PageHeader title="Settings" />
      <div className="grid gap-5 lg:grid-cols-[190px_minmax(0,1fr)] lg:gap-8">
        <nav id="settings-nav" aria-label="Settings" className="-mx-4 flex gap-1 overflow-x-auto px-4 no-scrollbar sm:mx-0 sm:px-0 lg:flex-col">
          {SECTIONS.map(s => (
            <button
              key={s.id}
              type="button"
              aria-current={s.id === current.id ? 'page' : undefined}
              onClick={() => router.replace(`/settings?tab=${s.id}`, { scroll: false })}
              className={`shrink-0 whitespace-nowrap rounded-md px-3 py-2 text-left text-sm font-medium transition-colors duration-150 ${
                s.id === current.id
                  ? 'bg-[var(--card-bg)] text-[var(--foreground)] ring-1 ring-inset ring-[var(--card-border)]'
                  : 'text-[var(--fg-muted)] hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </nav>
        <div className="min-w-0">{current.view}</div>
      </div>
    </PageShell>
  );
}

export default function SettingsPage() {
  return (
    <AuthenticatedLayout>
      <Suspense fallback={<SettingsSkeleton />}>
        <Settings />
      </Suspense>
    </AuthenticatedLayout>
  );
}
