import type { Metadata } from 'next'
import { LegalPage } from '@/components/marketing/LegalPage'
import { SUPPORT_EMAIL } from '@/lib/site'
import { TRIAL_DAYS } from '@/lib/plans'

export const metadata: Metadata = {
  title: 'Refund Policy | TradeTrackr',
  description: 'Free trial, cancellation and refunds for TradeTrackr subscriptions.',
  alternates: { canonical: '/refunds' },
}

export default function RefundsPage() {
  return (
    <LegalPage
      title="Refund Policy"
      intro="Short version: try it free, cancel any time, and if a charge doesn't feel fair, ask us within 14 days."
    >
      <h2>Free trial</h2>
      <p>
        Pro and Prop start with a {TRIAL_DAYS}-day free trial. Cancel before it ends and you are never charged.
      </p>

      <h2>Cancelling</h2>
      <p>
        Cancel any time in Settings, under Plan and billing, with the Manage billing button. Your plan stays active until the end of the period you have paid for and then
        moves to Free. Your trades are not deleted.
      </p>

      <h2>Refunds</h2>
      <ul>
        <li><strong>First payment, monthly or yearly:</strong> email us within 14 days of the charge for a full refund, no questions asked.</li>
        <li><strong>Renewals:</strong> if a renewal went through that you meant to cancel, email us within 14 days and we will refund it as long as the plan hasn&apos;t been used since.</li>
        <li><strong>Service problems:</strong> if TradeTrackr was unavailable or a paid feature didn&apos;t work for a meaningful part of your billing period, we will refund that period.</li>
      </ul>
      <p>
        Refunds go back to the original payment method and usually arrive in 5–10 business days. This policy does not limit any statutory right
        to cancel or get a refund that you have under the law where you live.
      </p>

      <h2>How to ask</h2>
      <p>
        Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> from the address on your account and tell us which charge it is about.
      </p>
    </LegalPage>
  )
}
