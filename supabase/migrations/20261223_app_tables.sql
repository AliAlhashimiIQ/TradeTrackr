-- Tables and columns the app uses that schema.sql never created:
-- strategies (Playbook), trades.strategy, daily_journals (Journal),
-- trading_accounts.initial_balance and the saved state of a backtest.
-- Safe to run again, and safe on a database that already has some of them.

-- ── 1. Setups (Playbook) ──────────────────────────────────────────────────
create table if not exists public.strategies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  color text default '#1489ef',
  description text,
  rules text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists idx_strategies_user_id on public.strategies (user_id);
alter table public.strategies enable row level security;

drop policy if exists "strategies_own" on public.strategies;
create policy "strategies_own" on public.strategies
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

alter table public.trades add column if not exists strategy text;
create index if not exists idx_trades_user_strategy on public.trades (user_id, strategy);

alter table public.tags add column if not exists description text;
alter table public.tags add column if not exists rules text;

-- ── 2. Journal: one entry per trader per day ──────────────────────────────
create table if not exists public.daily_journals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  market_bias text,
  confidence_rating smallint,
  daily_goal text,
  key_levels text,
  economic_notes text,
  discipline_grade text,
  post_market_reflection text,
  rules_checklist jsonb default '[]'::jsonb,
  chart_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists daily_journals_user_date on public.daily_journals (user_id, date);
alter table public.daily_journals enable row level security;

drop policy if exists "daily_journals_own" on public.daily_journals;
create policy "daily_journals_own" on public.daily_journals
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ── 3. Accounts: the balance the account started with ─────────────────────
alter table public.trading_accounts add column if not exists initial_balance numeric(15, 2);

-- ── 4. Backtests: drawings, pending orders, indicators, risk per trade ────
alter table public.backtest_sessions add column if not exists description text;
alter table public.backtest_sessions add column if not exists strategy text;
alter table public.backtest_sessions add column if not exists drawings jsonb;
alter table public.backtest_sessions add column if not exists pending_orders jsonb;
alter table public.backtest_sessions add column if not exists indicators_config jsonb;
alter table public.backtest_trades add column if not exists risk_percent numeric;
alter table public.backtest_trades add column if not exists risk_amount numeric;
alter table public.backtest_trades add column if not exists r_multiple numeric;
alter table public.backtest_trades add column if not exists close_reason text;
