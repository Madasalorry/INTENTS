-- A flag marks one chat message for review. It does not close the match or notify anyone.

create table if not exists message_flags (
  id text primary key,
  match_id text not null references matches(id),
  message_id text not null references messages(id),
  reporter_id text not null,
  sender_id text not null,
  body text not null,
  created_at timestamptz not null default now(),
  unique (reporter_id, message_id)
);
