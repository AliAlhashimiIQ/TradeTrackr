"use client";

import Link from 'next/link';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-[80vh] flex flex-col bg-[var(--background)] text-[var(--foreground)] px-5 sm:px-10 py-8">
      <section className="flex-1 flex items-center justify-center">
        <div className="max-w-md">
          <p className="text-sm font-semibold text-loss-600 dark:text-loss-400">Something broke on our side</p>
          <h1 className="mt-2 text-4xl font-semibold tracking-[-0.03em]">This page did not load.</h1>
          <p className="mt-4 text-[15px] text-[var(--fg-muted)] leading-relaxed">
            Your trades and journal entries are saved. Try loading the page again. If it keeps happening, go back to the dashboard.
          </p>
          {error.digest && (
            <p className="mt-3 text-xs text-[var(--fg-subtle)]">
              Error reference: <span className="font-code">{error.digest}</span>
            </p>
          )}
          <div className="mt-8 flex flex-wrap gap-3">
            <button type="button" onClick={() => reset()} className="btn-primary h-11 px-5">Try again</button>
            <Link href="/dashboard" className="btn-secondary h-11 px-5">Go to dashboard</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
