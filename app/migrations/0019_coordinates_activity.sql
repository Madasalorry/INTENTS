-- DISC-01 (D2, D3). Coordinates give the distance between two people instead of a per-profile
-- number from the demo centre. They are filled from the city name by the app (intents-geo.ts);
-- a profile without them still falls back to distance_km. last_active_at is the last time the
-- person used the app (set at most hourly by getMe); the score falls back to updated_at.

alter table profiles add column if not exists latitude double precision;
alter table profiles add column if not exists longitude double precision;
alter table profiles add column if not exists last_active_at timestamptz;

alter table profiles drop constraint if exists profiles_coordinates_check;
alter table profiles add constraint profiles_coordinates_check check (
  (latitude is null) = (longitude is null)
  and (latitude is null or latitude between -90 and 90)
  and (longitude is null or longitude between -180 and 180)
);
