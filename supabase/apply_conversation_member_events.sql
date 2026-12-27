-- 会話に「いつ誰が入ったか・抜けたか」を残す
-- Supabase SQL Editor で実行（何度実行しても同じ結果）

create table if not exists public.conversation_member_events (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  -- 退会後も「抜けた」記録を残すため、auth.users への外部キーは張らない
  user_id uuid not null,
  event text not null check (event in ('joined', 'left')),
  created_at timestamptz not null default now()
);

create index if not exists idx_conversation_member_events_conv
  on public.conversation_member_events (conversation_id, created_at desc);

-- 読めるのは今のメンバーだけ。書き込みは下のトリガーだけ（改ざん防止）
alter table public.conversation_member_events enable row level security;
revoke all on public.conversation_member_events from anon, authenticated;
grant select on public.conversation_member_events to authenticated;

drop policy if exists "conversation_member_events: members select" on public.conversation_member_events;
create policy "conversation_member_events: members select" on public.conversation_member_events
  for select to authenticated using (public.is_conversation_member(conversation_id));

create or replace function public.log_conversation_member_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.conversation_member_events (conversation_id, user_id, event)
    values (new.conversation_id, new.user_id, 'joined');
  elsif exists (select 1 from public.conversations c where c.id = old.conversation_id) then
    -- 会話ごと消えるときは記録しない
    insert into public.conversation_member_events (conversation_id, user_id, event)
    values (old.conversation_id, old.user_id, 'left');
  end if;
  return null;
end;
$$;

revoke execute on function public.log_conversation_member_event() from public, anon, authenticated;

drop trigger if exists trg_log_conversation_member_event on public.conversation_members;
create trigger trg_log_conversation_member_event
  after insert or delete on public.conversation_members
  for each row execute function public.log_conversation_member_event();

-- 今いるメンバーの参加日時を履歴に入れる
insert into public.conversation_member_events (conversation_id, user_id, event, created_at)
select m.conversation_id, m.user_id, 'joined', m.joined_at
from public.conversation_members m
where not exists (
  select 1 from public.conversation_member_events e
  where e.conversation_id = m.conversation_id and e.user_id = m.user_id
);

-- プロジェクトを抜けた（外された）人を、そのプロジェクトのチャットからも外す
create or replace function public.project_members_remove_from_group_chat()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- プロジェクト自体の削除・現オーナーの行の整理では何もしない
  if exists (
    select 1 from public.projects p
    where p.id = old.project_id and p.owner_id is distinct from old.user_id
  ) then
    delete from public.conversation_members m
    using public.conversations c
    where c.id = m.conversation_id
      and c.type = 'project'
      and c.project_id = old.project_id
      and m.user_id = old.user_id;
  end if;
  return null;
end;
$$;

revoke execute on function public.project_members_remove_from_group_chat() from public, anon, authenticated;

drop trigger if exists trg_project_members_remove_from_group_chat on public.project_members;
create trigger trg_project_members_remove_from_group_chat
  after delete on public.project_members
  for each row execute function public.project_members_remove_from_group_chat();
