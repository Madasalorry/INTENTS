# Carry into Epic 2 (from QA review)

- [x] Generate token_accounts.day_key in UTC explicitly (never server-local time), with a code
      comment. The daily-reset job depends on this.
- [x] Token deduction: use a single atomic statement inside a transaction, e.g.
      UPDATE token_accounts SET balance = balance - $cost WHERE user_id = $me AND balance >= $cost
      RETURNING balance, then INSERT the interest. Do not use SELECT-then-UPDATE-then-INSERT.
- [x] Create ONE db instance at app boot (singleton, e.g. export const db = createDb()).
      Never call createDb() per request, or the connection pool leaks.
- [x] POST /interests: validate the body with zod. Never accept a client-sent senderId; take it
      from the authenticated context only.
- [x] Migrations: apply only via scripts/migrate.mjs (`npm run db:migrate`). Never run drizzle-kit push or migrate.
      This repo has no src/db/migrate.ts; the script is the single applier.

## Deviations
- Migrations run via scripts/migrate.mjs (npm run db:migrate, reads DATABASE_URL), not src/db/migrate.ts.
- Sandbox workarounds applied then reverted; recoverable at tag epic2-pre-cleanup.
- Test env: tests/epic2/test-db-up.sh. T5 remains schema-only (route cannot be hit without a real session); not rewritten to route-level.
- Type errors: not measured. Step 13 typecheck was blocked — npm ci failed on lockfile sync (later fixed) and was not re-run. N/M/K unknown.
  **Update 2026-10-29:** `npm run typecheck` passes with 0 errors.
- Open: profiles defined in both migrations/0002_intents.sql and epic1/0000_epic1_core.sql. db:migrate on an empty DB was not completed (T6 failed: migrate.mjs could not resolve pg).
  **Update 2026-10-29:** T6 passes on an empty Postgres 16 database. The Epic 1 schema is now in `archive/sprint1-backend/`, so only 0002 defines profiles. `tests/epic2/test-db-up.sh` is not in this tree.

## QA follow-up (2026-10-29)

Open items from the 2026-10-19 QA report, fixed in `migrations/0013_interest_cost_and_match_pair.sql` and `src/lib`:

- [x] **2.1 Level and cost can contradict.** `interests_level_cost_check` allows only standard/1, high/3, strong/5.
- [x] **2.2 Duplicate matches.** The unique index `matches_one_per_pair` is on (least, greatest) of the two user ids. It covers inactive matches too, because 13_MATCH_LOGIC allows no new match for a pair after unmatch.
  - `allocateInterest` now returns `409 already_matched` for a pair with an active match. Before, a matched pair had no pending interest left, so a new interest plus reciprocate created a second match. Closed matches still return `409 unmatched_pair`. Neither spends tokens.
  - `reciprocate` inserts with `on conflict do nothing`. If a concurrent call already created the match, it returns that match id instead of failing after the tokens were spent. The `interest_reciprocated` / `match_created` events are not recorded again on that path.
  - The UI shows the generic "That didn't send." for `already_matched`. No new copy was added.
- [x] **§7 Unvalidated profile id.** `getPerson` and `passPerson` share one `profileId` check: printable ASCII, no spaces, at most 128 characters.
  - The earlier `z.string().uuid()` check in `getPerson` was wrong, because profile ids are not UUIDs. Better-auth ids are random alphanumerics, gate ids are the token `sub`, and seeded ids look like `sample-jordan`. Every profile card showed "This profile is not available."
  - `passPerson` now returns `hidden` for an unknown id instead of a foreign-key error.
- 0013 refuses to apply, and rolls back, if existing rows already break either rule. Fix the data first; the migration never rewrites it.
- Tests: `scripts/epic2-behaviour.test.mjs` T7 (cost/level), T8 (one match per pair, either order, after unmatch, `on conflict` returns nothing), T9 (`already_matched` / `unmatched_pair`, no spend).
- Retired: seven `scripts/verify-*.mjs` written against the pre-Epic-2 `allocateInterest` signature or the old intent names. They are now in `archive/retired-scripts/`, with a README listing what they covered.

## Scheduled expiry (2026-10-29)

