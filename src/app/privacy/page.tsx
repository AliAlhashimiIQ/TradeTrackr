import type { Metadata } from 'next'
import { LegalPage } from '@/components/marketing/LegalPage'
import { COMPANY_NAME, SUPPORT_EMAIL } from '@/lib/site'

export const metadata: Metadata = {
  title: 'Privacy Policy | TradeTrackr',
  description: 'What TradeTrackr collects, why, who processes it and how to delete it.',
  alternates: { canonical: '/privacy' },
}

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro={`${COMPANY_NAME} runs TradeTrackr and is responsible for your personal data. We collect what the journal needs to work, we don't sell it, and you can export or delete it at any time.`}
    >
      <h2>What we collect</h2>
      <ul>
        <li><strong>Account details:</strong> your email address, name if you give it, and your password (stored hashed by our authentication provider; we never see it).</li>
        <li><strong>Your journal:</strong> trades, prices, sizes, notes, tags, mistakes, emotions, screenshots and videos you add or import.</li>
        <li><strong>Connected trading accounts:</strong> if you connect one, the account number, server and password. The password is encrypted before it is stored and is only used on our servers to fetch your trades.</li>
        <li><strong>Settings:</strong> currency, time zone, prop firm rules and display preferences.</li>
        <li><strong>Billing:</strong> your plan and subscription status. Card details go straight to Stripe; we never receive your card number.</li>
        <li><strong>Technical data:</strong> basic server logs (such as IP address and error messages) kept for security and troubleshooting.</li>
      </ul>

      <h2>Why we use it</h2>
      <ul>
        <li>To run the journal and show your statistics (this is the service you signed up for).</li>
        <li>To bill your subscription and send receipts.</li>
        <li>To send account emails, such as password resets and, if you turn it on, the weekly summary.</li>
        <li>To keep the service secure and fix problems.</li>
      </ul>
      <p>We don&apos;t sell your data, show you ads, or use your trades to train AI models.</p>

      <h2>Who processes it for us</h2>
      <p>We use a small number of providers, each bound to protect your data and use it only to provide their service to us:</p>
      <ul>
        <li><strong>Supabase</strong>: database, file storage and sign-in.</li>
        <li><strong>Vercel</strong>: hosting the website and app.</li>
        <li><strong>Stripe</strong>: payments and invoices.</li>
        <li><strong>OpenAI</strong>: only when you use the AI coach, the trades and question involved are sent to generate the answer. OpenAI does not use API data to train its models.</li>
        <li><strong>MetaApi</strong>: only if you connect a MetaTrader account, to read your trade history.</li>
        <li><strong>Resend</strong>: sending email.</li>
      </ul>
      <p>
        Some providers are in the United States. Where data leaves your country, it is protected by the providers&apos; standard contractual
        clauses or equivalent safeguards.
      </p>

      <h2>Cookies and storage</h2>
      <p>
        We use cookies only to keep you signed in, and your browser&apos;s local storage for preferences such as the theme. We don&apos;t use
        advertising or cross-site tracking cookies.
      </p>

      <h2>How long we keep it</h2>
      <p>
        We keep your data while your account is open. When you delete your account, your journal, files and profile are deleted straight away;
        copies in backups are removed within 30 days. Billing records are kept as long as tax law requires.
      </p>

      <h2>Your rights</h2>
      <p>
        You can see, correct, export and delete your data. Export and delete are in Settings, under Your data. You can also ask us for a copy of your data,
        object to processing, or complain to your local data protection authority. Email{' '}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> and we will reply within 30 days.
      </p>

      <h2>Children</h2>
      <p>TradeTrackr is not for anyone under 18, and we don&apos;t knowingly collect their data.</p>

      <h2>Changes</h2>
      <p>If we change this policy we will update the date at the top, and tell you by email or in the app for significant changes.</p>
    </LegalPage>
  )
}
