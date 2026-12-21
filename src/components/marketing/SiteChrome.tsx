import Link from 'next/link'
import { Wordmark } from '@/components/ui/Logo'
import { SUPPORT_EMAIL } from '@/lib/site'

/** Header for public pages. Section links point at the landing page so they work from any page. */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-[var(--card-border)] bg-[var(--surface-overlay)] backdrop-blur">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
        <Link href="/" aria-label="TradeTrackr home">
          <Wordmark size={26} />
        </Link>
        <nav className="hidden md:flex items-center gap-8 text-sm text-[var(--fg-muted)]" aria-label="Site">
          <Link href="/#features" className="hover:text-[var(--foreground)] transition-colors">Features</Link>
          <Link href="/pricing" className="hover:text-[var(--foreground)] transition-colors">Pricing</Link>
          <Link href="/#faq" className="hover:text-[var(--foreground)] transition-colors">FAQ</Link>
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/login" className="btn-ghost h-9 py-0 px-3">Sign in</Link>
          <Link href="/signup" className="btn-primary h-9 py-0">Start free</Link>
        </div>
      </div>
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="border-t border-[var(--card-border)]">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-10 flex flex-col sm:flex-row gap-6 sm:items-center justify-between">
        <div className="flex items-center gap-4">
          <Wordmark size={22} />
          <span className="text-sm text-[var(--fg-subtle)]">© {new Date().getFullYear()}</span>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-[var(--fg-muted)]" aria-label="Footer">
          <Link href="/#features" className="hover:text-[var(--foreground)]">Features</Link>
          <Link href="/pricing" className="hover:text-[var(--foreground)]">Pricing</Link>
          <Link href="/#faq" className="hover:text-[var(--foreground)]">FAQ</Link>
          <Link href="/terms" className="hover:text-[var(--foreground)]">Terms</Link>
          <Link href="/privacy" className="hover:text-[var(--foreground)]">Privacy</Link>
          <Link href="/refunds" className="hover:text-[var(--foreground)]">Refunds</Link>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="hover:text-[var(--foreground)]">Contact</a>
        </nav>
      </div>
      <p className="max-w-[1200px] mx-auto px-5 sm:px-8 pb-10 text-xs leading-relaxed text-[var(--fg-subtle)]">
        TradeTrackr is a journaling and analytics tool. It does not provide financial advice. Trading involves substantial risk of loss. Prop firm names are trademarks of their owners and are used only to describe compatibility.
      </p>
    </footer>
  )
}
