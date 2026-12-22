'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import AuthenticatedLayout from '@/components/layout/AuthenticatedLayout';
import EmptyState from '@/components/ui/EmptyState';
import { CalendarSkeleton } from '@/components/ui/SkeletonLoader';
import { LoadError, PageHeader, PageShell, Panel, Segmented, Stat, StatStrip } from '@/components/ui/Page';
import { useAccount } from '@/hooks/useAccount';
import { useAuth } from '@/hooks/useAuth';
import { localDay, money, moneyAxis, moneyTone, percent, plural, pnl } from '@/lib/format';
import { getAllTrades } from '@/lib/tradingApi';
import type { Trade } from '@/lib/types';

type View = 'month' | 'week';

interface Day {
  key: string;
  trades: Trade[];
  net: number;
  won: number;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const summarise = (key: string, trades: Trade[]): Day => ({
  key,
  trades,
  net: trades.reduce((sum, t) => sum + (Number(t.profit_loss) || 0), 0),
  won: trades.filter((t) => t.profit_loss > 0).length,
});

const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const startOfWeek = (date: Date) => addDays(date, -date.getDay());
const fromKey = (key: string) => new Date(`${key}T00:00:00`);

/** Same shading as the small dashboard calendar: colour strength is the size of the day. */
const dayTint = (net: number, peak: number) =>
  `color-mix(in srgb, var(${net >= 0 ? '--gain' : '--loss'}) ${Math.round(10 + (Math.abs(net) / peak) * 28)}%, var(--card-bg))`;

export default function CalendarPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { selectedAccountIds } = useAccount();
  const [trades, setTrades] = useState<Trade[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState<View>('month');
  const [cursor, setCursor] = useState(() => new Date());
  const [picked, setPicked] = useState<string | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);

