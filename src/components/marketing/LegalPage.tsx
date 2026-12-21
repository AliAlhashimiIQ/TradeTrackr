import React from 'react'
import { SiteHeader, SiteFooter } from './SiteChrome'
import { LEGAL_UPDATED } from '@/lib/site'

export function LegalPage({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <SiteHeader />
      <main id="main-content" className="max-w-3xl mx-auto px-5 sm:px-8 py-16 sm:py-24">
        <p className="text-[13px] text-[var(--fg-muted)]">Last updated {LEGAL_UPDATED}</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-[-0.03em]">{title}</h1>
        <p className="mt-4 text-lg leading-relaxed text-[var(--fg-muted)]">{intro}</p>
        <div className="legal-prose mt-12">{children}</div>
      </main>
      <SiteFooter />
    </div>
  )
}
