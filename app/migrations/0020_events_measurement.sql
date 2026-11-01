-- Measurement for the testing phase (docs/demo/MEASUREMENT_SPEC.md). All additive; no existing row
-- is rewritten except that `seq` is filled in for rows already there. Events stay append-only.
--
-- seq          exact event order (events written in one transaction share a created_at)
-- session_id   the session an event belongs to (Better Auth session id, never the token)
-- account_type real | demo | sample, from the acting user's id
-- dedupe_key   makes "once per key" events atomic: a duplicate is refused by the unique index
--              instead of by a check-then-insert that two requests can both pass. Old rows have
--              none, so the index cannot clash with history.

alter table events add column if not exists seq bigserial;
alter table events add column if not exists session_id text;
alter table events add column if not exists account_type text;
alter table events add column if not exists dedupe_key text;

create unique index if not exists events_seq_key on events (seq);
create unique index if not exists events_name_dedupe_key on events (name, dedupe_key) where dedupe_key is not null;
create index if not exists events_name_created on events (name, created_at);
create index if not exists events_user on events (user_id);
create index if not exists events_session on events (session_id) where session_id is not null;
