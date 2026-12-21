-- Waitlist for features that are not fully released yet (e.g. full chart replay).
-- Users can add and read only their own rows.

create table if not exists public.feature_waitlist (
  user_id uuid not null references auth.users (id) on delete cascade,
  feature text not null check (char_length(feature) between 1 and 40),
  email text not null check (char_length(email) between 3 and 320),
  created_at timestamptz not null default now(),
  primary key (user_id, feature)
);

alter table public.feature_waitlist enable row level security;

drop policy if exists "feature_waitlist_select_own" on public.feature_waitlist;
create policy "feature_waitlist_select_own" on public.feature_waitlist
  for select using (auth.uid() = user_id);

drop policy if exists "feature_waitlist_insert_own" on public.feature_waitlist;
create policy "feature_waitlist_insert_own" on public.feature_waitlist
  for insert with check (auth.uid() = user_id);

drop policy if exists "feature_waitlist_update_own" on public.feature_waitlist;
create policy "feature_waitlist_update_own" on public.feature_waitlist
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
