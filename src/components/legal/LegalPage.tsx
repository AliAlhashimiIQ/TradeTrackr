import Link from 'next/link'
import { Wordmark } from '@/components/ui/Logo'

export interface LegalSection {
  /** Anchor id, used for the "On this page" links. */
  id: string
  title: string
  /** What the owner needs to write for this section. Rendered as clearly marked placeholder text. */
  placeholder: string
  /** Optional facts for the owner to confirm before writing the final text. */
  toConfirm?: string[]
}

type LegalPath = '/terms' | '/privacy'

interface LegalPageProps {
  title: string
  path: LegalPath
  intro: string
  sections: LegalSection[]
}

const LEGAL_LINKS: { href: LegalPath; label: string; shortLabel: string }[] = [
  { href: '/terms', label: 'Terms of service', shortLabel: 'Terms' },
  { href: '/privacy', label: 'Privacy policy', shortLabel: 'Privacy' },
]

/**
 * Shared layout for public legal pages. The body is placeholder text until the
 * owner supplies the real content and company details.
 */
export default function LegalPage({ title, path, intro, sections }: LegalPageProps) {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <header className="border-b border-[var(--card-border)]">
        <div className="max-w-3xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" aria-label="TradeTrackr home">
            <Wordmark size={24} />
          </Link>
          <nav className="flex items-center gap-5 text-sm text-[var(--fg-muted)]" aria-label="Legal">
            {LEGAL_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={link.href === path ? 'page' : undefined}
                className={
                  link.href === path
                    ? 'text-[var(--foreground)] font-medium'
                    : 'hover:text-[var(--foreground)] transition-colors'
                }
              >
                <span className="sm:hidden">{link.shortLabel}</span>
                <span className="hidden sm:inline">{link.label}</span>
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <main id="main-content" className="max-w-3xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
        <h1 className="text-[28px] sm:text-4xl leading-tight font-semibold tracking-[-0.03em]">{title}</h1>
        <p className="mt-3 text-sm text-[var(--fg-subtle)]">Last updated: [date to be set by the owner]</p>

        <div
          role="note"
          className="mt-8 rounded-xl border border-amber-500/30 bg-amber-500/10 px-5 py-4"
        >
          <p className="text-[15px] font-semibold text-amber-700 dark:text-amber-300">
            Draft: placeholder text only
          </p>
          <p className="mt-1 text-[15px] leading-relaxed text-[var(--fg-muted)]">
            This page has not been written or reviewed yet. Nothing on it is a legal commitment by
            TradeTrackr or its operator. Each section below describes what the final version will cover.
          </p>
        </div>

        <p className="mt-8 text-[15px] leading-relaxed text-[var(--fg-muted)]">{intro}</p>

        <nav aria-label="On this page" className="card mt-8 px-5 py-4">
          <p className="text-sm font-semibold">On this page</p>
          <ol className="mt-2 grid gap-1.5 sm:grid-cols-2 text-sm text-[var(--fg-muted)] list-decimal list-inside">
            {sections.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`} className="hover:text-[var(--foreground)] transition-colors">
                  {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="mt-12 space-y-10">
          {sections.map((section, index) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`} className="scroll-mt-8">
              <h2 id={`${section.id}-title`} className="text-lg font-semibold tracking-[-0.01em]">
                <span className="text-[var(--fg-subtle)] mr-2">{index + 1}.</span>
                {section.title}
              </h2>
              <div className="mt-3 rounded-md border border-dashed border-[var(--border)] bg-[var(--surface-2)] px-4 py-3">
                <p className="text-[15px] leading-relaxed text-[var(--fg-muted)]">
                  <span className="font-semibold text-[var(--foreground)]">Placeholder. </span>
                  {section.placeholder}
                </p>
                {section.toConfirm && section.toConfirm.length > 0 && (
                  <>
                    <p className="mt-3 text-sm font-semibold text-[var(--foreground)]">For the owner to confirm</p>
                    <ul className="mt-1.5 list-disc pl-5 space-y-1 text-sm leading-relaxed text-[var(--fg-muted)]">
                      {section.toConfirm.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            </section>
          ))}
        </div>
      </main>

      <footer className="border-t border-[var(--card-border)]">
        <div className="max-w-3xl mx-auto px-5 sm:px-8 py-8 flex flex-col sm:flex-row gap-4 sm:items-center justify-between text-sm">
          <span className="text-[var(--fg-subtle)]">© {new Date().getFullYear()} [Company legal name]</span>
          <nav className="flex flex-wrap gap-x-6 gap-y-2 text-[var(--fg-muted)]" aria-label="Footer">
            <Link href="/" className="hover:text-[var(--foreground)]">Home</Link>
            {LEGAL_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className="hover:text-[var(--foreground)]">
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  )
}
