# Rollback notes

How to undo each change merged on 2026-10-29 and 2026-10-30. Each pull request was a merge commit on `main`, so it can be undone with `git revert` on a new branch, followed by a PR. History is never rewritten.

```bash
git checkout main && git pull
git checkout -b revert-prN
git revert -m 1 <merge sha>   # -m 1 keeps main's side
# check: cd app && npm run typecheck && npm test
git push -u origin revert-prN   # then open a PR
```

**Undo the newest first.** Later PRs build on earlier ones. For example, #3 moved every file into `app/`, so reverting #1 alone will conflict.

| PR | Merge commit | What it changed | Database changes | Notes |
|---|---|---|---|---|
| #22 Demo D2: owner dashboard and CSV | `5066c50aefd6a2672ee418c14992c40bba7276b3` | `/admin/analytics`, `/admin/analytics.csv`, `requireOwner`, `intents-dashboard.ts` | none | Read-only. Safe to revert any time. |
| #21 Demo D1: analytics events | `2d69a29009d5bcb46b790055d3d316a5ab57dc28` | 7 new events, `recordOnce`, `currentSessionId`, `docs/demo/EVENTS.md` | none (rows only) | Event rows already written stay (append-only) and are harmless. Revert #22 first. |
| #20 Demo C3: email sign-in and allowlist | `b745a51e402f20d79170c1b791a7683c46a4a501` | Email sign-in, `DEMO_ALLOWED_EMAIL` allowlist, DEV MODE banner, photos need sign-in in demo mode, new users at 0 km | none | Reverting removes the owner-only lock: **take any hosted demo offline first.** Email accounts stay in the `user` table. |
| #19 Demo C2: seed script | `002948172bc1b1cc29ea125241eb331a1e6cb712` | `seed/demo.config.json`, `scripts/seed-demo*.mjs`, `npm run seed:demo` | data only | Run `npm run seed:demo -- --reset` before reverting to remove the demo profiles. |
| #18 Demo C1: gender, "Show me", interests | `cfd0df7ba4429a9b313e5c021bf9fc15816e1da8` | Profile fields, Discover gender filter (both ways) | migration **0017** | See "Database" below. Revert #19–#22 first. |
| #15–#17 Docs and wording layer | `7c814d8` / `f9c8382` / `5c02a17` | Docs; `copy.ts` wording layer (#17) | none | #15 and #16 are docs only and safe to revert. #17 can only be reverted after #18–#22, because their wording lives in `copy.ts`. |
| #14 Six casual styles | `d408e2b9562863f3b1830def7385698bf9b9454a` | `profiles_copy_mode_check` allows `exploring`, `chat_first`, `dtf`; `intents-mode.ts` styles and labels; docs | migration **0016** | See "Database" below: the 0016 undo moves users on a new style back to standard, then restores the 3-style check. Revert the code after undoing 0016, or the older code would reject saving those users' style. |
| #13 Add #6–#12 to this file | `85504054563a9f8791ae731ec6fc9281ef20ac0b` | This file; README migration notes | none | Docs only; there's no reason to revert it. |
| #12 Pin "DTF" review before deployment | `be6a1da6f41f5ea95311a4473c0239fb09b85db5` | `CLAUDE.md` pinned item; README "Before deployment" line | none | Docs only. Safe to revert any time. |
| #11 Casual mode core | `306293671a78b9063b524dbf1dc63e643f2aba28` | `copy_mode` / `casual_style`, `intents-mode.ts`, `setMode`, badge words follow the viewer's mode, intent changes reset the mode | migration **0015** | See "Database" below. Reverting the code alone leaves the columns and check in place. The older code doesn't reset the mode, so an intent change for a casual user would then be rejected by the check. Undo 0015 too, or first set everyone back to standard. |
| #10 `npm run dev` starts in dev-user mode | `5cc8caa6ddd5dca3f7a6c2d9c7340f2ae0602915` | `dev` script sets `VITE_AUTH_ENABLED=false`; `dev:auth` added; docs | none | Reverting brings back the login screen locally, which fails off Grok ("Invalid redirect URI"). |
| #8 No-bid design rules (locked) and design lab | `3d252ed8696d0b4797f82bf03f3a443551e3cb37` | `docs/15_NO_BID_DESIGN_RULES.md`, `public/design-lab.html`, README, `CLAUDE.md` | none | Static page and docs only. Its branch also contains merge `9bda18d` (README conflict resolved); `git revert -m 1` on the PR's merge handles both. |
| #7 Device preview page | `cbe8016dc9419137da3cdf6cc5ee98069d67f7eb` | `public/devices.html`, README section | none | Static page only. Safe to revert any time. Revert #8 first if both go, because they edit the same README spot. |
| #6 Record #5's merge commit in this file | `49f846f9d10364fa5ca09fe121e993127dc344a6` | One line in this file | none | Docs only; there's no reason to revert it. |
| #5 Skip retired Grok template tests | `bd00582ef3ffb2bb40887c4cae11b600a571aa44` | Marks 9 tests as skipped; README and CLAUDE.md wording | none | Safe to revert any time. The 9 tests will fail again. |
| #4 Photos in Postgres | `f5879d0a2d97c2f6b27b417097d085bbd853e205` | `photo_files`, `/photos/$id` route, `savePhotos`, pre-deploy checklist | migration **0014** | See "Database" below. Photos uploaded since then would be lost, and the restored disk storage does not work on Vercel. |
| #3 Rename to `app/`, rule tests, daily expiry | `96271e399c792efa014b20391e18246d59d0b28b` | Folder rename, `rules-behaviour.test.mjs`, `/api/cron/expire` + `vercel.json` cron | none | Removing the cron only stops the daily sweep; expiry still runs on list/send paths. |
| #1 Tidy, QA fixes, CLAUDE.md | `3a3e24d56130c6efeded4f0dc0962df181d145f3` | Source unpacked, archive, lockfile, migration 0013, `already_matched`, profile id check | migration **0013** | Reverting brings back the UUID check that hid every profile. |

