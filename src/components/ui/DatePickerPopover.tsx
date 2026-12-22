'use client';

import { useEffect, useState } from 'react';
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { localDay } from '@/lib/format';

interface DatePickerPopoverProps {
  /** YYYY-MM-DD */
  selectedDate: string;
  onChange: (date: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const iconButton =
  'flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[var(--fg-subtle)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]';

/** Previous day, the date itself (opens a month), next day, and a way back to today. */
export default function DatePickerPopover({ selectedDate, onChange }: DatePickerPopoverProps) {
  const selected = new Date(`${selectedDate}T00:00:00`);
  const today = localDay(new Date());
  const [view, setView] = useState(() => new Date(selected.getFullYear(), selected.getMonth(), 1));

  useEffect(() => {
    const d = new Date(`${selectedDate}T00:00:00`);
    if (!Number.isNaN(d.getTime())) setView(new Date(d.getFullYear(), d.getMonth(), 1));
  }, [selectedDate]);

  const shiftDay = (by: number) => {
    const d = new Date(selected);
    d.setDate(d.getDate() + by);
    onChange(localDay(d));
  };
  const shiftMonth = (by: number) => setView(new Date(view.getFullYear(), view.getMonth() + by, 1));

  const daysInMonth = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  const cells = [
    ...Array.from({ length: view.getDay() }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(view.getFullYear(), view.getMonth(), i + 1)),
  ];

  return (
    <div className="flex items-center gap-2">
      {selectedDate !== today && (
        <button type="button" onClick={() => onChange(today)} className="btn-ghost">
          Today
        </button>
      )}
      <div className="flex items-center rounded-lg border border-[var(--border)] bg-[var(--surface-1)] p-0.5">
        <button type="button" onClick={() => shiftDay(-1)} className={iconButton} aria-label="Previous day">
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </button>
        <Popover className="relative">
          <PopoverButton className="flex h-9 items-center gap-2 rounded-md px-3 text-sm font-medium tabular-nums text-[var(--foreground)] transition-colors hover:bg-[var(--surface-2)]">
            <CalendarDays className="h-4 w-4 text-[var(--fg-subtle)]" aria-hidden />
            {selected.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
          </PopoverButton>
          <PopoverPanel
            anchor={{ to: 'bottom', gap: 8, padding: 12 }}
            className="z-50 w-72 rounded-lg border border-[var(--border)] bg-[var(--surface-1)] p-3 shadow-xl"
          >
            {({ close }) => (
              <>
                <div className="mb-2 flex items-center justify-between">
                  <button type="button" onClick={() => shiftMonth(-1)} className={iconButton} aria-label="Previous month">
                    <ChevronLeft className="h-4 w-4" aria-hidden />
                  </button>
                  <p className="text-sm font-semibold" aria-live="polite">
                    {view.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                  </p>
                  <button type="button" onClick={() => shiftMonth(1)} className={iconButton} aria-label="Next month">
                    <ChevronRight className="h-4 w-4" aria-hidden />
                  </button>
                </div>
                <div className="grid grid-cols-7 text-center">
                  {WEEKDAYS.map((d) => (
                    <span key={d} className="py-1 text-xs text-[var(--fg-subtle)]">{d}</span>
                  ))}
                  {cells.map((date, i) => {
                    if (!date) return <span key={`blank-${i}`} />;
                    const key = localDay(date);
                    const isSelected = key === selectedDate;
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-current={key === today ? 'date' : undefined}
                        aria-pressed={isSelected}
                        aria-label={date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                        onClick={() => {
                          onChange(key);
                          close();
                        }}
                        className={`h-9 rounded-md text-sm tabular-nums transition-colors ${
                          isSelected
                            ? 'bg-indigo-600 font-semibold text-white'
                            : `hover:bg-[var(--surface-2)] ${key === today ? 'font-semibold text-brand-600 dark:text-brand-400' : 'text-[var(--foreground)]'}`
                        }`}
                      >
                        {date.getDate()}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </PopoverPanel>
        </Popover>
        <button type="button" onClick={() => shiftDay(1)} className={iconButton} aria-label="Next day">
          <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
