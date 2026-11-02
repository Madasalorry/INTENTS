-- Autonomous demo profiles (docs/demo/AUTOPILOT.md). Additive.
--
-- profiles.autopilot   how a fictional demo profile behaves (opening chance, reply chances, level
--                      weights, delay). Null for every real person. Only sample profiles may carry it,
--                      so a real tester can never be driven by the autopilot.

alter table profiles add column if not exists autopilot jsonb;

alter table profiles drop constraint if exists profiles_autopilot_sample_check;
alter table profiles add constraint profiles_autopilot_sample_check check (autopilot is null or is_sample);

create index if not exists profiles_autopilot on profiles (user_id) where autopilot is not null;
