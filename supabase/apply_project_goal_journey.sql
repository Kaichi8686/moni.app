-- 大きな目標 → 賛同 → 細かな目標 → 希望グループ → リーダーが課題を決めて割り振る
-- 再実行可。Supabase SQL Editor で実行する。

create table if not exists public.project_goal_journeys (
  project_id uuid primary key references public.projects (id) on delete cascade,
  big_goal text not null default '',
  stage text not null default 'gather'
    check (stage in ('gather', 'subgoals', 'groups', 'challenges', 'active')),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_goal_endorsements (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

create table if not exists public.project_subgoals (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null check (length(btrim(title)) > 0),
  created_by uuid not null references auth.users (id) on delete cascade,
  sort_order integer not null default 0,
  leader_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_project_subgoals_project_order
  on public.project_subgoals (project_id, sort_order);

create table if not exists public.project_subgoal_members (
  project_id uuid not null references public.projects (id) on delete cascade,
  subgoal_id uuid not null references public.project_subgoals (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

create index if not exists idx_project_subgoal_members_subgoal
  on public.project_subgoal_members (subgoal_id);

create table if not exists public.project_goal_challenges (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  subgoal_id uuid not null references public.project_subgoals (id) on delete cascade,
  title text not null check (length(btrim(title)) > 0),
  detail text not null default '',
  assignee_id uuid references auth.users (id) on delete set null,
  created_by uuid not null references auth.users (id) on delete cascade,
  status text not null default 'open' check (status in ('open', 'done')),
  merged_into uuid references public.project_goal_challenges (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_project_goal_challenges_subgoal
  on public.project_goal_challenges (subgoal_id, created_at);

create table if not exists public.project_goal_challenge_notes (
  challenge_id uuid not null references public.project_goal_challenges (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  note text not null default '',
  created_at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);

create or replace function public.project_subgoal_set_leader_on_join()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.project_subgoals
  set leader_id = new.user_id
  where id = new.subgoal_id
    and leader_id is null;
  return new;
end;
$$;

drop trigger if exists trg_project_subgoal_set_leader on public.project_subgoal_members;
create trigger trg_project_subgoal_set_leader
after insert on public.project_subgoal_members
for each row execute function public.project_subgoal_set_leader_on_join();

create or replace function public.project_subgoal_reassign_leader_on_leave()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.project_subgoals s
  set leader_id = (
    select m.user_id
    from public.project_subgoal_members m
    where m.subgoal_id = old.subgoal_id
    order by m.joined_at
    limit 1
  )
  where s.id = old.subgoal_id
    and s.leader_id = old.user_id;
  return old;
end;
$$;

drop trigger if exists trg_project_subgoal_reassign_leader on public.project_subgoal_members;
create trigger trg_project_subgoal_reassign_leader
after delete on public.project_subgoal_members
for each row execute function public.project_subgoal_reassign_leader_on_leave();

alter table public.project_goal_journeys enable row level security;
alter table public.project_goal_endorsements enable row level security;
alter table public.project_subgoals enable row level security;
alter table public.project_subgoal_members enable row level security;
alter table public.project_goal_challenges enable row level security;
alter table public.project_goal_challenge_notes enable row level security;

drop policy if exists "goal journeys read members" on public.project_goal_journeys;
drop policy if exists "goal journeys write owner" on public.project_goal_journeys;
create policy "goal journeys read members" on public.project_goal_journeys for select using (
  project_id in (select project_id from public.project_members where user_id = auth.uid())
);
create policy "goal journeys write owner" on public.project_goal_journeys for all using (
  exists (
    select 1 from public.projects p
    where p.id = project_goal_journeys.project_id and p.owner_id = auth.uid()
  )
) with check (
  exists (
    select 1 from public.projects p
    where p.id = project_goal_journeys.project_id and p.owner_id = auth.uid()
  )
);

drop policy if exists "goal endorsements read members" on public.project_goal_endorsements;
drop policy if exists "goal endorsements write self" on public.project_goal_endorsements;
create policy "goal endorsements read members" on public.project_goal_endorsements for select using (
  project_id in (select project_id from public.project_members where user_id = auth.uid())
);
create policy "goal endorsements write self" on public.project_goal_endorsements for all using (
  user_id = auth.uid()
  and project_id in (select project_id from public.project_members where user_id = auth.uid())
) with check (
  user_id = auth.uid()
  and project_id in (select project_id from public.project_members where user_id = auth.uid())
);

drop policy if exists "subgoals read members" on public.project_subgoals;
drop policy if exists "subgoals insert members" on public.project_subgoals;
drop policy if exists "subgoals update owner or leader" on public.project_subgoals;
drop policy if exists "subgoals delete owner" on public.project_subgoals;
create policy "subgoals read members" on public.project_subgoals for select using (
  project_id in (select project_id from public.project_members where user_id = auth.uid())
);
create policy "subgoals insert members" on public.project_subgoals for insert with check (
  created_by = auth.uid()
  and project_id in (select project_id from public.project_members where user_id = auth.uid())
);
create policy "subgoals update owner or leader" on public.project_subgoals for update using (
  exists (
    select 1 from public.projects p
    where p.id = project_subgoals.project_id and p.owner_id = auth.uid()
  )
  or leader_id = auth.uid()
) with check (
  project_id in (select project_id from public.project_members where user_id = auth.uid())
);
create policy "subgoals delete owner" on public.project_subgoals for delete using (
  exists (
    select 1 from public.projects p
    where p.id = project_subgoals.project_id and p.owner_id = auth.uid()
  )
);

drop policy if exists "subgoal members read members" on public.project_subgoal_members;
drop policy if exists "subgoal members write self" on public.project_subgoal_members;
create policy "subgoal members read members" on public.project_subgoal_members for select using (
  project_id in (select project_id from public.project_members where user_id = auth.uid())
);
create policy "subgoal members write self" on public.project_subgoal_members for all using (
  user_id = auth.uid()
  and project_id in (select project_id from public.project_members where user_id = auth.uid())
) with check (
  user_id = auth.uid()
  and project_id in (select project_id from public.project_members where user_id = auth.uid())
  and exists (
    select 1 from public.project_subgoals s
    where s.id = project_subgoal_members.subgoal_id
      and s.project_id = project_subgoal_members.project_id
  )
);

drop policy if exists "goal challenges read members" on public.project_goal_challenges;
drop policy if exists "goal challenges insert group" on public.project_goal_challenges;
drop policy if exists "goal challenges update leader or assignee" on public.project_goal_challenges;
create policy "goal challenges read members" on public.project_goal_challenges for select using (
  project_id in (select project_id from public.project_members where user_id = auth.uid())
);
create policy "goal challenges insert group" on public.project_goal_challenges for insert with check (
  created_by = auth.uid()
  and exists (
    select 1 from public.project_subgoal_members m
    where m.subgoal_id = project_goal_challenges.subgoal_id
      and m.user_id = auth.uid()
  )
);
create policy "goal challenges update leader or assignee" on public.project_goal_challenges for update using (
  assignee_id = auth.uid()
  or exists (
    select 1 from public.project_subgoals s
    where s.id = project_goal_challenges.subgoal_id and s.leader_id = auth.uid()
  )
) with check (
  project_id in (select project_id from public.project_members where user_id = auth.uid())
);

drop policy if exists "goal challenge notes read members" on public.project_goal_challenge_notes;
drop policy if exists "goal challenge notes write self" on public.project_goal_challenge_notes;
create policy "goal challenge notes read members" on public.project_goal_challenge_notes for select using (
  exists (
    select 1
    from public.project_goal_challenges c
    join public.project_members m on m.project_id = c.project_id
    where c.id = project_goal_challenge_notes.challenge_id
      and m.user_id = auth.uid()
  )
);
create policy "goal challenge notes write self" on public.project_goal_challenge_notes for all using (
  user_id = auth.uid()
) with check (
  user_id = auth.uid()
  and exists (
    select 1
    from public.project_goal_challenges c
    join public.project_subgoal_members gm on gm.subgoal_id = c.subgoal_id
    where c.id = project_goal_challenge_notes.challenge_id
      and gm.user_id = auth.uid()
  )
);

-- 2026-10-30 以降、新しい表は明示的な GRANT がないと Data API から見えない
grant select, insert, update, delete on public.project_goal_journeys to authenticated, service_role;
grant select, insert, update, delete on public.project_goal_endorsements to authenticated, service_role;
grant select, insert, update, delete on public.project_subgoals to authenticated, service_role;
grant select, insert, update, delete on public.project_subgoal_members to authenticated, service_role;
grant select, insert, update, delete on public.project_goal_challenges to authenticated, service_role;
grant select, insert, update, delete on public.project_goal_challenge_notes to authenticated, service_role;
