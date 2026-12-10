import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-[80vh] flex flex-col bg-[var(--background)] text-[var(--foreground)] px-5 sm:px-10 py-8">
      <section className="flex-1 flex items-center justify-center">
        <div className="max-w-md">
          <p className="text-sm font-semibold text-brand-600 dark:text-brand-400 tabular-nums">404</p>
          <h1 className="mt-2 text-4xl font-semibold tracking-[-0.03em]">This page does not exist.</h1>
          <p className="mt-4 text-[15px] text-[var(--fg-muted)] leading-relaxed">
            The link may be old, or the trade it pointed to was deleted. Your journal is safe.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/dashboard" className="btn-primary h-11 px-5">Go to dashboard</Link>
            <Link href="/trades" className="btn-secondary h-11 px-5">View trades</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