- [x] AGENT.md ticket 2. `vercel.json` cron `0 3 * * *` (daily, 03:00 UTC) calls `GET /api/cron/expire`, which runs `runExpiryJob` in `src/lib/intents-cron.ts` (it wraps `expireDue`). Expiry on list/send paths is unchanged.
- The job requires `CRON_SECRET`. If it's unset, the route returns 503 and does nothing; a missing or wrong bearer returns 401. It is never open.
- Daily because Vercel Hobby allows only daily crons, and anything more frequent fails the deploy. On Pro, `0 * * * *` (hourly) is fine.
- Tests in `scripts/rules-behaviour.test.mjs`: secret unset, wrong or missing auth, two overlapping runs (each interest refunded once), and a re-run that does nothing. PGLite serialises queries, so the overlap test cannot prove row-level locking. On Postgres, `UPDATE … WHERE status = 'pending' RETURNING` claims each row once.
- The retired verify-expiry, events, OODA and unmatch checks are ported to the same file.

## Casual mode, core (2026-10-30)

- Migration 0015 adds `profiles.copy_mode` (standard or casual) and `profiles.casual_style` (fun, fwb or consistent). The check `profiles_copy_mode_check` allows casual only with `intent = 'nsa'` and a non-null style. The test caught a NULL loophole in `IN (...)`, which is now closed.
- `src/lib/intents-mode.ts`: `setCopyMode` (409 `casual_needs_short_term` for other intents), `badgeWord(level, viewerMode)`, `visibleCasualStyle` (only between two casual users), `viewerCopyMode`.
- Onboarding (`saveProfile`) and `savePreferences` reset the mode in the same SQL when intent leaves `nsa`.
- `getPerson`, `listInbox` and `listMatches` return badge words in the viewer's mode. `getPerson` adds `casual_style`, which is null unless both people are casual. Event payloads keep Standard words.
- New server function `setMode`. There is no UI yet: the onboarding opt-in, the You-tab switch and the casual copy layer are the next PR (steps 4–6). Casual wording is still an exploration draft (`claude/explore-casual`).
- Tests: `scripts/rules-behaviour.test.mjs`, "casual mode".

## Wording in one place (2026-10-30)

- All on-screen wording from `src/routes/index.tsx` and `login.tsx` moved to `src/lib/copy.ts` (95 keys). Components call `t("key", vars)`. There is no visible change.
- Kept inline on purpose: stored data values (kids, smoking and drinking options), report reasons sent to the server, tab ids, and the "Looking for" labels in `intents-profile.ts`.
- Checked by a before/after text snapshot of 12 screens and states, captured with Playwright on an empty database: all identical. `scripts/copy.test.mjs` covers placeholders and the locked badge words.
- Next: a casual wording set alongside `standard`, chosen by the viewer's `copy_mode`.

## Six casual styles (2026-10-30)

- Migration 0016 replaces `profiles_copy_mode_check` to allow `exploring`, `chat_first` and `dtf` alongside `fun`, `fwb` and `consistent` (from the Google Doc v1.1_SandC). `CASUAL_STYLES` and `CASUAL_STYLE_LABEL` in `intents-mode.ts` are updated to match.
- `dtf` (label "DTF") is for testing only. It's pinned in `CLAUDE.md` for review before deployment.
- The casual wording for the new styles lives in the exploration draft (`claude/explore-casual`); there's no UI in the app yet.

## Photo storage in Postgres (2026-10-29)

- [x] AGENT.md ticket 1, MVP version. `public/uploads` writes are gone, because Vercel does not keep runtime files. Migration 0014 adds `photo_files` (`owner_id` → profiles, mime jpeg/png/webp, `bytes` 1–135000).
- `src/lib/intents-photos.ts`: `storePhoto`, `ownsPhotos`, `pruneRemovedPhotos`, `loadPhoto`. Bytes travel as base64 and are decoded/encoded in SQL, so they work on Neon, pg and PGLite.
- `savePhotos` now:
  1. requires the caller's profile;
  2. refuses `/photos/` paths the caller doesn't own (before, any `/uploads/...` path could be reused);
  3. stores new data URLs;
  4. deletes the caller's photos that are no longer listed.
- `GET /photos/<id>.<ext>` (`src/routes/photos/$id.ts`): public but unguessable (option A, chosen for the closed MVP test). The extension must match the stored type; anything else returns 404. Responses carry `cache-control: immutable` and `nosniff`.
- Before launch: move to object storage (only `intents-photos.ts` and the route change, since paths stay the same) and restrict photos to signed-in users.
- Tests: `scripts/rules-behaviour.test.mjs`, "photos in the database". Also checked end to end against Postgres 16: identical bytes and headers, 404 for a wrong extension or unknown id, and `/uploads/sample.svg` still served.