## Database

Migrations have no down scripts, and `scripts/migrate.mjs` only applies new files. Reverting code does **not** change a database. To undo a migration, run the SQL below by hand inside a transaction, after taking a backup (Neon has branches and point-in-time restore).

Demo profiles (C2) are data, not a migration: remove them with `npm run seed:demo -- --reset`.

```sql
-- undo 0022 (autonomous demo profiles). Set DEMO_AUTOPILOT=off or revert the code first: it reads profiles.autopilot.
-- Only removes the behaviour column; no interest, match or event is touched.
begin;
drop index if exists profiles_autopilot;
alter table profiles drop constraint if exists profiles_autopilot_sample_check;
alter table profiles drop column if exists autopilot;
delete from _migrations where name = '0022_autopilot.sql';
commit;

-- undo 0021 (retention). Revert the code first: it writes matches.ended_at, reports.hold and consents.
-- Erased accounts cannot be restored; this only removes the new columns and table.
begin;
drop table if exists consents;
alter table message_flags drop column if exists hold;
alter table reports drop column if exists hold;
drop index if exists matches_ended_at;
alter table matches drop column if exists ended_at;
-- Optional, only if every reporter_id and reported_id in reports is still a profile (erased accounts leave tokens):
-- alter table reports add constraint reports_reporter_id_fkey foreign key (reporter_id) references profiles (user_id);
-- alter table reports add constraint reports_reported_id_fkey foreign key (reported_id) references profiles (user_id);
delete from _migrations where name = '0021_retention.sql';
commit;

-- undo 0020 (event measurement columns and indexes). Drop the code that writes them first
-- (record/recordOnce insert session_id, account_type, dedupe_key); the columns hold only
-- measurement data, so nothing else depends on them.
begin;
drop index if exists events_session;
drop index if exists events_user;
drop index if exists events_name_created;
drop index if exists events_name_dedupe_key;
drop index if exists events_seq_key;
alter table events drop column if exists dedupe_key;
alter table events drop column if exists account_type;
alter table events drop column if exists session_id;
alter table events drop column if exists seq;
delete from _migrations where name = '0020_events_measurement.sql';
commit;

-- undo 0019 (coordinates and last_active_at; distance and activity go back to distance_km and updated_at)
begin;
alter table profiles drop constraint if exists profiles_coordinates_check;
alter table profiles drop column if exists last_active_at;
alter table profiles drop column if exists longitude;
alter table profiles drop column if exists latitude;
delete from _migrations where name = '0019_coordinates_activity.sql';
commit;

-- undo 0018 (events.subject_id; the CSV and subjectOf() still work, deriving the subject from props)
begin;
alter table events drop column if exists subject_id;
delete from _migrations where name = '0018_events_subject.sql';
commit;

-- undo 0017 (gender, show me, interests; everyone's Discover goes back to no gender filter)
begin;
alter table profiles drop constraint if exists profiles_interests_check;
alter table profiles drop constraint if exists profiles_show_me_check;
alter table profiles drop constraint if exists profiles_gender_check;
alter table profiles drop column if exists interests;
alter table profiles drop column if exists show_me;
alter table profiles drop column if exists gender;
delete from _migrations where name = '0017_gender_show_me_interests.sql';
commit;

-- undo 0016 (back to three casual styles; users on a new style return to standard)
begin;
update profiles set copy_mode = 'standard', casual_style = null
  where casual_style in ('exploring', 'chat_first', 'dtf');
alter table profiles drop constraint if exists profiles_copy_mode_check;
alter table profiles add constraint profiles_copy_mode_check check (
  (copy_mode = 'standard' and casual_style is null)
  or (copy_mode = 'casual' and intent = 'nsa' and casual_style is not null
   and casual_style in ('fun', 'fwb', 'consistent')));
delete from _migrations where name = '0016_casual_styles.sql';
commit;

-- undo 0015 (casual mode; everyone returns to standard wording)
begin;
alter table profiles drop constraint if exists profiles_copy_mode_check;
alter table profiles drop column if exists casual_style;
alter table profiles drop column if exists copy_mode;
delete from _migrations where name = '0015_copy_mode.sql';
commit;

-- undo 0014 (deletes every stored photo; profiles keep dead /photos/ paths)
begin;
drop table if exists photo_files;
delete from _migrations where name = '0014_photo_files.sql';
commit;

-- undo 0013
begin;
alter table interests drop constraint if exists interests_level_cost_check;
drop index if exists matches_one_per_pair;
delete from _migrations where name = '0013_interest_cost_and_match_pair.sql';
commit;
```

- **Order:** revert the code first, then undo the migration. If you only roll back code, the extra constraint, index or table does no harm to the older code. The one exception is 0014: the older code writes photos to disk and never reads `photo_files`.
- **Rolling back temporarily:** prefer reverting only the code. Re-applying a dropped migration later loses the data it held.
- **Vercel:** a revert deploys like any other change. If the cron is removed, `CRON_SECRET` can stay set; it does nothing on its own.
