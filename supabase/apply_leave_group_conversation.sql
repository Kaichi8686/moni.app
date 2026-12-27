-- 自分でグループを抜ける（プロジェクトと関係のないグループだけ）
-- Supabase SQL Editor で実行（何度実行しても同じ結果）
-- 「いつ誰が抜けたか」は apply_conversation_member_events.sql のトリガーが記録する。

create or replace function public.leave_group_conversation(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  -- 同時に抜けても管理者の引き継ぎがずれないように、会話の行をロックする
  perform 1 from public.conversations c
  where c.id = p_conversation_id and c.type = 'group'
  for update;
  if not found then
    raise exception 'group_not_found';
  end if;

  delete from public.conversation_members
  where conversation_id = p_conversation_id and user_id = v_uid;
  if not found then
    raise exception 'not_a_member';
  end if;

  if not exists (
    select 1 from public.conversation_members where conversation_id = p_conversation_id
  ) then
    -- 誰もいなくなったグループに、古い招待リンクから入れないようにする
    update public.conversations set invite_code = null where id = p_conversation_id;
  elsif not exists (
    select 1 from public.conversation_members
    where conversation_id = p_conversation_id and role = 'admin'
  ) then
    -- 管理者がいなくなったら、一番早く参加した人に引き継ぐ
    update public.conversation_members set role = 'admin'
    where conversation_id = p_conversation_id
      and user_id = (
        select m.user_id from public.conversation_members m
        where m.conversation_id = p_conversation_id
        order by m.joined_at, m.user_id
        limit 1
      );
  end if;
end;
$$;

revoke execute on function public.leave_group_conversation(uuid) from public, anon;
grant execute on function public.leave_group_conversation(uuid) to authenticated;
