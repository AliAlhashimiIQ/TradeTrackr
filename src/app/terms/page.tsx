import type { Metadata } from 'next'
import Link from 'next/link'
import { LegalPage } from '@/components/marketing/LegalPage'
import { COMPANY_NAME, SUPPORT_EMAIL } from '@/lib/site'
import { TRIAL_DAYS } from '@/lib/plans'

export const metadata: Metadata = {
  title: 'Terms of Service | TradeTrackr',
  description: 'The terms for using TradeTrackr.',
  alternates: { canonical: '/terms' },
}

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      intro={`These terms are the agreement between you and ${COMPANY_NAME} ("we", "us") for using TradeTrackr. By creating an account you agree to them.`}
    >
      <h2>1. What TradeTrackr is</h2>
      <p>
        TradeTrackr is a trading journal and analytics tool. It records the trades you enter or import and shows statistics about them.
        <strong> It is not financial, investment or trading advice</strong>, and nothing in the product, including the AI coach, recommends
        that you buy or sell anything. Trading carries a high risk of loss. You are solely responsible for your trading decisions.
      </p>
      <p>
        Prop firm rules shown in TradeTrackr are summaries we keep for convenience. Firms change their rules; the firm&apos;s own terms always
        apply. We are not affiliated with any prop firm or broker named in the product.
      </p>

      <h2>2. Your account</h2>
      <ul>
        <li>You must be at least 18 years old and give accurate sign-up information.</li>
        <li>Keep your password safe. You are responsible for activity on your account.</li>
        <li>One person per account. Don&apos;t share logins.</li>
      </ul>

      <h2>3. Plans, trials and payment</h2>
      <p>
        TradeTrackr has a free plan and paid subscriptions, described on the <Link href="/pricing">pricing page</Link>. Paid plans are billed in
        advance, monthly or yearly, through our payment processor, Stripe. Prices are shown before you pay and may include taxes where required.
      </p>
      <p>
        New subscribers get a {TRIAL_DAYS}-day free trial. If you don&apos;t cancel before the trial ends, your subscription starts and your card is
        charged. Subscriptions renew automatically until you cancel. You can cancel at any time from Settings, under Plan and billing; you keep the paid plan
        until the end of the current period. Refunds are covered by our <Link href="/refunds">refund policy</Link>.
      </p>
      <p>
        We may change prices. If we do, we will tell you by email at least 30 days before the change applies to your next renewal.
      </p>

      <h2>4. Your data</h2>
      <p>
        Your trades, notes, screenshots and other content remain yours. You give us permission to store and process them only to run TradeTrackr
        for you. You can export or delete your data at any time from Settings. How we handle personal data is explained in our{' '}
        <Link href="/privacy">privacy policy</Link>.
      </p>

      <h2>5. Acceptable use</h2>
      <ul>
        <li>Don&apos;t break the law, upload malware, or try to access other people&apos;s data.</li>
        <li>Don&apos;t probe, scrape or overload the service, or try to get around plan limits.</li>
        <li>Only connect broker accounts that you own or are authorised to use.</li>
      </ul>
      <p>We may suspend accounts that break these rules.</p>

      <h2>6. Availability and changes</h2>
      <p>
        We work to keep TradeTrackr available and your data safe, but the service is provided &quot;as is&quot;. Imports, broker sync and market data
        depend on third parties and can be wrong or delayed; check important figures against your broker statement. We may change or discontinue
        features. If we shut down the service we will give at least 30 days&apos; notice so you can export your data.
      </p>

      <h2>7. Liability</h2>
      <p>
        To the extent the law allows, we are not liable for trading losses, lost profits, failed prop firm challenges or indirect damages arising
        from your use of TradeTrackr. Our total liability for any claim is limited to the amount you paid us in the 12 months before the claim.
        Nothing in these terms limits rights you have under consumer protection law that cannot be waived.
      </p>

      <h2>8. Ending the agreement</h2>
      <p>
        You can stop using TradeTrackr and delete your account at any time. We may end this agreement if you seriously breach it. Sections 1, 4, 7
        and 9 continue after it ends.
      </p>

      <h2>9. General</h2>
      <p>
        If we update these terms we will change the date at the top and, for significant changes, tell you by email or in the app. These terms are
        governed by the laws of the place where {COMPANY_NAME} is established, without affecting mandatory protections where you live.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about these terms: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
      </p>
    </LegalPage>
  )
}
