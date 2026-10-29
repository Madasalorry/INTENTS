-- QA follow-up (2026-10-19 report, items 2.1 and 2.2).
--
-- 1. An interest's cost must be the locked cost of its level: standard 1,
--    high 3, strong 5. Before this, level = 'standard' with cost = 5 was a
--    valid row.
-- 2. A pair of people has at most one match row, ever. 13_MATCH_LOGIC: MVP
--    allows no new match between the same pair after unmatch, so the index
--    covers inactive matches too. Order-independent: (A, B) and (B, A) clash.
--
-- Both refuse to apply over existing bad rows instead of silently rewriting
-- them, so the migration fails and the whole file rolls back.

do $$
begin
  if exists (
    select 1 from interests
    where not ((level = 'standard' and cost = 1)
            or (level = 'high' and cost = 3)
            or (level = 'strong' and cost = 5))
  ) then
    raise exception 'interests has rows whose cost does not match their level; fix them before applying 0013';
  end if;

  if exists (
    select 1 from matches
    group by least(user_a_id, user_b_id), greatest(user_a_id, user_b_id)
    having count(*) > 1
  ) then
    raise exception 'matches has more than one row for the same pair; merge them before applying 0013';
  end if;

  if not exists (select 1 from pg_constraint where conname = 'interests_level_cost_check') then
    alter table interests add constraint interests_level_cost_check check (
      (level = 'standard' and cost = 1)
      or (level = 'high' and cost = 3)
      or (level = 'strong' and cost = 5)
    );
  end if;
end $$;

create unique index if not exists matches_one_per_pair
  on matches (least(user_a_id, user_b_id), greatest(user_a_id, user_b_id));
