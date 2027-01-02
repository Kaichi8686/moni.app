-- マイブックの予定（個人カレンダー）— Supabase SQL Editor で1回実行（何度実行しても安全）

create table if not exists public.my_book_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_date date not null,
  plan_time text not null default '',
  title text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists my_book_plans_user_date_idx
  on public.my_book_plans (user_id, plan_date);

alter table public.my_book_plans enable row level security;

drop policy if exists "my book plans select own" on public.my_book_plans;
create policy "my book plans select own" on public.my_book_plans for select using (auth.uid() = user_id);

drop policy if exists "my book plans insert own" on public.my_book_plans;
create policy "my book plans insert own" on public.my_book_plans for insert with check (auth.uid() = user_id);

drop policy if exists "my book plans update own" on public.my_book_plans;
create policy "my book plans update own" on public.my_book_plans for update using (auth.uid() = user_id);

drop policy if exists "my book plans delete own" on public.my_book_plans;
create policy "my book plans delete own" on public.my_book_plans for delete using (auth.uid() = user_id);
