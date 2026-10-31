-- Who an event is about. New rows only: events are append-only, so existing rows are not
-- rewritten. For those, read the subject through subjectOf() in src/lib/intents-events.ts.
-- user_id is unchanged.

alter table events add column if not exists subject_id text;
