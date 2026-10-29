-- Reports are stored. They do not notify the reported person and do not close anything by themselves.

create table if not exists reports (
  id text primary key,
  reporter_id text not null references profiles(user_id),
  reported_id text not null references profiles(user_id),
  reason text not null,
  context text,
  created_at timestamptz not null default now()
);
