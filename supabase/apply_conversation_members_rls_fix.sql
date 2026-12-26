-- 招待されていない会話に自分を参加させて中身を読めてしまう穴を塞ぐ
-- Supabase SQL Editor で実行（何度実行しても同じ結果）
-- 招待リンク・グループ作成・プロジェクト同期は security definer 関数なので影響しない。

create or replace function public.can_add_conversation_member(
  p_conversation_id uuid,
  p_user_id uuid,
  p_role text
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.conversations c
    where c.id = p_conversation_id
      and (
        -- 作った直後（まだ誰もいない）の会話に、作成者が最初のメンバーを入れる
        (
          c.created_by = auth.uid()
          and not exists (
            select 1 from public.conversation_members m where m.conversation_id = c.id
          )
        )
        -- その会話の管理者が追加する（1:1 は2人まで）
        or (
          exists (
            select 1 from public.conversation_members m
            where m.conversation_id = c.id and m.user_id = auth.uid() and m.role = 'admin'
          )
          and (
            c.type <> 'direct'
            or (select count(*) from public.conversation_members m where m.conversation_id = c.id) < 2
          )
        )
        -- プロジェクトの参加者が、自分のプロジェクトの会話に一般メンバーとして入る
        or (
          c.type = 'project'
          and p_user_id = auth.uid()
          and p_role = 'member'
          and (
            exists (
              select 1 from public.projects p
              where p.id = c.project_id and p.owner_id = auth.uid()
            )
            or exists (
              select 1 from public.project_members pm
              where pm.project_id = c.project_id and pm.user_id = auth.uid()
            )
          )
        )
      )
  );
$$;

revoke execute on function public.can_add_conversation_member(uuid, uuid, text) from public, anon;
grant execute on function public.can_add_conversation_member(uuid, uuid, text) to authenticated;

drop policy if exists "conversation_members: insert self or admin" on public.conversation_members;
create policy "conversation_members: insert self or admin" on public.conversation_members
  for insert to authenticated
  with check (public.can_add_conversation_member(conversation_id, user_id, role));

-- 自分の行の conversation_id や role を書き換えて、別の会話に入る／管理者になるのを防ぐ
revoke update on public.conversation_members from anon, authenticated;
grant update (last_read_at, is_muted, is_pinned) on public.conversation_members to authenticated;
