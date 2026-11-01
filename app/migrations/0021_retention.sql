-- Retention (docs/demo/RETENTION.md, the approved Balanced package). Additive.
--
-- matches.ended_at   when a match stopped being active, so messages can be deleted 30 days later.
--                    Matches already inactive get today's date, i.e. a full 30 days from now.
-- reports.hold,      the owner can set hold = true to keep a report or flag past its 90 days while
-- message_flags.hold a safety matter is open.
-- consents           which version of the privacy notice a person accepted, and when. No foreign
--                    key: it is recorded before the profile exists.
-- reports             a report may keep pointing at someone whose account was erased (their id is
--                    replaced by an irreversible token), so its two foreign keys to profiles go.

alter table matches add column if not exists ended_at timestamptz;
update matches set ended_at = now() where active = false and ended_at is null;
create index if not exists matches_ended_at on matches (ended_at) where active = false;

alter table reports add column if not exists hold boolean not null default false;
alter table message_flags add column if not exists hold boolean not null default false;

alter table reports drop constraint if exists reports_reporter_id_fkey;
alter table reports drop constraint if exists reports_reported_id_fkey;

create table if not exists consents (
  user_id text not null,
  version text not null,
  accepted_at timestamptz not null default now(),
  primary key (user_id, version)
);
