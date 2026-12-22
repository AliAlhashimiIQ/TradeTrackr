# Launch checklist

The steps to take TradeTrackr from this repository to taking payments. Do them in order. Each step says where to click.

## 1. Supabase (database and logins)

1. Create a project at supabase.com. Pick the region closest to your users.
2. In **SQL Editor**, run these files in this order:
   1. `supabase/schema.sql`
   2. `supabase/add_accounts_schema.sql`
   3. `supabase/add_backtesting_schema.sql`
   4. `supabase/migrations/20261221_billing_and_plan_limits.sql` (plan limits, and stops users changing their own plan)
   5. `supabase/migrations/20261222_feature_waitlist.sql`
   6. `supabase/migrations/20261223_app_tables.sql` (setups, journal, starting balances and chart replay; without it, saving any of these fails)

   The three migration files are safe to run twice. **Already have a live database? Run file 6 there too.**
3. **Authentication → URL Configuration**:
   - Set **Site URL** to `https://yourdomain.com`.
   - Add `https://yourdomain.com/**` to **Redirect URLs**.
4. **Authentication → Emails**: set up custom SMTP (for example Resend) and edit the confirmation and reset emails. Supabase's built-in mailer only sends a few emails an hour, which is not enough for real signups.
5. **Project Settings → API**: copy the URL, the anon key and the service role key into your environment variables (step 4). The service role key is server-only.

## 2. Stripe (payments)

1. Create a Stripe account. Finish **Activate payments**, which asks for business details and a bank account. You can't take live payments until this is done.
2. **Developers → API keys**: copy the secret key into `STRIPE_SECRET_KEY`. Use the `sk_test_` key first, then switch to `sk_live_`.
3. **Developers → Webhooks → Add endpoint**:
   - URL: `https://yourdomain.com/api/billing/webhook`
   - Events:
     - `checkout.session.completed`
     - `customer.subscription.created`
     - `customer.subscription.updated`
     - `customer.subscription.deleted`
     - `invoice.payment_failed`
   - Copy the signing secret into `STRIPE_WEBHOOK_SECRET`.
4. **Settings → Billing → Customer portal**: turn it on and allow customers to:
   - Cancel subscriptions.
   - Switch plans (add the Pro and Prop products once they exist, see step 5).
   - Update payment methods.
   - View invoices.

   The "Manage billing" button in the app opens this portal.
5. **Settings → Billing → Subscriptions and emails**:
   - Turn on **Send emails about upcoming renewals** and **Send a reminder email 7 days before a trial ends**.
   - Turn on failed payment emails and **Smart Retries**.

   The refund page says users can cancel before a trial ends, so they need that reminder.
6. Prices: by default checkout charges what `src/lib/plans.ts` says.
   - Pro: $10 a month or $96 a year.
   - Prop: $30 a month or $288 a year.
   - Every paid plan has a 7-day trial.

   To manage prices in Stripe instead, create the products and prices there and set the four `STRIPE_PRICE_*` variables. Either way, the numbers in `plans.ts` are what the site shows, so keep the two the same.
7. Coupons: checkout accepts promotion codes. Create them under **Product catalog → Coupons**.
8. Tax: if you need to charge VAT or sales tax, turn on **Stripe Tax**. Then add `automatic_tax: { enabled: true }` in `src/app/api/billing/checkout/route.ts`.

Test the whole flow with test keys and the card `4242 4242 4242 4242`:
1. Sign up.
2. Upgrade.
3. Confirm Settings → Billing shows the plan.
4. Cancel in the portal.
5. Confirm the app goes back to Free.

## 3. Other services

| Service | Needed for | Variable |
|---|---|---|
| OpenAI | AI coach (Prop plan) | `OPENAI_API_KEY` |
| MetaApi | MT4/MT5 broker sync (Pro and Prop) | `META_API_TOKEN` |
| Resend | Weekly email digest | `RESEND_API_KEY`, `EMAIL_FROM` (on a domain you verified in Resend) |
| Twelve Data | Chart candles for replay | `TWELVE_DATA_API_KEY` |
| Trading Economics | Economic calendar | `TRADING_ECONOMICS_API_KEY` |

Paid plans list the AI coach and broker sync as features. Don't take live payments until `OPENAI_API_KEY` and `META_API_TOKEN` are set and you have tried both features once.

## 4. Hosting (Vercel)

1. Import the GitHub repository at vercel.com.
2. Add every variable from `.env.example` under **Settings → Environment Variables**:
   - Set `NEXT_PUBLIC_SITE_URL` to your real domain. Link previews, the sitemap and Stripe return links use it.
   - Generate `DB_ENCRYPTION_KEY` and `CRON_SECRET` with `openssl rand -hex 32`.
   - Don't change `DB_ENCRYPTION_KEY` after launch, or saved broker passwords can't be read.
3. **Settings → Domains**: add your domain.
4. `vercel.json` schedules the weekly digest for Mondays at 08:00 UTC. Vercel sends `CRON_SECRET` automatically. Users who turn off "Weekly report" in Settings don't get it.

## 5. Legal and business

- The Terms, Privacy and Refund pages (`/terms`, `/privacy`, `/refunds`) are a solid starting draft, not legal advice. Have a lawyer in your country read them before launch, especially:
  - the trading disclaimer;
  - data processors (Supabase, Stripe, OpenAI, MetaApi, Resend, Vercel);
  - refund terms for your customers' countries (the EU and UK have their own cancellation rules).
- Set `NEXT_PUBLIC_COMPANY_NAME` to your legal business name and `NEXT_PUBLIC_SUPPORT_EMAIL` to an inbox you read. Both appear on the legal pages and in the footer.
- Edit `LEGAL_UPDATED` in `src/lib/site.ts` whenever you change those pages.
- Stripe requires a business name, a support contact, a refund policy and terms on your site. They're all there once the variables above are set.

## 6. Before you announce

- [ ] Sign up with a new email, confirm it, and log a trade.
- [ ] On Free, log 25 trades and check that the 26th is blocked with an upgrade prompt.
- [ ] Upgrade with a real card, then refund yourself in Stripe.
- [ ] Settings → Data and export: download your data, then delete a test account.
- [ ] Share the homepage link in a chat app and check the preview image.
- [ ] Submit `https://yourdomain.com/sitemap.xml` in Google Search Console.

## Known gaps

- **Chart replay** needs prices. Without `TWELVE_DATA_API_KEY` it uses Yahoo, which only goes back a few days for 1-minute candles and about two months for 5 to 15-minute ones. Gold and silver then come from futures, and the page says so. Before launch, open one session for each market you advertise and check that candles load.
- **public/uploads** holds about 228 MB of `.webm` videos. They are publicly served and nothing in the app links to them. Review and remove them if they aren't meant to be public.
- `npm run lint` fails because of an older ESLint config, so it doesn't run in the build. Fix it when there's time.
