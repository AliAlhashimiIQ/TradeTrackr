import Link from 'next/link';

export default function TradeNotFound() {
  return (
    <div className="flex flex-col items-center px-6 py-24 text-center">
      <h1 className="text-xl font-semibold text-[var(--foreground)]">This trade is not in your journal</h1>
      <p className="mt-1.5 max-w-[46ch] text-sm leading-relaxed text-[var(--fg-muted)]">It may have been deleted, or it belongs to another login.</p>
      <Link href="/trades" className="btn-primary mt-5 h-9 py-0">See all trades</Link>
    </div>
  );
}
