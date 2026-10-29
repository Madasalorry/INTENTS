-- Public profile fields. Preferences stay on the existing private columns.

alter table profiles add column if not exists bio text not null default '';
alter table profiles add column if not exists height_cm integer;
alter table profiles add column if not exists kids text not null default '';
alter table profiles add column if not exists smoking text not null default '';
alter table profiles add column if not exists drinking text not null default '';
alter table profiles add column if not exists prompts jsonb not null default '[]';

create table if not exists passes (
  user_id text not null references profiles(user_id),
  passed_id text not null references profiles(user_id),
  created_at timestamptz not null default now(),
  primary key (user_id, passed_id)
);

update profiles set bio = 'Serious about meeting, not about collecting matches.' where user_id = 'sample-jordan' and bio = '';
update profiles set bio = 'Curious, direct, and usually free after seven.' where user_id = 'sample-casey' and bio = '';
update profiles set bio = 'Brighton most weeks. Looking for something steady.' where user_id = 'sample-morgan' and bio = '';
update profiles set bio = 'Manchester. I say what I mean.' where user_id = 'sample-sam' and bio = '';
