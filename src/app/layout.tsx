import './globals.css'
import type { Metadata } from 'next'
import { IBM_Plex_Sans, Schibsted_Grotesk } from 'next/font/google'
import ClientNetworkWrapper from '@/components/common/ClientNetworkWrapper'
import PageTransitionProvider from '@/providers/PageTransitionProvider'
import { Providers } from '@/providers/Providers'
import ToastProvider from '@/components/ui/ToastProvider'

// UI + figures: IBM Plex Sans has true tabular numerals and an institutional voice.
const plex = IBM_Plex_Sans({
  subsets: ['latin'],
  variable: '--font-ui',
  display: 'swap',
  weight: ['400', '500', '600', '700'],
})

// Headlines: Schibsted Grotesk, a sharp editorial grotesque used with restraint.
const schibsted = Schibsted_Grotesk({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
})

const description =
  'The trading journal for funded and prop firm traders. Import from MT4/MT5, see the dollar cost of every rule you break, and stay inside your drawdown limits.'

export const metadata: Metadata = {
  title: 'TradeTrackr: the trading journal for funded traders',
  description,
  openGraph: {
    title: 'TradeTrackr: the trading journal for funded traders',
    description,
    url: 'https://tradetrackr.com',
    siteName: 'TradeTrackr',
    images: [
      {
        url: 'https://tradetrackr.com/og-image.jpg',
        width: 1200,
        height: 630,
        alt: 'TradeTrackr Dashboard Preview',
      },
    ],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'TradeTrackr: the trading journal for funded traders',
    description,
    images: ['https://tradetrackr.com/og-image.jpg'],
    creator: '@TradeTrackr',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={`${plex.variable} ${schibsted.variable} font-sans antialiased min-h-screen flex flex-col`}>
        <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[9999] focus:px-4 focus:py-2 focus:bg-brand-600 focus:text-white focus:rounded-md">
          Skip to main content
        </a>
        <Providers>
          <PageTransitionProvider>
            {children}
          </PageTransitionProvider>
          <ClientNetworkWrapper />
          <ToastProvider />
        </Providers>
      </body>
    </html>
  )
}
