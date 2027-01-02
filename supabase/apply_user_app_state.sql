-- 端末間で軸・Why・Shape の進み具合を同期するためのキー値ストア
create table if not exists public.user_app_state (
  user_id uuid not null references auth.users (id) on delete cascade,
  key text not null,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.user_app_state enable row level security;

drop policy if exists "user_app_state_select_own" on public.user_app_state;
create policy "user_app_state_select_own" on public.user_app_state
  for select using (auth.uid() = user_id);
drop policy if exists "user_app_state_insert_own" on public.user_app_state;
create policy "user_app_state_insert_own" on public.user_app_state
  for insert with check (auth.uid() = user_id);
drop policy if exists "user_app_state_update_own" on public.user_app_state;
create policy "user_app_state_update_own" on public.user_app_state
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "user_app_state_delete_own" on public.user_app_state;
create policy "user_app_state_delete_own" on public.user_app_state
  for delete using (auth.uid() = user_id);
