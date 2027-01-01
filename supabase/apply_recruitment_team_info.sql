-- 募集詳細の「チームの様子」と「ひとこと」（apply_project_recruitments.sql / apply_grand_vision.sql の後に実行）

-- オーナーが選んだひとこと（アプリ側の選択肢のキーを入れる）
alter table public.project_recruitments
  add column if not exists vibes text[] not null default '{}';

-- 直近7日間に完了したミッションの数。
-- 活動ログはメンバーしか読めないので、公開中の募集がある公開プロジェクトだけ「数」を返す。
-- 完了と取り消しを繰り返しても増えないよう、同じ内容のログは1つと数える。
create or replace function public.recruitment_weekly_done_count(p_project_id uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(distinct e.body)::integer
  from public.project_activity_events e
  where e.project_id = p_project_id
    and e.kind in ('issue_done', 'task_done')
    and e.created_at >= now() - interval '7 days'
    and exists (
      select 1
      from public.projects p
      join public.project_recruitments r on r.project_id = p.id
      where p.id = p_project_id
        and p.visibility = 'public'
        and r.status = 'open'
    );
$$;

revoke all on function public.recruitment_weekly_done_count(uuid) from public;
grant execute on function public.recruitment_weekly_done_count(uuid) to anon, authenticated;