  const userId = user?.id;
  const todayKey = localDay(Date.now());

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [user, loading, router]);

  // The dashboard calendar links here with ?date=YYYY-MM-DD
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('date');
    if (wanted && /^\d{4}-\d{2}-\d{2}$/.test(wanted) && !Number.isNaN(fromKey(wanted).getTime())) {
      setCursor(fromKey(wanted));
      setPicked(wanted);
    }
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!userId) {
      setIsLoading(false);
      return;
    }
    let current = true;
    getAllTrades(userId, { accountIds: selectedAccountIds === 'all' ? undefined : selectedAccountIds })
      .then((all) => { if (current) setTrades(all); })
      .catch((error) => {
        console.error('Calendar: could not load trades', error);
        if (current) setFailed(true);
      })
      .finally(() => { if (current) setIsLoading(false); });
    return () => { current = false; };
  }, [userId, loading, selectedAccountIds]);

  const days = useMemo(() => {
    const grouped = new Map<string, Trade[]>();
    trades.forEach((t) => {
      const key = localDay(t.entry_time);
      grouped.set(key, [...(grouped.get(key) || []), t]);
    });
    return new Map(Array.from(grouped, ([key, list]) => [
      key,
      summarise(key, list.sort((a, b) => new Date(a.entry_time).getTime() - new Date(b.entry_time).getTime())),
    ]));
  }, [trades]);

  const between = useCallback((from: string, to: string) =>
    Array.from(days.values()).filter((d) => d.key >= from && d.key <= to).sort((a, b) => a.key.localeCompare(b.key)), [days]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const monthStart = new Date(year, month, 1);
  const monthEnd = new Date(year, month + 1, 0);
  const weekStart = startOfWeek(cursor);

  const period = view === 'month'
    ? between(localDay(monthStart), localDay(monthEnd))
    : between(localDay(weekStart), localDay(addDays(weekStart, 6)));
  const totals = summarise('', period.flatMap((d) => d.trades));
  const greenDays = period.filter((d) => d.net > 0).length;
  const redDays = period.filter((d) => d.net < 0).length;
  const best = period.reduce<Day | null>((top, d) => (!top || d.net > top.net ? d : top), null);
  const worst = period.reduce<Day | null>((low, d) => (!low || d.net < low.net ? d : low), null);
  const peak = Math.max(1, ...period.map((d) => Math.abs(d.net)));

  // Show the last trading day of the period until another day is picked
  const inPeriod = picked && (view === 'month' ? picked.slice(0, 7) === localDay(monthStart).slice(0, 7) : picked >= localDay(weekStart) && picked <= localDay(addDays(weekStart, 6)));
  const openKey = inPeriod ? picked : period[period.length - 1]?.key ?? null;

  const weeks = useMemo(() => {
    const first = startOfWeek(new Date(year, month, 1));
    const count = Math.ceil((new Date(year, month, 1).getDay() + new Date(year, month + 1, 0).getDate()) / 7);
    return Array.from({ length: count }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(first, w * 7 + d)));
  }, [year, month]);

  const move = (by: number) => setCursor(view === 'month' ? new Date(year, month + by, 1) : addDays(cursor, by * 7));

  const pick = (key: string) => {
    setPicked(key);
    if (window.innerWidth < 1280) {
      requestAnimationFrame(() => detailRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
    }
  };

  if (loading || isLoading) return <AuthenticatedLayout><CalendarSkeleton /></AuthenticatedLayout>;

  const shortDay = (key: string) => fromKey(key).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const label = view === 'month'
    ? monthStart.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : `${shortDay(localDay(weekStart))} to ${shortDay(localDay(addDays(weekStart, 6)))}`;

  return (
    <AuthenticatedLayout>
      <PageShell>
        <PageHeader
          title="Calendar"
          description="Green and red days at a glance. Pick a day to see its trades."
          actions={
            <>
              <Segmented label="View" value={view} onChange={setView} options={[{ value: 'month', label: 'Month' }, { value: 'week', label: 'Week' }]} />
              <Link href="/trades/new" className="btn-primary h-9 whitespace-nowrap py-0">
                <Plus className="h-4 w-4" strokeWidth={2.25} />
                Log trade
              </Link>
            </>
          }
        />

        {failed ? <LoadError what="your trades" /> : trades.length === 0 ? <EmptyState variant="calendar" /> : (
          <>
            <StatStrip label={`${label} in figures`} columns={5}>
              <Stat label="Net P&L" value={pnl(totals.net)} tone={moneyTone(totals.net)} hint={plural(totals.trades.length, 'trade')} />
              <Stat label="Win rate" value={totals.trades.length ? percent((totals.won / totals.trades.length) * 100) : '–'} hint={`${totals.won} won, ${totals.trades.length - totals.won} lost`} />
              <Stat label="Trading days" value={period.length} hint={`${greenDays} green, ${redDays} red`} />
              <Stat label="Best day" value={best ? pnl(best.net) : '–'} tone={best ? moneyTone(best.net) : ''} hint={best ? shortDay(best.key) : 'No trades'} />
              <Stat label="Worst day" value={worst ? pnl(worst.net) : '–'} tone={worst ? moneyTone(worst.net) : ''} hint={worst ? shortDay(worst.key) : 'No trades'} className="col-span-2 sm:col-span-1" />
            </StatStrip>

            <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
              <section className="panel overflow-hidden" aria-label={label}>
                <div className="flex items-center gap-1 px-4 py-3 sm:px-5">
                  <h2 className="mr-auto font-sans text-base font-semibold tracking-[-0.01em] text-[var(--foreground)]">{label}</h2>
                  {!(todayKey >= localDay(view === 'month' ? monthStart : weekStart) && todayKey <= localDay(view === 'month' ? monthEnd : addDays(weekStart, 6))) && (
                    <button type="button" onClick={() => { setCursor(new Date()); setPicked(null); }} className="btn-ghost h-9 px-3 py-0 text-[13px]">Today</button>
                  )}
                  <button type="button" onClick={() => move(-1)} aria-label={`Previous ${view}`} className="flex h-9 w-9 items-center justify-center rounded-md text-[var(--fg-muted)] hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)]">
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => move(1)} aria-label={`Next ${view}`} className="flex h-9 w-9 items-center justify-center rounded-md text-[var(--fg-muted)] hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)]">
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
                {view === 'month'
                  ? <MonthGrid weeks={weeks} month={month} days={days} peak={peak} openKey={openKey} todayKey={todayKey} onPick={pick} />
                  : <WeekList start={weekStart} days={days} openKey={openKey} todayKey={todayKey} onPick={pick} />}
              </section>

              <div ref={detailRef} className="scroll-mt-20 xl:sticky xl:top-5">
                <DayDetail day={openKey ? days.get(openKey) ?? summarise(openKey, []) : null} />
              </div>
            </div>

            <YearStrip year={year} month={month} days={days} onPick={(m, y) => { setView('month'); setCursor(new Date(y, m, 1)); setPicked(null); }} />
          </>
        )}
      </PageShell>
    </AuthenticatedLayout>
  );
}

interface GridProps {
  days: Map<string, Day>;
  openKey: string | null;
  todayKey: string;
  onPick: (key: string) => void;
}

