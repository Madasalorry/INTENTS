-- Demo extension, Stage C1 (app/docs/demo/STAGE_B_PLAN.md).
-- gender: optional (null = not set). show_me: who you want to see in Discover;
-- the filter applies both ways and defaults to 'everyone', so existing users are
-- unaffected until they choose. Null and 'prefer_not' genders match only
-- 'everyone'. interests: a display-only list, not used in scoring.

alter table profiles add column if not exists gender text;
alter table profiles add column if not exists show_me text not null default 'everyone';
alter table profiles add column if not exists interests jsonb not null default '[]';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_gender_check') then
    alter table profiles add constraint profiles_gender_check
      check (gender is null or gender in ('man', 'woman', 'non_binary', 'prefer_not'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_show_me_check') then
    alter table profiles add constraint profiles_show_me_check
      check (show_me in ('everyone', 'men', 'women', 'non_binary'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_interests_check') then
    alter table profiles add constraint profiles_interests_check
      check (jsonb_typeof(interests) = 'array' and jsonb_array_length(interests) <= 8);
  end if;
end $$;
