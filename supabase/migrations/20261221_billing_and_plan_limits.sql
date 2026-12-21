-- TradeTrackr: billing protection and plan limits
-- Run once in the Supabase SQL editor (or with `supabase db push`). Safe to run again.
--
-- 1. Users can update their own profile (settings live there), so without this a user
--    could set subscription_tier = 'prop' from the browser. Only the server (service role,
--    used by the Stripe webhook) may change billing columns now.
-- 2. Free plan limits are enforced in the database, not only in the UI:
--    25 trades per calendar month and 1 trading account (Pro: 3 accounts).
-- Keep the numbers in step with src/lib/plans.ts.

-- Is this statement coming from a signed-in browser user (not the server or the SQL editor)?
CREATE OR REPLACE FUNCTION public.tt_is_end_user_request()
RETURNS boolean
LANGUAGE sql STABLE
AS $$
  SELECT coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role')
  ) IN ('authenticated', 'anon');
$$;

-- Effective plan, mirroring resolvePlan() in src/lib/plans.ts.
CREATE OR REPLACE FUNCTION public.tt_effective_plan(uid uuid)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce((
    SELECT CASE
      WHEN p.subscription_tier IN ('pro', 'prop', 'institutional')
       AND coalesce(p.subscription_status, 'active') IN ('active', 'trialing', 'past_due')
      THEN CASE WHEN p.subscription_tier = 'institutional' THEN 'prop' ELSE p.subscription_tier END
      ELSE 'free'
    END
    FROM public.profiles p WHERE p.id = uid
  ), 'free');
$$;

-- ── 1. Billing columns are server-only ─────────────────────────────────────
CREATE OR REPLACE FUNCTION public.tt_protect_billing_columns()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NOT public.tt_is_end_user_request() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.stripe_customer_id := NULL;
    NEW.stripe_subscription_id := NULL;
    NEW.subscription_tier := 'free';
    NEW.subscription_status := 'active';
  ELSE
    NEW.stripe_customer_id := OLD.stripe_customer_id;
    NEW.stripe_subscription_id := OLD.stripe_subscription_id;
    NEW.subscription_tier := OLD.subscription_tier;
    NEW.subscription_status := OLD.subscription_status;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tt_protect_billing_columns ON public.profiles;
CREATE TRIGGER tt_protect_billing_columns
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.tt_protect_billing_columns();

-- ── 2a. Free plan: 25 trades per calendar month ───────────────────────────
CREATE OR REPLACE FUNCTION public.tt_enforce_trade_limit()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  month_count integer;
BEGIN
  IF NOT public.tt_is_end_user_request() OR NEW.user_id IS NULL THEN
    RETURN NEW;
  END IF;
  IF public.tt_effective_plan(NEW.user_id) <> 'free' THEN
    RETURN NEW;
  END IF;

  SELECT count(*) INTO month_count
  FROM public.trades
  WHERE user_id = NEW.user_id
    AND created_at >= date_trunc('month', now());

  IF month_count >= 25 THEN
    RAISE EXCEPTION 'The Free plan includes 25 trades a month. Upgrade to Pro for unlimited trades.'
      USING ERRCODE = 'P0001', HINT = 'upgrade_required';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tt_enforce_trade_limit ON public.trades;
CREATE TRIGGER tt_enforce_trade_limit
  BEFORE INSERT ON public.trades
  FOR EACH ROW EXECUTE FUNCTION public.tt_enforce_trade_limit();

-- ── 2b. Trading accounts: Free 1, Pro 3, Prop unlimited ───────────────────
CREATE OR REPLACE FUNCTION public.tt_enforce_account_limit()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  plan text;
  max_accounts integer;
  current_count integer;
BEGIN
  IF NOT public.tt_is_end_user_request() THEN
    RETURN NEW;
  END IF;

  plan := public.tt_effective_plan(NEW.user_id);
  max_accounts := CASE plan WHEN 'free' THEN 1 WHEN 'pro' THEN 3 ELSE NULL END;
  IF max_accounts IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT count(*) INTO current_count FROM public.trading_accounts WHERE user_id = NEW.user_id;
  IF current_count >= max_accounts THEN
    RAISE EXCEPTION 'Your plan includes % trading account(s). Upgrade to add more.', max_accounts
      USING ERRCODE = 'P0001', HINT = 'upgrade_required';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tt_enforce_account_limit ON public.trading_accounts;
CREATE TRIGGER tt_enforce_account_limit
  BEFORE INSERT ON public.trading_accounts
  FOR EACH ROW EXECUTE FUNCTION public.tt_enforce_account_limit();

CREATE INDEX IF NOT EXISTS idx_trades_user_created ON public.trades (user_id, created_at);
