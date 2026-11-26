-- SIM-01 / AUTOPILOT-01 (owner decision 2026-11-26): the AI-photo profiles become autopilot bots.
-- Run in the Neon SQL Editor AFTER the DEMO_AUTOPILOT PR is merged. Rehearsal branch first, then production.
-- Nothing happens until DEMO_AUTOPILOT=on is set in Vercel (or DEMO_MODE=true); DEMO_AUTOPILOT=off stops it.
-- Persona: "balanced", the same one the 40 demo profiles used (seed/demo.config.json).

-- 1. Before: expect 5 sim-2026* (is_sample false), 12 sim-g* and 4 sample-* (is_sample true), all autopilot null.
select left(user_id, 8) as kind, is_sample, count(*), count(autopilot) as bots
from profiles where user_id like 'sim-%' or user_id like 'sample-%' group by 1, 2 order by 1;

-- 2. Make them bots (one statement: is_sample must be true for autopilot, profiles_autopilot_sample_check).
begin;
update profiles
set is_sample = true,
    autopilot = '{"persona":"balanced","initiate":0.8,"levels":{"standard":2,"high":4,"strong":4},"reply":{"match":0.33,"dismiss":0.33},"delayMinutes":[5,60]}'::jsonb,
    updated_at = now()
where (user_id like 'sim-%' or user_id like 'sample-%')
  and user_id not like 'sim-run-%';  -- never a monthly-sim tester on a copy of production
commit;

-- 3. After: expect every row is_sample true and bots = count (21 profiles).
select left(user_id, 8) as kind, is_sample, count(*), count(autopilot) as bots
from profiles where user_id like 'sim-%' or user_id like 'sample-%' group by 1, 2 order by 1;

-- Undo (if ever needed): update profiles set autopilot = null where user_id like 'sim-%' or user_id like 'sample-%';
