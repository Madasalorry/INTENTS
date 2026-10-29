-- INTENTS product schema. Costs stay 1 / 3 / 5. One pending interest per pair.

create table if not exists profiles (
  user_id text primary key,
  display_name text not null,
  age integer not null,
  city text not null,
  intent text not null,
  age_min integer not null default 25,
  age_max integer not null default 40,
  max_distance_km integer not null default 50,
  intent_dealbreaker text,
  compatibility integer not null default 70,
  distance_km integer not null default 12,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists token_accounts (
  user_id text primary key references profiles(user_id),
  balance integer not null default 10,
  daily_spend integer not null default 0,
  day_key text not null
);

create table if not exists interests (
  id text primary key,
  sender_id text not null references profiles(user_id),
  recipient_id text not null references profiles(user_id),
  level text not null,
  cost integer not null,
  status text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);

create unique index if not exists interests_one_pending
  on interests (sender_id, recipient_id)
  where status = 'pending';

create table if not exists matches (
  id text primary key,
  user_a_id text not null,
  user_b_id text not null,
  level_a text not null,
  level_b text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists messages (
  id text primary key,
  match_id text not null references matches(id),
  sender_id text not null,
  body text not null,
  created_at timestamptz not null default now()
);

insert into profiles (
  user_id, display_name, age, city, intent, compatibility, distance_km, is_sample
) values
  ('sample-jordan', 'Jordan', 31, 'London', 'serious', 82, 8, true),
  ('sample-casey', 'Casey', 27, 'London', 'open', 78, 12, true),
  ('sample-morgan', 'Morgan', 33, 'Brighton', 'serious', 71, 18, true),
  ('sample-sam', 'Sam', 28, 'Manchester', 'serious', 76, 22, true)
on conflict (user_id) do nothing;

insert into token_accounts (user_id, balance, daily_spend, day_key)
select user_id, 10, 0, to_char(now() at time zone 'utc', 'YYYY-MM-DD')
from profiles
where is_sample
on conflict (user_id) do nothing;
