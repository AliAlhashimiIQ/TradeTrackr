import React from 'react';

/** One line of a form: the label on the left, the field on the right, stacked on phones. */
export function FormRow({ label, htmlFor, hint, error, optional, children }: {
  label: string;
  htmlFor?: string;
  hint?: React.ReactNode;
  error?: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  const Label = htmlFor ? 'label' : 'span';
  return (
    <div className="grid gap-x-6 gap-y-1.5 border-t border-[var(--hairline)] py-3.5 first:border-t-0 first:pt-0 last:pb-0 sm:grid-cols-[132px_minmax(0,1fr)]">
      <Label {...(htmlFor ? { htmlFor } : {})} className="text-sm font-medium text-[var(--foreground)] sm:pt-2">
        {label}
        {optional && <span className="ml-1.5 font-normal text-[var(--fg-subtle)] sm:ml-0 sm:block sm:text-xs">Optional</span>}
      </Label>
      <div className="min-w-0">
        {children}
        {error ? <p role="alert" className="mt-1.5 text-[13px] text-[var(--loss)]">{error}</p> : hint ? <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--fg-subtle)]">{hint}</p> : null}
      </div>
    </div>
  );
}
