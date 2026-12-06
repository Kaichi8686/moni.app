-- プロジェクトごとのオフィスビル（ポイント・拡張・家具）とアバター見た目
-- Supabase SQL Editor で apply_projects_feature.sql / apply_profiles_avatar_url.sql の後に実行

-- プロフィール: オフィス用アバター見た目（髪型・肌・目・鼻・口・服・ズボン）
alter table public.profiles
  add column if not exists avatar_look jsonb not null default '{}'::jsonb;

-- プロジェクトオフィス状態（プロジェクトあたり1行）
create table if not exists public.project_offices (
  project_id uuid primary key references public.projects (id) on delete cascade,
  points integer not null default 0 check (points >= 0),
  total_earned integer not null default 0 check (total_earned >= 0),
  expansion_level integer not null default 0 check (expansion_level >= 0),
  purchased_items jsonb not null default '[]'::jsonb,
  placed_items jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.project_offices
  add column if not exists total_earned integer not null default 0;

create index if not exists project_offices_points_idx on public.project_offices (points desc);

alter table public.project_offices enable row level security;

drop policy if exists "project_offices select members" on public.project_offices;
create policy "project_offices select members"
  on public.project_offices for select
  using (
    exists (
      select 1 from public.project_members m
      where m.project_id = project_offices.project_id and m.user_id = auth.uid()
    )
    or exists (
      select 1 from public.projects p
      where p.id = project_offices.project_id and p.owner_id = auth.uid()
    )
  );

drop policy if exists "project_offices insert members" on public.project_offices;
create policy "project_offices insert members"
  on public.project_offices for insert
  with check (
    exists (
      select 1 from public.project_members m
      where m.project_id = project_offices.project_id and m.user_id = auth.uid()
    )
    or exists (
      select 1 from public.projects p
      where p.id = project_offices.project_id and p.owner_id = auth.uid()
    )
  );

drop policy if exists "project_offices update members" on public.project_offices;
create policy "project_offices update members"
  on public.project_offices for update
  using (
    exists (
      select 1 from public.project_members m
      where m.project_id = project_offices.project_id and m.user_id = auth.uid()
    )
    or exists (
      select 1 from public.projects p
      where p.id = project_offices.project_id and p.owner_id = auth.uid()
    )
  );

-- Realtime Presence はクライアントチャネルのみ。テーブル変更の配信は任意。
do $$
begin
  begin
    alter publication supabase_realtime add table public.project_offices;
  exception
    when duplicate_object then null;
    when undefined_object then null;
  end;
end $$;
