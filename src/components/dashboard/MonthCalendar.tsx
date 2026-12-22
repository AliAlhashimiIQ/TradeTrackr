'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Trade } from '@/lib/types';
import { localDay, moneyTone, plural, pnl } from '@/lib/format';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Small month view: one square per day, shaded by how big the day was. */
export default function MonthCalendar({ trades }: { trades: Trade[] }) {
  const now = new Date();
  const [month, setMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const today = localDay(now);

  const days = useMemo(() => {
    const map = new Map<string, { pnl: number; count: number }>();
    trades.forEach((t) => {
      const key = localDay(t.entry_time);
      const day = map.get(key) || { pnl: 0, count: 0 };
      day.pnl += Number(t.profit_loss) || 0;
      day.count += 1;
      map.set(key, day);
    });
    return map;
  }, [trades]);

  const prefix = localDay(month).slice(0, 7);
  const inMonth = Array.from(days.entries()).filter(([key]) => key.startsWith(prefix)).map(([, day]) => day);
  const total = inMonth.reduce((sum, day) => sum + day.pnl, 0);
  const green = inMonth.filter((day) => day.pnl > 0).length;
  const red = inMonth.filter((day) => day.pnl < 0).length;
  const peak = Math.max(1, ...inMonth.map((day) => Math.abs(day.pnl)));

  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(month.getDay()).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  const move = (by: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + by, 1));

  return (
    <section className="panel flex flex-col p-5" aria-label="P&L calendar">
      <div className="flex items-center justify-between">
        <h2 className="font-sans text-[15px] font-semibold tracking-[-0.01em] text-[var(--foreground)]">
          {month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </h2>
        <div className="-mr-1.5 flex">
          <button type="button" onClick={() => move(-1)} aria-label="Previous month" className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--fg-subtle)] hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)]">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => move(1)} aria-label="Next month" className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--fg-subtle)] hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)]">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      <p className="mt-0.5 text-[13px] text-[var(--fg-subtle)]">
        {inMonth.length === 0 ? 'No trades this month' : (
          <><span className={`font-semibold tabular-nums ${moneyTone(total)}`}>{pnl(total)}</span> from {plural(green, 'green day')} and {red} red</>
        )}
      </p>

      <div className="mt-4 grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((day) => <span key={day} className="pb-1 text-[11px] text-[var(--fg-subtle)]">{day}</span>)}
        {cells.map((day, i) => {
          if (!day) return <span key={`blank-${i}`} />;
          const key = `${prefix}-${String(day).padStart(2, '0')}`;
          const data = days.get(key);
          const label = data ? `${key}: ${pnl(data.pnl)}, ${plural(data.count, 'trade')}` : `${key}: no trades`;
          const ring = key === today ? 'ring-1 ring-inset ring-[var(--fg-muted)]' : '';
          if (!data) return <span key={key} title={label} className={`flex aspect-square items-center justify-center rounded-[5px] text-xs tabular-nums text-[var(--fg-subtle)] ${ring}`}>{day}</span>;
          return (
            <Link
              key={key}
              href={`/calendar?date=${key}`}
              title={label}
              aria-label={label}
              className={`flex aspect-square items-center justify-center rounded-[5px] text-xs font-semibold tabular-nums text-[var(--foreground)] ${ring}`}
              style={{ background: `color-mix(in srgb, var(${data.pnl >= 0 ? '--gain' : '--loss'}) ${16 + (Math.abs(data.pnl) / peak) * 44}%, var(--card-bg))` }}
            >
              {day}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
