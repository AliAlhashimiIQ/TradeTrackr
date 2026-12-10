'use client';

import React, { useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, X } from 'lucide-react';

// ─── Milestone definitions ────────────────────────────────────────────────────

interface BadgeStats {
  totalDays: number;
  totalTrades: number;
  longestStreak: number;
  usedFreezes: boolean;
}

interface BadgeDef {
  id: string;
  name: string;
  description: string;
  check: (s: BadgeStats) => boolean;
  /** Where the trader stands against this milestone, shown while it is not yet reached. */
  progress: (s: BadgeStats) => string;
}

const BADGES: BadgeDef[] = [
  {
    id: 'ignition',
    name: 'First day logged',
    description: 'Log a trade on any weekday',
    check: s => s.totalDays >= 1,
    progress: () => 'Not yet',
  },
  {
    id: 'week_warrior',
    name: '5-day streak',
    description: 'A full trading week',
    check: s => s.longestStreak >= 5,
    progress: s => `${s.longestStreak} / 5`,
  },
  {
    id: 'consistent',
    name: '10-day streak',
    description: 'Two weeks without a gap',
    check: s => s.longestStreak >= 10,
    progress: s => `${s.longestStreak} / 10`,
  },
  {
    id: 'momentum',
    name: '25-day streak',
    description: 'Five straight weeks',
    check: s => s.longestStreak >= 25,
    progress: s => `${s.longestStreak} / 25`,
  },
  {
    id: 'elite',
    name: '50-day streak',
    description: 'Ten straight weeks',
    check: s => s.longestStreak >= 50,
    progress: s => `${s.longestStreak} / 50`,
  },
  {
    id: 'legend',
    name: '100-day streak',
    description: 'Twenty straight weeks',
    check: s => s.longestStreak >= 100,
    progress: s => `${s.longestStreak} / 100`,
  },
  {
    id: 'ice_shield',
    name: 'Saved by a freeze',
    description: 'A freeze covered a missed day',
    check: s => s.usedFreezes,
    progress: () => 'Not yet',
  },
  {
    id: 'veteran',
    name: '30 days journaled',
    description: 'In total, not in a row',
    check: s => s.totalDays >= 30,
    progress: s => `${s.totalDays} / 30`,
  },
  {
    id: 'century',
    name: '100 trades logged',
    description: 'Across all accounts',
    check: s => s.totalTrades >= 100,
    progress: s => `${s.totalTrades} / 100`,
  },
];

// ─── Helpers ───────────────────────────────────────────────────────────────────

function getMilestones(current: number): { prev: number; next: number; progress: number } {
  const milestones = [5, 10, 25, 50, 100];
  for (let i = 0; i < milestones.length; i++) {
    if (current < milestones[i]) {
      const prev = i === 0 ? 0 : milestones[i - 1];
      const next = milestones[i];
      const progress = ((current - prev) / (next - prev)) * 100;
      return { prev, next, progress: Math.max(0, Math.min(100, progress)) };
    }
  }
  return { prev: 100, next: 100, progress: 100 };
}

interface HeatmapCell {
  date: string;
  hasActivity: boolean;
  isFrozen: boolean;
  isWeekend: boolean;
  isFuture: boolean;
  isToday: boolean;
}

function formatDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function generateHeatmap(tradeDates: string[], frozenDates: string[]): HeatmapCell[] {
  const today = new Date();
  const todayStr = formatDate(today);
  const startDate = new Date(today);
  startDate.setDate(today.getDate() - 7 * 12);
  const dow = startDate.getDay();
  startDate.setDate(startDate.getDate() - (dow === 0 ? 6 : dow - 1));

  const cells: HeatmapCell[] = [];
  const current = new Date(startDate);

  for (let i = 0; i < 91; i++) {
    const dateStr = formatDate(current);
    const dayOfWeek = current.getDay();
    cells.push({
      date: dateStr,
      hasActivity: tradeDates.includes(dateStr),
      isFrozen: frozenDates.includes(dateStr) && !tradeDates.includes(dateStr),
      isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
      isFuture: dateStr > todayStr,
      isToday: dateStr === todayStr,
    });
    current.setDate(current.getDate() + 1);
  }
  return cells;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getMonthLabels(cells: HeatmapCell[]): { col: number; label: string }[] {
  const labels: { col: number; label: string }[] = [];
  let lastMonth = -1;
  cells.forEach((cell, i) => {
    if (i % 7 === 0) {
      const month = parseInt(cell.date.split('-')[1]) - 1;
      if (month !== lastMonth) {
        labels.push({ col: Math.floor(i / 7), label: MONTHS[month] });
        lastMonth = month;
      }
    }
  });
  return labels;
}

function readableDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

// Hatched fill for days a freeze covered: same hue as a logged day, clearly not the same thing.
const FROZEN_FILL =
  'repeating-linear-gradient(135deg, rgba(20,137,239,0.55) 0 2px, transparent 2px 5px)';

// ─── Sub-components ────────────────────────────────────────────────────────────

function SectionHeading({ title, aside }: { title: string; aside?: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 mb-3">
      <h3 className="text-[15px] font-semibold text-[var(--foreground)]">{title}</h3>
      {aside && <span className="text-[13px] text-[var(--fg-muted)] tabular-nums">{aside}</span>}
    </div>
  );
}

function ActivityGrid({ tradeDates, frozenDates }: { tradeDates: string[]; frozenDates: string[] }) {
  const cells = useMemo(() => generateHeatmap(tradeDates, frozenDates), [tradeDates, frozenDates]);
  const monthLabels = useMemo(() => getMonthLabels(cells), [cells]);

  const weeks: HeatmapCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    // Streaks only count weekdays, so the grid shows Monday to Friday.
    weeks.push(cells.slice(i, i + 5));
  }

  const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const columns = `2.25rem repeat(${weeks.length}, minmax(0, 1fr))`;

  return (
    <div>
      <div className="grid gap-x-1 gap-y-1" style={{ gridTemplateColumns: columns }}>
        {/* Month row */}
        <div />
        {weeks.map((_, wi) => {
          const label = monthLabels.find(l => l.col === wi);
          return (
            <div key={`m-${wi}`} className="h-4 text-[12px] leading-4 text-[var(--fg-muted)] whitespace-nowrap overflow-visible">
              {label?.label ?? ''}
            </div>
          );
        })}

        {/* Weekday rows */}
        {DAY_LABELS.map((day, di) => (
          <React.Fragment key={day}>
            <div className="h-5 text-[12px] leading-5 text-[var(--fg-muted)]">{day}</div>
            {weeks.map((week, wi) => {
              const cell = week[di];
              if (!cell) return <div key={`${wi}-${di}`} />;
              const status = cell.hasActivity ? 'Trade logged' : cell.isFrozen ? 'Covered by a freeze' : 'No trades';
              return (
                <div
                  key={`${wi}-${di}`}
                  title={cell.isFuture ? undefined : `${readableDate(cell.date)}: ${status}`}
                  className={`h-5 rounded-[4px] ${
                    cell.isFuture
                      ? 'border border-dashed border-[var(--card-border)]'
                      : cell.hasActivity
                      ? 'bg-brand-600 dark:bg-brand-500'
                      : cell.isFrozen
                      ? 'border border-brand-500/50'
                      : 'bg-[var(--surface-3)]'
                  } ${cell.isToday ? 'ring-2 ring-offset-1 ring-[var(--foreground)] ring-offset-[var(--card-bg)]' : ''}`}
                  style={cell.isFrozen && !cell.isFuture ? { backgroundImage: FROZEN_FILL } : undefined}
                />
              );
            })}
          </React.Fragment>
        ))}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-4 text-[12px] text-[var(--fg-muted)]">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-[3px] bg-brand-600 dark:bg-brand-500" />
          Trade logged
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-[3px] border border-brand-500/50" style={{ backgroundImage: FROZEN_FILL }} />
          Covered by a freeze
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-[3px] bg-[var(--surface-3)]" />
          No trades
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-[3px] ring-2 ring-[var(--foreground)] ring-inset" />
          Today
        </span>
      </div>
    </div>
  );
}

