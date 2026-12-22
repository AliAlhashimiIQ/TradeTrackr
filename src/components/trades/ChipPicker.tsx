'use client';

import React, { useMemo, useState } from 'react';
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { Check, Plus, X } from 'lucide-react';

interface ChipPickerProps {
  /** What is being chosen, e.g. "mistake". Used in labels and the create row. */
  noun: string;
  value: string[];
  options: string[];
  onChange: (value: string[]) => void;
  /** Only one at a time (a setup). */
  single?: boolean;
  /** Text on the empty button. */
  placeholder?: string;
  /** form: chips with remove buttons. cell: compact text for tables. */
  variant?: 'form' | 'cell';
  tone?: 'plain' | 'loss';
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Pick from a list, search it, or add your own word. */
export default function ChipPicker({ noun, value, options, onChange, single = false, placeholder, variant = 'form', tone = 'plain' }: ChipPickerProps) {
  const [query, setQuery] = useState('');
  const text = query.trim();

  const all = useMemo(() => {
    const list = [...value, ...options];
    return list.filter((item, i) => item && list.findIndex((other) => same(other, item)) === i);
  }, [value, options]);
  const shown = text ? all.filter((item) => item.toLowerCase().includes(text.toLowerCase())) : all;
  const canCreate = text.length > 0 && !all.some((item) => same(item, text));
  const has = (item: string) => value.some((v) => same(v, item));

  const toggle = (item: string, close: () => void) => {
    if (single) {
      onChange(has(item) ? [] : [item]);
      close();
    } else {
      onChange(has(item) ? value.filter((v) => !same(v, item)) : [...value, item]);
    }
    setQuery('');
  };

  const chipTone = tone === 'loss' ? 'bg-loss-500/10 text-[var(--loss)]' : 'bg-[var(--surface-3)] text-[var(--foreground)]';
  const empty = placeholder ?? `Add ${noun}`;

  const panel = (
    <PopoverPanel
      anchor={{ to: 'bottom start', gap: 6, padding: 12 }}
      className="z-[1200] w-64 rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] shadow-xl focus:outline-none"
      onClick={(e) => e.stopPropagation()}
    >
      {({ close }) => (
        <>
          <div className="border-b border-[var(--hairline)] p-2">
            <input
              autoFocus
              type="text"
              value={query}
              maxLength={100}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                if (canCreate) toggle(text, close);
                else if (text && shown[0]) toggle(shown[0], close);
              }}
              aria-label={`Search or add a ${noun}`}
              placeholder="Search or add"
              className="h-8 w-full rounded-md bg-[var(--surface-2)] px-2.5 text-sm text-[var(--foreground)] placeholder:text-[var(--fg-subtle)] focus:outline-none"
            />
          </div>
          <ul className="max-h-60 overflow-y-auto p-1">
            {shown.map((item) => (
              <li key={item}>
                <button
                  type="button"
                  aria-pressed={has(item)}
                  onClick={() => toggle(item, close)}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-[var(--foreground)] hover:bg-[var(--hover-bg)]"
                >
                  <Check className={`h-3.5 w-3.5 shrink-0 text-brand-600 dark:text-brand-400 ${has(item) ? '' : 'invisible'}`} aria-hidden="true" />
                  <span className="truncate">{item}</span>
                </button>
              </li>
            ))}
            {canCreate && (
              <li>
                <button type="button" onClick={() => toggle(text, close)} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-[var(--foreground)] hover:bg-[var(--hover-bg)]">
                  <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Add “{text}”</span>
                </button>
              </li>
            )}
            {!shown.length && !canCreate && <li className="px-2 py-3 text-sm text-[var(--fg-subtle)]">Type to add your first {noun}.</li>}
          </ul>
        </>
      )}
    </PopoverPanel>
  );

  if (variant === 'cell') {
    return (
      <Popover className="min-w-0" onClick={(e: React.MouseEvent) => e.stopPropagation()}>
        <PopoverButton
          aria-label={value.length ? `Change ${noun}: ${value.join(', ')}` : empty}
          title={value.join(', ') || undefined}
          className="group/cell -mx-1.5 flex max-w-full items-center gap-1 rounded-md px-1.5 py-0.5 text-left text-[13px] hover:bg-[var(--surface-3)]"
        >
          {value.length ? (
            <>
              <span className={`truncate ${tone === 'loss' ? 'text-[var(--loss)]' : 'text-[var(--foreground)]'}`}>{value[0]}</span>
              {value.length > 1 && <span className="shrink-0 text-[var(--fg-subtle)]">+{value.length - 1}</span>}
            </>
          ) : (
            <span className="text-[var(--fg-subtle)] group-hover/cell:text-[var(--foreground)]">{empty}</span>
          )}
        </PopoverButton>
        {panel}
      </Popover>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {value.map((item) => (
        <span key={item} className={`inline-flex min-h-[30px] max-w-full items-center gap-1 rounded-md py-1 pl-2.5 pr-1 text-[13px] font-medium ${chipTone}`}>
          <span className="truncate">{item}</span>
          <button type="button" onClick={() => onChange(value.filter((v) => v !== item))} aria-label={`Remove ${item}`} className="flex h-5 w-5 shrink-0 items-center justify-center rounded opacity-60 hover:opacity-100">
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}
      <Popover>
        <PopoverButton className="inline-flex min-h-[30px] items-center gap-1.5 rounded-md border border-[var(--border)] px-2.5 py-1 text-[13px] text-[var(--fg-muted)] hover:bg-[var(--hover-bg)] hover:text-[var(--foreground)]">
          {!(single && value.length) && <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
          {single && value.length ? 'Change' : empty}
        </PopoverButton>
        {panel}
      </Popover>
    </div>
  );
}
