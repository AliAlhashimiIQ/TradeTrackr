import React from 'react';

/**
 * The parts every signed-in screen is built from, so titles, panels and
 * figures sit in the same place wherever you go.
 */

export function PageShell({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 pt-3 sm:pt-5 pb-16 space-y-5 ${className}`}>
      {children}
    </div>
  );
}

export function PageHeader({ title, description, actions }: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        <h1 className="text-[26px] sm:text-[28px] leading-tight font-semibold text-[var(--foreground)]">{title}</h1>
        {description && <p className="mt-1 max-w-[68ch] text-sm leading-relaxed text-[var(--fg-muted)]">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Panel({ title, description, action, children, flush = false, className = '', bodyClassName = '' }: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  /** Let the content run to the edges (tables, lists). */
  flush?: boolean;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={`panel flex flex-col ${className}`}>
      {(title || action) && (
        <div className={`flex items-start justify-between gap-4 px-5 pt-4 ${flush ? 'pb-3' : 'pb-4'}`}>
          <div className="min-w-0">
            {title && <h2 className="font-sans text-[15px] font-semibold tracking-[-0.01em] text-[var(--foreground)]">{title}</h2>}
            {description && <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--fg-subtle)]">{description}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={`flex-1 min-w-0 ${flush ? '' : `px-5 pb-5 ${title || action ? '' : 'pt-5'}`} ${bodyClassName}`}>{children}</div>
    </section>
  );
}

const STRIP_COLS: Record<number, string> = {
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-3',
  4: 'sm:grid-cols-2 lg:grid-cols-4',
  5: 'sm:grid-cols-3 lg:grid-cols-5',
  6: 'sm:grid-cols-3 lg:grid-cols-6',
};

/** One surface split by hairlines. Put <Stat> inside. */
export function StatStrip({ children, columns = 4, label, className = '' }: {
  children: React.ReactNode;
  columns?: 2 | 3 | 4 | 5 | 6;
  label: string;
  className?: string;
}) {
  return (
    <section aria-label={label} className={`panel overflow-hidden ${className}`}>
      <dl className={`stat-grid grid grid-cols-2 ${STRIP_COLS[columns]}`}>{children}</dl>
    </section>
  );
}

export function Stat({ label, value, hint, tone = '', className = '' }: {
  label: React.ReactNode;
  value: React.ReactNode;
  hint?: React.ReactNode;
  /** Text colour class, e.g. moneyTone(value). */
  tone?: string;
  className?: string;
}) {
  return (
    <div className={`min-w-0 px-4 py-4 sm:px-5 ${className}`}>
      <dt className="text-[13px] text-[var(--fg-subtle)]">{label}</dt>
      <dd className={`mt-1 truncate text-[21px] sm:text-2xl leading-tight font-semibold tabular-nums tracking-tight ${tone || 'text-[var(--foreground)]'}`}>
        {value}
      </dd>
      {hint && <dd className="mt-1 text-xs leading-snug text-[var(--fg-subtle)]">{hint}</dd>}
    </div>
  );
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: React.ReactNode;
}

/** Switches between views of the same thing. `tabs` gives it tab semantics. */
export function Segmented<T extends string>({ options, value, onChange, label, tabs = false, className = '' }: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  tabs?: boolean;
  className?: string;
}) {
  return (
    <div
      role={tabs ? 'tablist' : 'group'}
      aria-label={label}
      className={`inline-flex h-9 max-w-full overflow-x-auto rounded-md border border-[var(--card-border)] bg-[var(--surface-3)] p-0.5 no-scrollbar ${className}`}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role={tabs ? 'tab' : undefined}
            aria-selected={tabs ? active : undefined}
            aria-pressed={tabs ? undefined : active}
            onClick={() => onChange(option.value)}
            className={`shrink-0 whitespace-nowrap rounded-[5px] px-3 text-[13px] font-medium transition-colors duration-150 ${
              active
                ? 'bg-[var(--card-bg)] text-[var(--foreground)] shadow-sm'
                : 'text-[var(--fg-muted)] hover:text-[var(--foreground)]'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** Underlined tabs for the top level of a page. */
export function PageTabs<T extends string>({ options, value, onChange, label }: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-6 overflow-x-auto border-b border-[var(--card-border)] no-scrollbar">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={`-mb-px shrink-0 whitespace-nowrap border-b-2 pb-2.5 pt-1 text-sm font-medium transition-colors duration-150 ${
              active
                ? 'border-brand-600 dark:border-brand-400 text-[var(--foreground)]'
                : 'border-transparent text-[var(--fg-muted)] hover:text-[var(--foreground)]'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function EmptyNote({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <p className={`px-5 py-10 text-center text-sm leading-relaxed text-[var(--fg-subtle)] ${className}`}>{children}</p>;
}

/** Shown when data could not be fetched, so it never looks like an empty account. */
export function LoadError({ what, onRetry }: { what: string; onRetry?: () => void }) {
  return (
    <section role="alert" className="panel flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-sm font-semibold text-[var(--foreground)]">Could not load {what}.</p>
        <p className="mt-0.5 text-sm text-[var(--fg-muted)]">Nothing is lost. Check your connection and try again.</p>
      </div>
      <button type="button" onClick={onRetry ?? (() => window.location.reload())} className="btn-secondary h-9 shrink-0 px-4 py-0">Try again</button>
    </section>
  );
}