function MonthGrid({ weeks, month, days, peak, openKey, todayKey, onPick }: GridProps & { weeks: Date[][]; month: number; peak: number }) {
  return (
    <div className="px-2 pb-3 sm:px-5 sm:pb-5">
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5 lg:grid-cols-[repeat(7,minmax(0,1fr))_104px]">
        {WEEKDAYS.map((d) => <span key={d} className="pb-1 text-center text-xs text-[var(--fg-subtle)] sm:pl-2 sm:text-left">{d}</span>)}
        <span className="hidden pb-1 pr-1 text-right text-xs text-[var(--fg-subtle)] lg:block">Week</span>

        {weeks.map((week) => {
          const inMonth = week.filter((d) => d.getMonth() === month).map((d) => days.get(localDay(d))).filter((d): d is Day => Boolean(d));
          const net = inMonth.reduce((sum, d) => sum + d.net, 0);
          const count = inMonth.reduce((sum, d) => sum + d.trades.length, 0);
          return (
            <React.Fragment key={localDay(week[0])}>
              {week.map((date) => {
                const key = localDay(date);
                if (date.getMonth() !== month) return <span key={key} aria-hidden="true" />;
                const day = days.get(key);
                const isOpen = key === openKey;
                const isToday = key === todayKey;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onPick(key)}
                    aria-pressed={isOpen}
                    aria-label={`${date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}: ${day ? `${pnl(day.net)}, ${plural(day.trades.length, 'trade')}` : 'no trades'}`}
                    className={`flex min-h-[58px] flex-col items-center justify-between rounded-md p-1.5 text-center transition-shadow duration-150 sm:min-h-[92px] sm:items-start sm:p-2.5 sm:text-left ${
                      isOpen ? 'ring-2 ring-inset ring-brand-600 dark:ring-brand-400' : 'hover:ring-1 hover:ring-inset hover:ring-[var(--fg-subtle)]'
                    } ${day ? '' : 'bg-[var(--surface-2)]'}`}
                    style={day ? { background: dayTint(day.net, peak) } : undefined}
                  >
                    <span className={`text-xs tabular-nums ${isToday ? 'rounded bg-[var(--foreground)] px-1.5 font-semibold text-[var(--background)]' : day ? 'font-medium text-[var(--foreground)]' : 'text-[var(--fg-subtle)]'}`}>
                      {date.getDate()}
                    </span>
                    {day && (
                      <span className="w-full min-w-0">
                        <span className="block text-[11px] font-semibold tabular-nums text-[var(--foreground)] sm:hidden">{day.net > 0 && '+'}{Math.abs(day.net) >= 1000 ? moneyAxis(Math.round(day.net / 100) * 100) : money(day.net, { decimals: 0 })}</span>
                        <span className="hidden truncate text-[15px] font-semibold tabular-nums tracking-tight text-[var(--foreground)] sm:block">{pnl(day.net, 0)}</span>
                        <span className="hidden text-xs text-[var(--fg-muted)] sm:block">{plural(day.trades.length, 'trade')}</span>
                      </span>
                    )}
                  </button>
                );
              })}
              <div className="col-span-7 mb-2 flex items-baseline justify-between px-1 text-xs lg:col-span-1 lg:mb-0 lg:flex-col lg:items-end lg:justify-end lg:pb-2.5 lg:pr-1">
                <span className="text-[var(--fg-subtle)] lg:order-2">{count ? <><span className="lg:hidden">This week, </span>{plural(count, 'trade')}</> : <span className="lg:hidden">No trades this week</span>}</span>
                {count > 0 && <span className={`font-semibold tabular-nums lg:text-[15px] lg:tracking-tight ${moneyTone(net)}`}>{pnl(net, 0)}</span>}
              </div>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}

function WeekList({ start, days, openKey, todayKey, onPick }: GridProps & { start: Date }) {
  return (
    <ul>
      {Array.from({ length: 7 }, (_, i) => addDays(start, i)).map((date) => {
        const key = localDay(date);
        const day = days.get(key);
        return (
          <li key={key} className="border-t border-[var(--hairline)]">
            <button
              type="button"
              onClick={() => onPick(key)}
              aria-pressed={key === openKey}
              className={`grid w-full grid-cols-[72px_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5 text-left hover:bg-[var(--hover-bg)] sm:grid-cols-[120px_minmax(0,1fr)_auto] sm:px-5 ${key === openKey ? 'bg-[var(--surface-3)]' : ''}`}
            >
              <span className="text-sm font-medium text-[var(--foreground)]">
                {WEEKDAYS[date.getDay()]} {date.getDate()}
                {key === todayKey && <span className="ml-2 text-xs font-normal text-[var(--fg-subtle)]">Today</span>}
              </span>
              <span className="truncate text-[13px] text-[var(--fg-muted)]">
                {day ? Array.from(new Set(day.trades.map((t) => t.symbol))).join(', ') : <span className="text-[var(--fg-subtle)]">No trades</span>}
              </span>
              {day && (
                <span className="text-right">
                  <span className={`block text-sm font-semibold tabular-nums ${moneyTone(day.net)}`}>{pnl(day.net)}</span>
                  <span className="block text-xs text-[var(--fg-subtle)]">{day.won} of {day.trades.length} won</span>
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function DayDetail({ day }: { day: Day | null }) {
  if (!day) {
    return <Panel title="No trades in this period"><p className="text-sm leading-relaxed text-[var(--fg-muted)]">Pick another month, or a day to log a trade for it.</p></Panel>;
  }
  const mistakes = Array.from(new Set(day.trades.flatMap((t) => t.mistakes || [])));
  return (
    <section className="panel" aria-label="Selected day" aria-live="polite">
      <div className="px-5 pb-4 pt-4">
        <h2 className="font-sans text-[15px] font-semibold tracking-[-0.01em] text-[var(--foreground)]">
          {fromKey(day.key).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
        </h2>
        {day.trades.length > 0 ? (
          <>
            <p className={`mt-2 text-[28px] font-semibold leading-none tracking-[-0.025em] tabular-nums ${moneyTone(day.net)}`}>{pnl(day.net)}</p>
            <p className="mt-2 text-[13px] text-[var(--fg-muted)]">
              {day.won} of {plural(day.trades.length, 'trade')} won.{mistakes.length > 0 && <> Mistakes: <span className="text-amber-700 dark:text-amber-400">{mistakes.join(', ')}</span>.</>}
            </p>
          </>
        ) : (
          <p className="mt-2 text-sm text-[var(--fg-muted)]">You did not trade this day.</p>
        )}
      </div>
      {day.trades.length > 0 && (
        <ul className="max-h-[420px] overflow-y-auto border-t border-[var(--hairline)]">
          {day.trades.map((t) => (
            <li key={t.id} className="border-b border-[var(--hairline)] last:border-b-0">
              <Link href={`/trades/${t.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-[var(--hover-bg)]">
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-[var(--foreground)]">{t.symbol} <span className="font-normal text-[var(--fg-subtle)]">{t.type}</span></span>
                  <span className="block truncate text-xs text-[var(--fg-subtle)]">
                    {new Date(t.entry_time).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}{t.strategy ? `, ${t.strategy}` : ''}
                  </span>
                </span>
                <span className={`shrink-0 text-sm font-semibold tabular-nums ${moneyTone(t.profit_loss)}`}>{pnl(t.profit_loss)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2 border-t border-[var(--hairline)] p-4">
        <Link href={`/journal?date=${day.key}`} className="btn-secondary h-9 flex-1 justify-center py-0 text-[13px]">Open journal</Link>
      </div>
    </section>
  );
}

function YearStrip({ year, month, days, onPick }: { year: number; month: number; days: Map<string, Day>; onPick: (month: number, year: number) => void }) {
  const months = Array.from({ length: 12 }, (_, m) => {
    const prefix = `${year}-${String(m + 1).padStart(2, '0')}`;
    const list = Array.from(days.values()).filter((d) => d.key.startsWith(prefix));
    return { m, net: list.reduce((sum, d) => sum + d.net, 0), count: list.reduce((sum, d) => sum + d.trades.length, 0) };
  });
  const total = months.reduce((sum, m) => sum + m.net, 0);

  return (
    <Panel
      title={<>{year} <span className={`ml-2 tabular-nums ${moneyTone(total)}`}>{pnl(total)}</span></>}
      flush
      action={
        <div className="-mr-2 -mt-1 flex">
          <button type="button" onClick={() => onPick(month, year - 1)} aria-label="Previous year" className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--fg-muted)] hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)]"><ChevronLeft className="h-4 w-4" /></button>
          <button type="button" onClick={() => onPick(month, year + 1)} aria-label="Next year" className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--fg-muted)] hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)]"><ChevronRight className="h-4 w-4" /></button>
        </div>
      }
    >
      <div className="grid grid-cols-3 gap-1 px-3 pb-3 sm:grid-cols-6 xl:grid-cols-12">
        {months.map(({ m, net, count }) => (
          <button
            key={m}
            type="button"
            onClick={() => onPick(m, year)}
            aria-current={m === month ? 'date' : undefined}
            className={`rounded-md px-2 py-2.5 text-left hover:bg-[var(--hover-bg)] ${m === month ? 'bg-[var(--surface-3)]' : ''}`}
          >
            <span className="block text-[13px] text-[var(--fg-muted)]">{new Date(year, m, 1).toLocaleDateString('en-US', { month: 'short' })}</span>
            <span className={`mt-0.5 block truncate text-sm font-semibold tabular-nums ${count ? moneyTone(net) : 'text-[var(--fg-subtle)]'}`}>{count ? pnl(net, 0) : '–'}</span>
          </button>
        ))}
      </div>
    </Panel>
  );
}
