'use client'

import React from 'react';

export type DateRange = '7d' | '30d' | '90d' | '1y' | 'all';

interface DateRangeSelectorProps {
  selectedRange: DateRange;
  onChange: (range: DateRange) => void;
  className?: string;
}

export default function DateRangeSelector({ 
  selectedRange, 
  onChange,
  className = ''
}: DateRangeSelectorProps) {
  const ranges: {label: string; value: DateRange}[] = [
    { label: '7D', value: '7d' },
    { label: '30D', value: '30d' },
    { label: '90D', value: '90d' },
    { label: '1Y', value: '1y' },
    { label: 'All', value: 'all' }
  ];

  return (
    <div role="group" aria-label="Date range" className={`h-9 p-0.5 bg-[var(--surface-3)] rounded-md inline-flex ${className}`}>
      {ranges.map((range) => (
        <button
          key={range.value}
          onClick={() => onChange(range.value)}
          aria-pressed={selectedRange === range.value}
          className={`px-2.5 text-[13px] font-medium rounded-[5px] transition-colors duration-150 ${
            selectedRange === range.value
              ? 'bg-[var(--card-bg)] text-[var(--foreground)] shadow-sm'
              : 'text-[var(--fg-subtle)] hover:text-[var(--foreground)]'
          }`}
        >
          {range.label}
        </button>
      ))}
    </div>
  );
} 
