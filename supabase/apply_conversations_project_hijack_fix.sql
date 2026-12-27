-- 他人のプロジェクト名義の会話を作り、プロジェクトのチャットを乗っ取れる穴を塞ぐ
-- Supabase SQL Editor で実行（何度実行しても同じ結果）
-- apply_conversations_messages.sql の後に実行する。
-- プロジェクトの会話は get_or_create_project_conversation / 同期トリガーだけが作る
-- （security definer なのでこの制限の影響を受けない）。

-- 利用者が直接作れるのは 1:1 とグループだけ。プロジェクトには紐づけられない
drop policy if exists "conversations: authenticated insert" on public.conversations;
create policy "conversations: authenticated insert" on public.conversations
  for insert to authenticated
  with check (
    created_by = auth.uid()
    and type in ('direct', 'group')
    and project_id is null
  );

-- created_at や invite_code を偽って作れないようにする
revoke insert on public.conversations from anon, authenticated;
grant insert (id, type, name, icon_emoji, project_id, created_by) on public.conversations to authenticated;

-- 会話の管理者でも、後から種類や紐づくプロジェクトは変えられない（名前とアイコンだけ）
revoke update on public.conversations from anon, authenticated;
grant update (name, icon_emoji) on public.conversations to authenticated;
