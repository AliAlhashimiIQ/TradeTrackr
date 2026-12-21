'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import AuthenticatedLayout from '@/components/layout/AuthenticatedLayout';
import DailyPrepForm from '@/components/journal/DailyPrepForm';
import DatePickerPopover from '@/components/ui/DatePickerPopover';
import { PageHeader, PageShell, Panel } from '@/components/ui/Page';
import { useAuth } from '@/hooks/useAuth';
import { localDay, moneyTone, plural, pnl } from '@/lib/format';
import { supabase } from '@/lib/supabaseClient';
import { getAllTrades } from '@/lib/tradingApi';
import type { Trade } from '@/lib/types';
import { useAccount } from '@/providers/AccountProvider';

interface EntrySummary {
  date: string;
  market_bias: string | null;
  discipline_grade: string | null;
  daily_goal: string | null;
  post_market_reflection: string | null;
}

const dayName = (key: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${key}T00:00:00`).toLocaleDateString('en-US', options);

export default function JournalPage() {
  const { user } = useAuth();
  const { selectedAccountIds } = useAccount();
  const [date, setDate] = useState(() => localDay(Date.now()));
  const [trades, setTrades] = useState<Trade[]>([]);
  const [entries, setEntries] = useState<EntrySummary[]>([]);
  const userId = user?.id;

  // The calendar links here with ?date=YYYY-MM-DD
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('date');
    if (wanted && /^\d{4}-\d{2}-\d{2}$/.test(wanted)) setDate(wanted);
  }, []);

  useEffect(() => {
    if (!userId) return;
    let current = true;
    // The trader's own day, not the UTC one
    const start = new Date(`${date}T00:00:00`);
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1, 0, 0, 0, -1);
    getAllTrades(userId, {
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      accountIds: selectedAccountIds === 'all' ? undefined : selectedAccountIds,
    })
      .then((list) => { if (current) setTrades([...list].sort((a, b) => new Date(a.entry_time).getTime() - new Date(b.entry_time).getTime())); })
      .catch((error) => { console.error('Journal: could not load trades', error); if (current) setTrades([]); });
    return () => { current = false; };
  }, [userId, date, selectedAccountIds]);

  const loadEntries = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase
      .from('daily_journals')
      .select('date, market_bias, discipline_grade, daily_goal, post_market_reflection')
      .eq('user_id', userId)
      .order('date', { ascending: false })
      .limit(12);
    if (error) console.error('Journal: could not load past entries', error);
    setEntries(data || []);
  }, [userId]);

  useEffect(() => { loadEntries(); }, [loadEntries]);

  const net = useMemo(() => trades.reduce((sum, t) => sum + (Number(t.profit_loss) || 0), 0), [trades]);
  const isToday = date === localDay(Date.now());

  return (
    <AuthenticatedLayout>
      <PageShell>
        <PageHeader
          title="Journal"
          description="Plan the session before the open. Review it honestly after the close."
          actions={<DatePickerPopover selectedDate={date} onChange={setDate} />}
        />

        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <DailyPrepForm key={date} date={date} hasTrades={trades.length > 0} onSaved={loadEntries} />

          <div className="min-w-0 space-y-5">
            <Panel title={isToday ? "Today's trades" : `Trades on ${dayName(date, { month: 'short', day: 'numeric' })}`} flush>
              {trades.length === 0 ? (
                <p className="px-5 pb-5 text-sm leading-relaxed text-[var(--fg-muted)]">
                  None {isToday ? 'yet' : 'logged'}. <Link href="/trades/new" className="font-medium text-brand-700 hover:underline dark:text-brand-400">Log a trade</Link>
                </p>
              ) : (
                <>
                  <p className="px-5 pb-4">
                    <span className={`block text-[26px] font-semibold leading-none tracking-[-0.02em] tabular-nums ${moneyTone(net)}`}>{pnl(net)}</span>
                    <span className="mt-1.5 block text-[13px] text-[var(--fg-subtle)]">{plural(trades.length, 'trade')}, {trades.filter((t) => t.profit_loss > 0).length} won</span>
                  </p>
                  <ul>
                    {trades.map((t) => (
                      <li key={t.id} className="border-t border-[var(--hairline)]">
                        <Link href={`/trades/${t.id}`} className="flex items-center justify-between gap-3 px-5 py-2.5 hover:bg-[var(--hover-bg)]">
                          <span className="min-w-0 truncate text-sm">
                            <span className="font-semibold text-[var(--foreground)]">{t.symbol}</span> <span className="text-[var(--fg-subtle)]">{t.type}</span>
                            {t.mistakes && t.mistakes.length > 0 && <span className="block truncate text-xs text-amber-700 dark:text-amber-400">{t.mistakes.join(', ')}</span>}
                          </span>
                          <span className={`shrink-0 text-sm font-semibold tabular-nums ${moneyTone(t.profit_loss)}`}>{pnl(t.profit_loss)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Panel>

            <Panel title="Past entries" flush>
              {entries.length === 0 ? (
                <p className="px-5 pb-5 text-sm leading-relaxed text-[var(--fg-muted)]">Your saved entries collect here, so you can read back what you planned and what you did.</p>
              ) : (
                <ul>
                  {entries.map((entry) => (
                    <li key={entry.date} className="border-t border-[var(--hairline)]">
                      <button type="button" onClick={() => setDate(entry.date)} aria-current={entry.date === date ? 'date' : undefined} className={`flex w-full items-start gap-3 px-5 py-3 text-left hover:bg-[var(--hover-bg)] ${entry.date === date ? 'bg-[var(--surface-3)]' : ''}`}>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium text-[var(--foreground)]">{dayName(entry.date, { weekday: 'short', month: 'short', day: 'numeric' })}{entry.market_bias && <span className="font-normal text-[var(--fg-subtle)]">, {entry.market_bias.toLowerCase()}</span>}</span>
                          <span className="block truncate text-[13px] text-[var(--fg-muted)]">{entry.post_market_reflection || entry.daily_goal || 'No notes'}</span>
                        </span>
                        {entry.discipline_grade && <span className="shrink-0 text-sm font-semibold text-[var(--foreground)]" aria-label={`Grade ${entry.discipline_grade}`}>{entry.discipline_grade}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </div>
      </PageShell>
    </AuthenticatedLayout>
  );
}
