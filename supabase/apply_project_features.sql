-- 概要の機能リスト、課題とのひも付け、旧路線、変更履歴
-- project_issues の status に paused を足し、機能テーブルを追加する

alter table public.project_issues drop constraint if exists project_issues_status_check;
alter table public.project_issues
  add constraint project_issues_status_check
  check (status in ('backlog', 'todo', 'in_progress', 'in_review', 'done', 'cancelled', 'paused'));

create table if not exists public.project_features (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  memo text not null default '' check (char_length(memo) <= 80),
  status text not null default 'planned'
    check (status in ('planned', 'building', 'done', 'paused', 'dropped')),
  "order" integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_project_features_project_order
  on public.project_features (project_id, "order");

alter table public.project_issues
  add column if not exists feature_id uuid references public.project_features (id) on delete set null;
alter table public.project_issues
  add column if not exists paused_at timestamptz;
alter table public.project_issues
  add column if not exists paused_reason text;
alter table public.project_issues
  add column if not exists paused_from_status text;

create index if not exists idx_project_issues_feature
  on public.project_issues (project_id, feature_id);

create table if not exists public.project_feature_logs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  type text not null check (type in ('added', 'renamed', 'replaced', 'paused', 'dropped', 'status')),
  feature_id uuid references public.project_features (id) on delete set null,
  related_feature_id uuid references public.project_features (id) on delete set null,
  feature_name text not null default '',
  related_feature_name text,
  reason text check (reason is null or char_length(reason) <= 60),
  task_carried integer not null default 0,
  task_paused integer not null default 0,
  task_deleted integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_project_feature_logs_project_created
  on public.project_feature_logs (project_id, created_at desc);

alter table public.project_features enable row level security;
alter table public.project_feature_logs enable row level security;

drop policy if exists "project features read members" on public.project_features;
drop policy if exists "project features write members" on public.project_features;
drop policy if exists "project features read public project" on public.project_features;
create policy "project features read members" on public.project_features for select using (
  project_id in (select project_id from public.project_members where user_id = (select auth.uid()))
);
create policy "project features write members" on public.project_features for all using (
  project_id in (select project_id from public.project_members where user_id = (select auth.uid()))
) with check (
  project_id in (select project_id from public.project_members where user_id = (select auth.uid()))
);
create policy "project features read public project" on public.project_features for select using (
  exists (
    select 1 from public.projects p
    where p.id = project_features.project_id and p.visibility = 'public'
  )
);

drop policy if exists "project feature logs read members" on public.project_feature_logs;
drop policy if exists "project feature logs insert members" on public.project_feature_logs;
drop policy if exists "project feature logs read public project" on public.project_feature_logs;
create policy "project feature logs read members" on public.project_feature_logs for select using (
  project_id in (select project_id from public.project_members where user_id = (select auth.uid()))
);
create policy "project feature logs insert members" on public.project_feature_logs for insert with check (
  project_id in (select project_id from public.project_members where user_id = (select auth.uid()))
);
create policy "project feature logs read public project" on public.project_feature_logs for select using (
  exists (
    select 1 from public.projects p
    where p.id = project_feature_logs.project_id and p.visibility = 'public'
  )
);

grant select, insert, update, delete on public.project_features to authenticated;
grant select on public.project_features to anon;
grant select, insert on public.project_feature_logs to authenticated;
grant select on public.project_feature_logs to anon;

create or replace function public.project_member_can_edit(p_project_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select exists (
    select 1
    from public.projects p
    where p.id = p_project_id
      and (
        p.owner_id = (select auth.uid())
        or exists (
          select 1 from public.project_members m
          where m.project_id = p.id and m.user_id = (select auth.uid())
        )
      )
  );
$$;

drop function if exists public.ensure_project_features_from_overview(uuid);

create or replace function public.ensure_project_features_from_overview(p_project_id uuid, p_text text default null)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  ctx jsonb;
  raw text;
  line text;
  ord integer := 0;
  migrated text;
  field jsonb;
begin
  if not public.project_member_can_edit(p_project_id) then
    raise exception 'not allowed';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_project_id::text));

  if exists (select 1 from public.project_features where project_id = p_project_id) then
    update public.projects
      set coaching_context = coalesce(coaching_context, '{}'::jsonb) || jsonb_build_object('featuresMigratedAt', now()),
          updated_at = now()
      where id = p_project_id
        and coalesce(coaching_context->>'featuresMigratedAt', '') = '';
    return;
  end if;

  select coalesce(coaching_context, '{}'::jsonb) into ctx from public.projects where id = p_project_id;
  migrated := coalesce(ctx->>'featuresMigratedAt', '');
  if migrated <> '' then
    return;
  end if;

  if p_text is not null then
    raw := p_text;
  else
    field := ctx->'projectOverview'->'fields'->'features';
    if jsonb_typeof(field) = 'array' then
      select coalesce(string_agg(btrim(value), E'\n'), '')
        into raw
        from jsonb_array_elements_text(field) as value;
    else
      raw := coalesce(field #>> '{}', '');
    end if;
  end if;
  for line in
    select btrim(value)
    from regexp_split_to_table(raw, E'\n') as value
  loop
    line := left(line, 40);
    if line = '' then
      continue;
    end if;
    if exists (
      select 1 from public.project_features
      where project_id = p_project_id and name = line
    ) then
      continue;
    end if;
    insert into public.project_features (project_id, name, memo, status, "order")
    values (p_project_id, line, '', 'planned', ord);
    ord := ord + 1;
    exit when ord >= 10;
  end loop;

  update public.projects
    set coaching_context = coalesce(coaching_context, '{}'::jsonb) || jsonb_build_object('featuresMigratedAt', now()),
        updated_at = now()
    where id = p_project_id;
end;
$$;

create or replace function public.apply_feature_route_change(
  p_project_id uuid,
  p_feature_id uuid,
  p_action text,
  p_reason text,
  p_new_name text,
  p_existing_feature_id uuid,
  p_choices jsonb
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  feat public.project_features%rowtype;
  related public.project_features%rowtype;
  reason text := left(btrim(coalesce(p_reason, '')), 60);
  new_name text := left(btrim(coalesce(p_new_name, '')), 40);
  choice text;
  issue_row public.project_issues%rowtype;
  carried integer := 0;
  paused_count integer := 0;
  deleted_count integer := 0;
  active_count integer;
  log_type text;
  next_status text;
begin
  if not public.project_member_can_edit(p_project_id) then
    raise exception 'not allowed';
  end if;
  if p_action not in ('pause', 'drop', 'replace') then
    raise exception 'unknown action';
  end if;

  select * into feat from public.project_features
    where id = p_feature_id and project_id = p_project_id
    for update;
  if not found then
    raise exception 'feature not found';
  end if;

  if p_action = 'replace' then
    log_type := 'replaced';
    if p_existing_feature_id is not null then
      select * into related from public.project_features
        where id = p_existing_feature_id and project_id = p_project_id
        for update;
      if not found or related.id = feat.id then
        raise exception 'replacement not found';
      end if;
      if related.status not in ('planned', 'building', 'done') then
        select count(*) into active_count from public.project_features
          where project_id = p_project_id
            and id <> feat.id
            and status in ('planned', 'building', 'done');
        if active_count >= 10 then
          raise exception 'active feature limit';
        end if;
        update public.project_features
          set status = 'planned', updated_at = now()
          where id = related.id;
        related.status := 'planned';
      end if;
    else
      if new_name = '' then
        raise exception 'name required';
      end if;
      select count(*) into active_count from public.project_features
        where project_id = p_project_id
          and id <> feat.id
          and status in ('planned', 'building', 'done');
      if active_count >= 10 then
        raise exception 'active feature limit';
      end if;
      insert into public.project_features (project_id, name, memo, status, "order")
      values (
        p_project_id,
        new_name,
        '',
        'planned',
        coalesce((select max("order") from public.project_features where project_id = p_project_id), -1) + 1
      )
      returning * into related;
    end if;
    next_status := 'dropped';
  elsif p_action = 'pause' then
    log_type := 'paused';
    next_status := 'paused';
  else
    log_type := 'dropped';
    next_status := 'dropped';
  end if;

  update public.project_features
    set status = next_status, updated_at = now()
    where id = feat.id;

  for issue_row in
    select * from public.project_issues
      where project_id = p_project_id
        and feature_id = feat.id
        and status not in ('done', 'cancelled', 'paused')
      for update
  loop
    choice := coalesce(p_choices->>issue_row.id::text, 'pause');
    if choice = 'carry' then
      if p_action <> 'replace' or related.id is null then
        raise exception 'carry requires replacement';
      end if;
      update public.project_issues
        set feature_id = related.id, updated_at = now()
        where id = issue_row.id;
      carried := carried + 1;
    elsif choice = 'delete' then
      delete from public.project_issues where id = issue_row.id;
      deleted_count := deleted_count + 1;
    else
      update public.project_issues
        set status = 'paused',
            paused_at = now(),
            paused_reason = nullif(reason, ''),
            paused_from_status = issue_row.status,
            updated_at = now()
        where id = issue_row.id;
      paused_count := paused_count + 1;
    end if;
  end loop;

  insert into public.project_feature_logs (
    project_id, type, feature_id, related_feature_id,
    feature_name, related_feature_name, reason,
    task_carried, task_paused, task_deleted
  ) values (
    p_project_id, log_type, feat.id, related.id,
    feat.name, related.name, nullif(reason, ''),
    carried, paused_count, deleted_count
  );
end;
$$;

create or replace function public.restore_paused_issue(
  p_project_id uuid,
  p_issue_id uuid,
  p_restore_feature boolean
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  issue_row public.project_issues%rowtype;
  back text;
begin
  if not public.project_member_can_edit(p_project_id) then
    raise exception 'not allowed';
  end if;
  select * into issue_row from public.project_issues
    where id = p_issue_id and project_id = p_project_id
    for update;
  if not found or issue_row.status <> 'paused' then
    raise exception 'issue is not paused';
  end if;
  back := coalesce(nullif(issue_row.paused_from_status, ''), 'todo');
  if back in ('paused', 'done', 'cancelled') then
    back := 'todo';
  end if;
  update public.project_issues
    set status = back,
        paused_at = null,
        paused_reason = null,
        paused_from_status = null,
        updated_at = now()
    where id = issue_row.id;
  if p_restore_feature and issue_row.feature_id is not null then
    update public.project_features
      set status = 'planned', updated_at = now()
      where id = issue_row.feature_id
        and project_id = p_project_id
        and status = 'dropped';
  end if;
end;
$$;

grant execute on function public.project_member_can_edit(uuid) to authenticated;
grant execute on function public.ensure_project_features_from_overview(uuid, text) to authenticated;
grant execute on function public.apply_feature_route_change(uuid, uuid, text, text, text, uuid, jsonb) to authenticated;
grant execute on function public.restore_paused_issue(uuid, uuid, boolean) to authenticated;
