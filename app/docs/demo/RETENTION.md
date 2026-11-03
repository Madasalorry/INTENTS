# Retention, deletion and privacy: decision of record

**Decided 2026-11-01 by the owner: the Balanced package** (options and trade-offs were drafted earlier in this session; this file is what was chosen and how it works). Closes the build part of `RETENTION-01` in `CLAUDE.md`. Not legal advice: gender plus "show me" can reveal sexual orientation, which UK GDPR treats as special category data, so have someone qualified review the notice before anyone outside the owner's circle is invited.

## What was decided

| # | Decision | Chosen |
|---|---|---|
| D1 | Account deletion | **On request, done by the owner** with one tested operation (`npm run account:delete`). No self-serve button. |
| D2 | The other person's side of a chat | The leaver's messages and name go; the other person's own messages stay, under the 30 day rule below. |
| D3 | Messages | **Deleted 30 days after the match ends** (unmatch, block, report, or deletion). Live conversations are kept. |
| D4 | Copied text in reports and flags | **Deleted 90 days after it was made**; the report's reason, ids (as tokens) and dates stay. Owner can place a hold. |
| D5 | Photos | Deleted with the account. |
| D6 | Sessions and login tokens | Library defaults, plus the **daily purge of expired rows**. |
| D7 | Event log | **On deletion, the person's id becomes an irreversible token** everywhere in `events`; **at the end of the beta, every person's id** (`npm run beta:close`). Counts, funnels and the tester count are unchanged. |
| D8 | Exports | Owner-only files with user ids, **plus alias versions** ("Tester n", no names) for sharing or keeping. |
| D10 | End of the beta | Export the aggregate figures, then anonymise the event log (and optionally delete the accounts). |
| D11 | Notice and agreement | Plain notice before sign-up, **agreement recorded per version**. Wording is a **draft awaiting the owner's sign-off**. |

## Interpretations to confirm

These were the gaps the options left open. Each is small and easy to change.

1. **"Resolved" for reports.** The app has no report-resolution step, so the 90 days run from when the report or flag was **made**. To keep one longer while a safety matter is open: `update reports set hold = true where id = '<id>';` (and the same for `message_flags`). The purge skips anything on hold, and keeps a message while a flag still points at it.
2. **Interests other people sent to a person who is deleted.** Any still open are **expired with the usual refund** (the same refund expiry gives; the event says `reason: recipient_erased`), because they can never be answered. Nothing else is refunded, and no other rule changes. If you would rather they simply vanish with no refund, that is a one-line change.
3. **Deletion by command, not a button.** `npm run account:delete -- <user id or email>` is a dry run; add `--yes` to do it.
4. **The notice's contact** is "the person who invited you", because no privacy contact address exists yet. Replace it when you have one (and bump `NOTICE_VERSION`).
5. **Deleting accounts at the end of the beta** is separate from anonymising the log, and optional (`beta:close -- delete-accounts`), because a beta that continues into the next phase should not delete people who are still taking part.

## What deleting a person does (one transaction: all of it or none)

**Removed:** login and sessions, email-link tokens, profile, photos, their messages, interests in both directions, passes, blocks, token account, notices, and what they wrote in reports and flags (their note and their messages).

**Kept, without them:** the match as an ended row under their token, so the other person's own messages follow the 30 day rule; reports and flags made by or about them, with their id replaced by the token (copied text follows the 90 day rule); their agreement record, under the token.

**Event log:** the person's id is replaced by one irreversible token in both id columns, every place it appears in `props` (including inside lists and the seeded interest's id), and the "once only" keys. No event is added, removed or reordered, and nothing stores the mapping back. This is the one deliberate exception to "events are append-only". An `account_erased` event records the counts and the token, never the person.

**Right after a deletion.** Every request checks that the account row still exists, so a deleted person can do nothing from that moment (the login library alone would trust their cookie for up to 5 minutes). Their open browser may still show the notice screen until the cookie lapses; clicking agree says "That did not save", and nothing is written. Checked in a real browser: no profile, consent or event was created from that state.

**Not reachable from here:** Neon's point-in-time history until its window passes, the mail provider's logs (Resend), Vercel's request logs, and any CSV already downloaded. Tell testers honestly (the notice says a copy may stay in backups for a short time) and confirm the Neon window for your plan.

## The daily purge

Runs inside the existing daily job (`/api/cron/expire`, 03:00 UTC), after expiry, under the same `CRON_SECRET`. **Without `CRON_SECRET` it does not run at all**, and the dashboard's data-quality section will say so. Each run:

- deletes flags older than 90 days (not on hold), then
- clears the copied text in reports older than 90 days (not on hold), keeping the level and `purged: true`, then
- deletes messages in matches that ended more than 30 days ago (unless a flag still points at them), then
- removes ended matches belonging to erased accounts once they have no messages left (an ordinary ended match is never deleted: one match per pair, ever), then
- deletes expired sessions and login tokens,

and records one `retention_purge` event with the counts. Safe to repeat.

## Runbook

| Task | Command |
|---|---|
| See what deleting someone would do | `DATABASE_URL=… npm run account:delete -- someone@example.com` |
| Delete them | `DATABASE_URL=… npm run account:delete -- someone@example.com --yes` |
| Hold a report past 90 days | `update reports set hold = true where id = '…';` |
| End of beta, step 1 (after exporting `/admin/metrics.csv` and the alias events CSV) | `DATABASE_URL=… npm run beta:close -- anonymise-events --yes --exported` (drop `--yes --exported` for a dry run) |
| End of beta, step 2 (optional) | `DATABASE_URL=… npm run beta:close -- delete-accounts --yes --exported` |
| Is it working? | `/admin/analytics` → Data quality: "Daily clean-up last ran", "Testers without the current notice agreed" |

Both commands use the real operation: a dry run does it and rolls it back, so the counts are exactly what `--yes` will do. Never point them at a database you have not meant to.

## Interim acceptance, and the review before going public

**2026-11-01: the owner accepted the current notice wording as an interim, for the closed beta only** (people the owner knows). It stays marked `-draft` on purpose. The contact line remains "ask the person who invited you"; contact options were drafted separately.

**Before any public deployment, or inviting testers beyond the owner's circle, a full review is required** (pinned as `REVIEW-PUBLIC-01` in `CLAUDE.md`):

1. The notice wording as a whole, with someone qualified.
2. A named privacy contact and who is responsible (build it as a `PRIVACY_CONTACT_EMAIL` setting, never a hardcoded address).
3. The retention periods (30 and 90 days) and the Neon history window for your plan.
4. Whether a registration or fee applies to the owner.
5. The "DTF" and other casual wording (F-08).
6. Photos moved to object storage with signed-in access.
7. The autonomous demo profiles (`AUTOPILOT-01`): whether and how testers are told some profiles are scripted.
8. The casual style (Casual wording in `docs/12`, locked 2026-11-03, not built yet). It tells other casual users what someone is looking for, so the notice must say who sees it.

Then drop `-draft` from `NOTICE_VERSION`, so everyone agrees to the reviewed notice.

## Still to do (owner), even for the closed beta

1. **Make sure `CRON_SECRET` is set in Vercel**, or nothing is purged.
2. **Confirm the Neon history window** for your plan.
3. Decide whether the owner's own downloaded CSVs have a deletion date.

## In the code

`src/lib/intents-retention.ts` (erasure, purge, end of beta), `src/lib/intents-notice.ts`, `src/lib/intents-alias.ts`, `scripts/account-delete.mjs`, `scripts/beta-close.mjs`, migration `0021_retention.sql` (undo in `docs/ROLLBACK.md`), tests `scripts/retention.test.mjs`.
