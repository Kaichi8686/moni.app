-- 端末をまたぐ個人の根っこ/Why 状態
-- Supabase SQL Editor で1回実行（何度実行しても安全）
-- 他人からは読めない。本人だけが読み書きする。

create table if not exists public.user_client_states (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind),
  constraint user_client_states_kind_check check (kind in ('axis', 'why'))
);

alter table public.user_client_states
  drop constraint if exists user_client_states_kind_check;

alter table public.user_client_states
  add constraint user_client_states_kind_check check (kind in ('axis', 'why'));

comment on table public.user_client_states is 'ログイン中ユーザーの端末横断作業状態。axis は根っこ、why は旧 Why フロー。';

alter table public.user_client_states enable row level security;

revoke all on table public.user_client_states from public, anon;
revoke truncate, references, trigger on table public.user_client_states from authenticated;
grant select, insert, update, delete on table public.user_client_states to authenticated;
grant select, insert, update, delete on table public.user_client_states to service_role;

drop policy if exists "own client state select" on public.user_client_states;
create policy "own client state select"
  on public.user_client_states
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "own client state insert" on public.user_client_states;
create policy "own client state insert"
  on public.user_client_states
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "own client state update" on public.user_client_states;
create policy "own client state update"
  on public.user_client_states
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "own client state delete" on public.user_client_states;
create policy "own client state delete"
  on public.user_client_states
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
