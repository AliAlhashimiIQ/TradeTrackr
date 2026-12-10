import type { Metadata } from 'next'
import LegalPage, { type LegalSection } from '@/components/legal/LegalPage'

export const metadata: Metadata = {
  title: 'Terms of service | TradeTrackr',
  description: 'Draft terms of service for TradeTrackr. Placeholder text until the final version is published.',
  // Placeholder content: keep out of search results until the real terms are published.
  robots: { index: false, follow: true },
}

const SECTIONS: LegalSection[] = [
  {
    id: 'who-we-are',
    title: 'Who we are',
    placeholder:
      'The legal name of the company that operates TradeTrackr, where it is registered, and how to contact it.',
    toConfirm: ['[Company legal name]', '[Registered address]', '[Company or registration number, if any]', '[Contact email]'],
  },
  {
    id: 'accepting-these-terms',
    title: 'Accepting these terms',
    placeholder:
      'When these terms apply, who may use the service (for example any minimum age), and what happens if someone does not agree.',
  },
  {
    id: 'your-account',
    title: 'Your account',
    placeholder:
      'What users are responsible for when they create and use an account, including keeping sign-in details safe.',
  },
  {
    id: 'acceptable-use',
    title: 'Acceptable use',
    placeholder: 'What users may and may not do with the service.',
  },
  {
    id: 'your-content',
    title: 'Your trades and content',
    placeholder:
      'Who owns the trades, notes, screenshots and imports users add, and what rights the operator needs to store and display them.',
  },
  {
    id: 'broker-connections',
    title: 'Broker and third-party connections',
    placeholder:
      'How optional broker sync and imports work, and what the operator is and is not responsible for when third-party services are involved.',
  },
  {
    id: 'plans-and-billing',
    title: 'Plans, billing and refunds',
    placeholder: 'Paid plans, how billing and renewals work, how to cancel, and the refund policy.',
    toConfirm: ['Plan names and prices', 'Renewal and cancellation terms', 'Refund policy'],
  },
  {
    id: 'not-financial-advice',
    title: 'Not financial advice',
    placeholder:
      'That TradeTrackr is a journaling and analytics tool, how its statistics, prop firm rule tracking and AI features should and should not be relied on, and the risks of trading.',
  },
  {
    id: 'liability',
    title: 'Disclaimers and limits of liability',
    placeholder: 'Any warranties, disclaimers and limits of liability, as written or reviewed by a qualified lawyer.',
  },
  {
    id: 'ending-your-account',
    title: 'Ending your account',
    placeholder: 'How users can close their account, when the operator may suspend or close one, and what happens to the data.',
  },
  {
    id: 'changes',
    title: 'Changes to these terms',
    placeholder: 'How users will be told about changes to these terms.',
  },
  {
    id: 'governing-law',
    title: 'Governing law',
    placeholder: 'Which country or state’s law applies and where disputes are handled.',
    toConfirm: ['[Governing law and jurisdiction]'],
  },
  {
    id: 'contact',
    title: 'Contact',
    placeholder: 'How to reach the operator about these terms.',
    toConfirm: ['[Contact email]', '[Postal address, if required]'],
  },
]

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of service"
      path="/terms"
      intro="These terms will describe the agreement between you and the operator of TradeTrackr when you use the website and app. The final text is still being prepared."
      sections={SECTIONS}
    />
  )
}
