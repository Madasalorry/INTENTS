-- SIM-01 tagging audit: proves only real accounts + explicitly tagged sims are in the DB.
--
-- Desired result: ZERO rows where kind = 'UNTAGGED_SIM'.
-- Run in Neon SQL Editor (rehearsal or production) whenever sim packs are applied.

select
  case
    when user_id ~ '^(sim|sample|demo)-' and not is_sample then 'UNTAGGED_SIM'   -- ← must be 0
    when user_id ~ '^(sim|sample|demo)-' and     is_sample then 'tagged_sim'
    when user_id !~ '^(sim|sample|demo)-' and not is_sample then 'real_tester'
    else 'other'
  end as kind,
  count(*) as n
from profiles
group by 1
order by 1;

-- Expected output after autopilot-photo-profiles.sql has been run on production:
--   kind            | n
--   ----------------+---
--   real_tester     | <actual tester count>
--   tagged_sim      | 21  (5 sim-* + 4 sample-* + 12 sim-g*)
--   (no UNTAGGED_SIM row)

-- Narrow view: list any untagged sim profiles by name.
select user_id, display_name, is_sample, autopilot is not null as is_bot
from profiles
where user_id ~ '^(sim|sample|demo)-'
  and not is_sample
order by user_id;
-- Zero rows = clean.  Any rows = run autopilot-photo-profiles.sql to fix.
