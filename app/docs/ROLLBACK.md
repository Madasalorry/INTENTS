# Rollback notes

How to undo each change merged on 2026-10-29. Each pull request was a merge commit on `main`, so it can be undone with `git revert` on a new branch, followed by a PR. History is never rewritten.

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
| #5 Skip retired Grok template tests | `bd00582ef3ffb2bb40887c4cae11b600a571aa44` | Marks 9 tests as skipped; README and CLAUDE.md wording | none | Safe to revert any time. The 9 tests will fail again. |
| #4 Photos in Postgres | `f5879d0a2d97c2f6b27b417097d085bbd853e205` | `photo_files`, `/photos/$id` route, `savePhotos`, pre-deploy checklist | migration **0014** | See "Database" below. Photos uploaded since then would be lost, and the restored disk storage does not work on Vercel. |
| #3 Rename to `app/`, rule tests, daily expiry | `96271e399c792efa014b20391e18246d59d0b28b` | Folder rename, `rules-behaviour.test.mjs`, `/api/cron/expire` + `vercel.json` cron | none | Removing the cron only stops the daily sweep; expiry still runs on list/send paths. |
| #1 Tidy, QA fixes, CLAUDE.md | `3a3e24d56130c6efeded4f0dc0962df181d145f3` | Source unpacked, archive, lockfile, migration 0013, `already_matched`, profile id check | migration **0013** | Reverting brings back the UUID check that hid every profile. |

## Database

Migrations have no down scripts, and `scripts/migrate.mjs` only applies new files. Reverting code does **not** change a database. To undo a migration, run the SQL below by hand inside a transaction, after taking a backup (Neon has branches and point-in-time restore).

```sql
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