function FreezeMeter({ count }: { count: number }) {
  return (
    <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] p-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex gap-1.5" aria-hidden="true">
          {Array.from({ length: 3 }).map((_, i) => (
            <span
              key={i}
              className={`h-2 w-10 rounded-full ${i < count ? 'bg-brand-600 dark:bg-brand-500' : 'bg-[var(--surface-3)]'}`}
            />
          ))}
        </div>
        <span className="text-[13px] font-medium text-[var(--foreground)] tabular-nums">
          {count} of 3 available
        </span>
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-[var(--fg-muted)]">
        If you miss one weekday, a freeze is used automatically and your streak carries on. You earn one every
        5 streak days, and can hold up to 3.
      </p>
    </div>
  );
}

function MilestoneRow({ badge, earned, stats }: { badge: BadgeDef; earned: boolean; stats: BadgeStats }) {
  return (
    <li className="flex items-center gap-3 py-3">
      <span
        className={`w-5 h-5 shrink-0 rounded-full flex items-center justify-center ${
          earned ? 'bg-gain-600 text-white dark:bg-gain-500' : 'border border-[var(--card-border)]'
        }`}
        aria-hidden="true"
      >
        {earned && <Check className="w-3 h-3" strokeWidth={3} />}
      </span>
      <div className="flex-1 min-w-0">
        <p className={`text-[14px] font-medium leading-tight ${earned ? 'text-[var(--foreground)]' : 'text-[var(--fg-muted)]'}`}>
          {badge.name}
        </p>
        <p className="text-[12px] text-[var(--fg-muted)] mt-0.5 truncate">{badge.description}</p>
      </div>
      <span className="text-[12px] text-[var(--fg-muted)] tabular-nums shrink-0">
        {earned ? <span className="sr-only">Reached</span> : badge.progress(stats)}
      </span>
    </li>
  );
}

// ─── Main panel ───────────────────────────────────────────────────────────────

interface StreakPanelProps {
  isOpen: boolean;
  onClose: () => void;
  currentStreak: number;
  longestStreak: number;
  totalDays: number;
  thisWeek: number;
  thisMonth: number;
  totalTrades: number;
  streakFreezes: number;
  tradeDates: string[];
  frozenDates: string[];
  isStreakActiveToday: boolean;
}

