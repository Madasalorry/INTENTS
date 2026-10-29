-- Hard filters. Photo mark means the profile is complete enough to be seen.
-- A block hides both people. Dismiss and unmatch are interest and match states.

alter table profiles add column if not exists photo text not null default 'mark';

update profiles set photo = 'mark' where photo is null or photo = '';

create table if not exists blocks (
  blocker_id text not null references profiles(user_id),
  blocked_id text not null references profiles(user_id),
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);
