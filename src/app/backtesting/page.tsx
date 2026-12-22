'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Plus, Trash2 } from 'lucide-react';
import NewSessionDialog from '@/components/backtesting/NewSessionDialog';
import AuthenticatedLayout from '@/components/layout/AuthenticatedLayout';
import ConfirmModal from '@/components/ui/ConfirmModal';
import { LoadError, PageHeader, PageShell, Panel } from '@/components/ui/Page';
import { useAuth } from '@/hooks/useAuth';
import { money, moneyTone, plural, pnl } from '@/lib/format';
import { countBacktestTrades, deleteBacktestSession, getBacktestSessions } from '@/lib/services/backtestService';
import type { BacktestingSession } from '@/lib/types';

const day = (value: number | string) =>
  new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

const STEPS = [
  ['Pick a market and a day', 'The chart opens on that day, with everything after it hidden.'],
  ['Reveal one candle at a time', 'Place buys and sells with a stop and a target, sized from your risk.'],
  ['See if the setup holds up', 'Every session keeps its win rate, average R and drawdown.'],
];

export default function BacktestingPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [sessions, setSessions] = useState<BacktestingSession[] | null>(null);
  const [counts, setCounts] = useState<Map<string, number>>(new Map());
  const [failed, setFailed] = useState(false);
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<BacktestingSession | null>(null);
  const [busy, setBusy] = useState(false);

  const userId = user?.id;
  const load = useCallback(async () => {
    if (!userId) return;
    setFailed(false);
    try {
      const [list, trades] = await Promise.all([getBacktestSessions(userId), countBacktestTrades(userId)]);
      setSessions(list);
      setCounts(trades);
    } catch (error) {
      console.error('Backtesting: could not load sessions', error);
      setFailed(true);
    }
  }, [userId]);
  useEffect(() => { load(); }, [load]);

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await deleteBacktestSession(removing.id);
      setSessions(list => list?.filter(s => s.id !== removing.id) ?? null);
      setRemoving(null);
    } catch (error) {
      console.error('Backtesting: could not delete a session', error);
      toast.error('Could not delete the session. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const start = (
    <button type="button" onClick={() => setCreating(true)} className="btn-primary h-9 gap-2 py-0">
      <Plus className="h-4 w-4" aria-hidden="true" />New session
    </button>
  );

  return (
    <AuthenticatedLayout>
      <PageShell>
        <PageHeader
          title="Backtesting"
          description="Replay real past prices one candle at a time, and find out if a setup works before you risk money on it."
          actions={sessions?.length ? start : undefined}
        />

        {failed ? (
          <LoadError what="your sessions" onRetry={load} />
        ) : !sessions ? (
          <div className="panel h-64 animate-pulse" aria-busy="true" />
        ) : sessions.length === 0 ? (
          <Panel>
            <div className="py-4 sm:px-2 sm:py-6">
              <h2 className="font-sans text-xl font-semibold text-[var(--foreground)]">Test a setup on days you haven&apos;t traded</h2>
              <ol className="mt-6 grid gap-6 md:grid-cols-3">
                {STEPS.map(([title, text], i) => (
                  <li key={title} className="border-t border-[var(--card-border)] pt-4">
                    <p className="text-sm font-semibold text-[var(--foreground)]"><span className="mr-2 tabular-nums text-[var(--fg-subtle)]">{i + 1}</span>{title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-[var(--fg-muted)]">{text}</p>
                  </li>
                ))}
              </ol>
              <div className="mt-7">{start}</div>
            </div>
          </Panel>
        ) : (
          <Panel flush>
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Session</th>
                  <th className="hidden md:table-cell">Setup</th>
                  <th className="hidden sm:table-cell">Played</th>
                  <th className="num hidden sm:table-cell">Trades</th>
                  <th className="num hidden lg:table-cell">Balance</th>
                  <th className="num">Net result</th>
                  <th><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {sessions.map(s => {
                  const net = Number(s.current_balance) - Number(s.initial_balance);
                  const trades = counts.get(s.id) ?? 0;
                  const href = `/backtesting/${s.id}`;
                  return (
                    <tr key={s.id} data-href={href} onClick={() => router.push(href)} className="cursor-pointer">
                      <td className="w-full max-w-0 sm:w-auto sm:max-w-none">
                        <a href={href} onClick={e => { e.preventDefault(); e.stopPropagation(); router.push(href); }} className="block truncate font-semibold text-[var(--foreground)] hover:underline">{s.name}</a>
                        <span className="mt-0.5 block text-[13px] text-[var(--fg-subtle)]">{s.symbol}, {s.timeframe}<span className="sm:hidden">, {plural(trades, 'trade')}</span></span>
                      </td>
                      <td className="hidden md:table-cell">{s.strategy || '–'}</td>
                      <td className="hidden whitespace-nowrap sm:table-cell">{day(s.start_date)} to {day(Math.max(s.current_index * 1000, Date.parse(s.start_date)))}</td>
                      <td className="num hidden sm:table-cell">{trades}</td>
                      <td className="num hidden lg:table-cell">{money(Number(s.current_balance))}</td>
                      <td className={`num font-semibold ${trades ? moneyTone(net) : ''}`}>{trades ? pnl(net) : '–'}</td>
                      <td className="w-0" onClick={e => e.stopPropagation()}>
                        <button type="button" onClick={() => setRemoving(s)} aria-label={`Delete ${s.name}`} className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--fg-subtle)] hover:bg-[var(--surface-3)] hover:text-[var(--foreground)]">
                          <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Panel>
        )}
      </PageShell>
      <NewSessionDialog open={creating} onClose={() => setCreating(false)} />
      <ConfirmModal
        isOpen={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={remove}
        title={`Delete ${removing?.name ?? 'this session'}?`}
        description="Its trades and drawings are deleted with it. This can't be undone. Your journal is not affected."
        confirmLabel="Delete session"
        variant="danger"
        isLoading={busy}
      />
    </AuthenticatedLayout>
  );
}
