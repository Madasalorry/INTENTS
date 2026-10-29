-- Append-only product events. Do not update or delete rows.

create table if not exists events (
  id text primary key,
  name text not null,
  user_id text,
  props jsonb not null,
  created_at timestamptz not null default now()
);