export function StreakPanel({
  isOpen,
  onClose,
  currentStreak,
  longestStreak,
  totalDays,
  thisWeek,
  thisMonth,
  totalTrades,
  streakFreezes,
  tradeDates,
  frozenDates,
  isStreakActiveToday,
}: StreakPanelProps) {
  const { progress, next } = getMilestones(currentStreak);

  const badgeStats: BadgeStats = {
    totalDays,
    totalTrades,
    longestStreak,
    usedFreezes: frozenDates.length > 0,
  };

  const earnedBadges = BADGES.filter(b => b.check(badgeStats));
  const lockedBadges = BADGES.filter(b => !b.check(badgeStats));
  const orderedBadges = [...earnedBadges, ...lockedBadges];

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const daysToNext = next - currentStreak;
  const ledger = [
    { label: 'Days journaled', value: totalDays },
    { label: 'This week', value: thisWeek },
    { label: 'This month', value: thisMonth },
    { label: 'Trades logged', value: totalTrades },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
            className="fixed inset-0 z-[200] bg-black/50"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-[201] flex items-center justify-center p-3 sm:p-6 pointer-events-none"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="streak-panel-title"
              className="relative w-full max-w-[600px] max-h-[90vh] overflow-y-auto rounded-2xl pointer-events-auto border border-[var(--card-border)] shadow-xl bg-[var(--surface-1)] text-[var(--foreground)]"
            >
              {/* Header */}
              <div className="sticky top-0 z-20 flex items-start justify-between gap-4 px-6 pt-5 pb-4 border-b border-[var(--card-border)] bg-[var(--surface-1)]">
                <div>
                  <h2 id="streak-panel-title" className="text-lg font-semibold tracking-tight">
                    Journal streak
                  </h2>
                  <p className="text-[13px] text-[var(--fg-muted)] mt-0.5">
                    Every weekday you log a trade counts. Weekends don&apos;t break it.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 -mr-1.5 rounded-md text-[var(--fg-muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-3)] transition-colors"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-6 py-6 space-y-8">
                {/* Current streak */}
                <section>
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <p className="text-[13px] font-medium text-[var(--fg-muted)]">Current streak</p>
                      <p className="mt-1 flex items-baseline gap-2">
                        <span className="text-5xl font-semibold tabular-nums tracking-tight leading-none">
                          {currentStreak}
                        </span>
                        <span className="text-[15px] text-[var(--fg-muted)]">
                          {currentStreak === 1 ? 'day' : 'days'}
                        </span>
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[13px] text-[var(--fg-muted)]">Best</p>
                      <p className="text-[15px] font-semibold tabular-nums">
                        {longestStreak} {longestStreak === 1 ? 'day' : 'days'}
                      </p>
                    </div>
                  </div>

                  <p className="mt-4 flex items-center gap-2 text-[13px]">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${isStreakActiveToday ? 'bg-gain-500' : 'bg-loss-500'}`}
                      aria-hidden="true"
                    />
                    {isStreakActiveToday ? (
                      <span className="text-[var(--foreground)]">Logged today. You&apos;re covered until tomorrow.</span>
                    ) : (
                      <span className="text-[var(--foreground)]">Nothing logged yet today. Log a trade to keep the streak.</span>
                    )}
                  </p>

                  <div className="mt-5">
                    <div className="flex items-baseline justify-between text-[13px]">
                      <span className="text-[var(--fg-muted)]">
                        {currentStreak >= 100
                          ? 'Every streak milestone reached'
                          : `${daysToNext} more ${daysToNext === 1 ? 'day' : 'days'} to a ${next}-day streak`}
                      </span>
                      <span className="text-[var(--fg-muted)] tabular-nums">
                        {currentStreak} / {next}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-[var(--surface-3)] overflow-hidden">
                      <motion.div
                        className="h-full rounded-full bg-brand-600 dark:bg-brand-500"
                        initial={{ width: 0 }}
                        animate={{ width: `${progress}%` }}
                        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                      />
                    </div>
                  </div>
                </section>

                {/* Ledger strip */}
                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px overflow-hidden rounded-xl border border-[var(--card-border)] bg-[var(--card-border)]">
                  {ledger.map(item => (
                    <div key={item.label} className="px-4 py-3 bg-[var(--card-bg)]">
                      <dt className="text-[13px] font-medium text-[var(--fg-muted)]">{item.label}</dt>
                      <dd className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{item.value}</dd>
                    </div>
                  ))}
                </dl>

                {/* Activity */}
                <section>
                  <SectionHeading title="Last 13 weeks" />
                  <ActivityGrid tradeDates={tradeDates} frozenDates={frozenDates} />
                </section>

                {/* Freezes */}
                <section>
                  <SectionHeading title="Streak freezes" />
                  <FreezeMeter count={streakFreezes} />
                </section>

                {/* Milestones */}
                <section>
                  <SectionHeading title="Milestones" aside={`${earnedBadges.length} of ${BADGES.length} reached`} />
                  <ul className="grid grid-cols-1 sm:grid-cols-2 sm:gap-x-8 [&>li]:border-b [&>li]:border-[var(--card-border)]">
                    {orderedBadges.map(badge => (
                      <MilestoneRow
                        key={badge.id}
                        badge={badge}
                        earned={earnedBadges.includes(badge)}
                        stats={badgeStats}
                      />
                    ))}
                  </ul>
                </section>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
