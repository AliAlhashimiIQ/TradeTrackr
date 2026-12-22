'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import AuthenticatedLayout from '@/components/layout/AuthenticatedLayout';
import ReplayWorkspace from '@/components/backtesting/ReplayWorkspace';
import { LoadError, PageShell } from '@/components/ui/Page';
import { getBacktestSession, getBacktestTrades } from '@/lib/services/backtestService';
import type { BacktestingSession, BacktestTrade } from '@/lib/types';

interface Saved { session: BacktestingSession | null; trades: BacktestTrade[] }

export default function ReplayPage() {
  const id = useParams<{ id: string }>()?.id ?? '';
  const [saved, setSaved] = useState<Saved | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [session, trades] = await Promise.all([getBacktestSession(id), getBacktestTrades(id)]);
      setSaved({ session, trades });
    } catch (error) {
      console.error('Replay: could not open the session', error);
      setFailed(true);
    }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  return (
    <AuthenticatedLayout>
      {failed ? (
        <PageShell><LoadError what="this session" onRetry={load} /></PageShell>
      ) : !saved ? (
        <div className="min-h-[60vh]" aria-busy="true" />
      ) : !saved.session ? (
        <PageShell>
          <section className="panel p-6">
            <h1 className="font-sans text-lg font-semibold text-[var(--foreground)]">This session no longer exists</h1>
            <p className="mt-1 text-sm text-[var(--fg-muted)]">It may have been deleted.</p>
            <Link href="/backtesting" className="btn-secondary mt-4">See your sessions</Link>
          </section>
        </PageShell>
      ) : (
        <ReplayWorkspace key={saved.session.id} session={saved.session} savedTrades={saved.trades} />
      )}
    </AuthenticatedLayout>
  );
}
