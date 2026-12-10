import type { Metadata } from 'next'
import LegalPage, { type LegalSection } from '@/components/legal/LegalPage'

export const metadata: Metadata = {
  title: 'Privacy policy | TradeTrackr',
  description: 'Draft privacy policy for TradeTrackr. Placeholder text until the final version is published.',
  // Placeholder content: keep out of search results until the real policy is published.
  robots: { index: false, follow: true },
}

const SECTIONS: LegalSection[] = [
  {
    id: 'who-we-are',
    title: 'Who we are',
    placeholder:
      'The company responsible for personal data collected through TradeTrackr, and how to contact it about privacy.',
    toConfirm: ['[Company legal name]', '[Registered address]', '[Privacy contact email]', '[Data protection officer or EU/UK representative, if required]'],
  },
  {
    id: 'what-we-collect',
    title: 'What we collect',
    placeholder:
      'The categories of data collected: account details, trades and journal entries, imported files, broker connection details, payment records, and usage data.',
  },
  {
    id: 'how-we-use-it',
    title: 'How we use it',
    placeholder: 'What each category of data is used for, and the legal basis for each use where that is required.',
  },
  {
    id: 'service-providers',
    title: 'Service providers',
    placeholder: 'Which third parties process personal data on the operator’s behalf, what they receive, and why.',
    toConfirm: [
      'The current code sends user data to these services. Confirm each one and describe what it receives:',
      'Supabase: sign-in, database and file storage',
      'OpenAI: AI chat and trade analysis features',
      'MetaApi: optional MT4/MT5 broker sync',
      'Stripe: payments and subscriptions',
      'Resend: email, including the weekly digest',
      'Any hosting, analytics or error-tracking provider used in production',
    ],
  },
  {
    id: 'cookies',
    title: 'Cookies and similar technologies',
    placeholder: 'Which cookies and local storage the site uses, what they are for, and how users can control them.',
  },
  {
    id: 'retention',
    title: 'How long we keep data',
    placeholder: 'How long each category of data is kept, and what happens to it when an account is closed.',
  },
  {
    id: 'security',
    title: 'Security',
    placeholder: 'A description of how data is protected, written only once the measures in place have been confirmed.',
  },
  {
    id: 'international-transfers',
    title: 'International transfers',
    placeholder: 'Where data is stored and processed, and the safeguards used for any transfers between countries.',
    toConfirm: ['[Hosting and database regions]'],
  },
  {
    id: 'your-rights',
    title: 'Your rights',
    placeholder: 'The privacy rights available to users and how to exercise them.',
  },
  {
    id: 'children',
    title: 'Children',
    placeholder: 'The minimum age for using the service.',
  },
  {
    id: 'changes',
    title: 'Changes to this policy',
    placeholder: 'How users will be told about changes to this policy.',
  },
  {
    id: 'contact',
    title: 'Contact',
    placeholder: 'How to reach the operator about privacy, and the right to complain to a data protection authority where that applies.',
    toConfirm: ['[Privacy contact email]', '[Postal address, if required]'],
  },
]

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      path="/privacy"
      intro="This policy will explain what personal data TradeTrackr collects, how it is used, who it is shared with, and the choices you have. The final text is still being prepared."
      sections={SECTIONS}
    />
  )
}
