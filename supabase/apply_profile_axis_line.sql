-- 確定した軸の一文をプロフィールに残す
alter table public.profiles
  add column if not exists axis_line text;

comment on column public.profiles.axis_line is '初回に決めた軸の一文。確定後はプロフィールに表示する';
