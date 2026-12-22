import React from 'react';
import Link from 'next/link';
import { money, moneyTone, plural, pnl } from '@/lib/format';
import type { MistakeCost } from '@/lib/mistakeCost';

interface MistakeReceiptProps {
  cost: MistakeCost;
  /** What the receipt covers, e.g. "Last 30 days". */
  period: string;
  /** Marks made-up figures on public pages. */
  example?: boolean;
  /** Where "see every trade" leads. Leave out on public pages. */
  detailsHref?: string;
  maxLines?: number;
  className?: string;
}

/**
 * The signature of the product: an itemised receipt for broken rules, and what
 * the account would show without them. Always built from net results, so it can
 * also say that mistakes happened to pay this time.
 */
export default function MistakeReceipt({ cost, period, example = false, detailsHref, maxLines = 5, className = '' }: MistakeReceiptProps) {
  const lines = cost.lines.slice(0, maxLines);
  const more = cost.lines.length - lines.length;
  const paidOff = cost.mistakeNet > 0;
  const overlaps = cost.lines.reduce((sum, line) => sum + line.trades, 0) > cost.mistakeTrades;

  return (
    <section aria-label="Cost of mistakes" className={`flex flex-col ${className}`}>
      <div className="flex flex-1 flex-col rounded-t-[10px] border border-b-0 border-[var(--receipt-line)] bg-[var(--receipt-bg)] px-5 pb-5 pt-5 sm:px-6">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-sans text-[15px] font-semibold tracking-[-0.01em] text-[var(--foreground)]">Cost of mistakes</h2>
          <p className="shrink-0 text-[13px] text-[var(--fg-subtle)]">{example ? `Example, ${period}` : period}</p>
        </div>

        {cost.lines.length === 0 ? (
          <div className="flex flex-1 flex-col justify-center py-8">
            <p className="text-sm font-medium text-[var(--foreground)]">Nothing on the bill.</p>
            <p className="mt-1 max-w-[42ch] text-sm leading-relaxed text-[var(--fg-muted)]">
              Tag a mistake such as FOMO or a moved stop on any trade, and it gets a line here with what it cost you.
            </p>
          </div>
        ) : (
          <>
            <ul className="mt-5 space-y-2.5 text-sm">
              {lines.map((line) => (
                <li key={line.mistake} className="flex items-baseline gap-2">
                  <span className="min-w-0 truncate text-[var(--foreground)]">{line.mistake}</span>
                  <span className="shrink-0 tabular-nums text-[var(--fg-subtle)]">×{line.trades}</span>
                  <span className="min-w-4 flex-1 -translate-y-[3px] border-b border-dotted border-[var(--receipt-line)]" aria-hidden="true" />
                  <span className={`shrink-0 font-medium tabular-nums ${moneyTone(line.net)}`}>{pnl(line.net)}</span>
                </li>
              ))}
              {more > 0 && <li className="text-[13px] text-[var(--fg-subtle)]">and {plural(more, 'more mistake')}</li>}
            </ul>

            <dl className="mt-4 border-t border-dashed border-[var(--receipt-line)] pt-4 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--fg-muted)]">{plural(cost.mistakeTrades, 'trade')} with a mistake</dt>
                <dd className={`font-semibold tabular-nums ${moneyTone(cost.mistakeNet)}`}>{pnl(cost.mistakeNet)}</dd>
              </div>
              <div className="mt-2 flex justify-between gap-4">
                <dt className="text-[var(--fg-muted)]">Your net P&amp;L</dt>
                <dd className={`font-semibold tabular-nums ${moneyTone(cost.net)}`}>{pnl(cost.net)}</dd>
              </div>
            </dl>

            <div className="mt-auto pt-4">
              <div className="border-t border-dashed border-[var(--receipt-line)] pt-4">
                <p className="text-[13px] text-[var(--fg-muted)]">Without those trades</p>
                <p className={`mt-1 text-[34px] font-semibold leading-none tracking-[-0.025em] tabular-nums ${moneyTone(cost.cleanNet)}`}>{pnl(cost.cleanNet)}</p>
                <p className="mt-2.5 text-[13px] leading-relaxed text-[var(--fg-muted)]">
                  {paidOff
                    ? `They made ${money(cost.mistakeNet)} this time. A broken rule that pays is still a broken rule.`
                    : `You would be ${money(Math.abs(cost.mistakeNet))} better off.`}
                  {overlaps && ' A trade with two mistakes is on both lines but counted once in the total.'}
                </p>
                {detailsHref && (
                  <Link href={detailsHref} className="mt-3 inline-block text-[13px] font-medium text-brand-700 underline-offset-4 hover:underline dark:text-brand-400">
                    See every mistake
                  </Link>
                )}
              </div>
            </div>
          </>
        )}
      </div>
      <div className="receipt-edge" aria-hidden="true" />
    </section>
  );
}
