'use client';

import React from 'react';

/** On or off. Give it the id of the text that names it. */
export function Switch({ checked, onChange, labelledBy, describedBy, disabled }: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  labelledBy: string;
  describedBy?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      disabled={disabled}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border transition-colors duration-150 disabled:opacity-50 ${
        checked ? 'border-transparent bg-brand-600 dark:bg-brand-500' : 'border-[var(--fg-subtle)] bg-[var(--surface-3)]'
      }`}
    >
      <span className={`inline-block h-4 w-4 rounded-full transition-transform duration-150 ${checked ? 'translate-x-[19px] bg-white' : 'translate-x-[3px] bg-[var(--fg-subtle)]'}`} />
    </button>
  );
}
