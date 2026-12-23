-- プロフィールに出す、確定済みの Why / 根っこの一文
alter table public.profiles
  add column if not exists why_text text;

comment on column public.profiles.why_text is '確定済みの Why。プロフィールに大きく表示する';
