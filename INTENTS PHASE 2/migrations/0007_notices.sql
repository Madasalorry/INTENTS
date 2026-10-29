-- A refund note is shown once. The event row itself stays unchanged.

create table if not exists seen_notices (
  user_id text not null,
  event_id text not null references events(id),
  seen_at timestamptz not null default now(),
  primary key (user_id, event_id)
);
