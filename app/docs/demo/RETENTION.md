# Retention, deletion and privacy: decision of record

**Decided 2026-11-01 by the owner: the Balanced package** (this file is what was chosen and how it works). Covers the behaviour (what is deleted, kept and when); it is **not** a privacy policy, and no policy wording is written in this repository. **The privacy notice and T&C are supplied by the owner** (see below).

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
| D11 | Notice and agreement | A notice shown before sign-up with **agreement recorded per version**. **The text is a 100-word Lorem ipsum placeholder; the owner supplies the final privacy notice and T&C.** |

## Interpretations to confirm

These were the gaps the options left open. Each is small and easy to change.

1. **"Resolved" for reports.** The app has no report-resolution step, so the 90 days run from when the report or flag was **made**. To keep one longer while a safety matter is open: `update reports set hold = true where id = '<id>';` (and the same for `message_flags`). The purge skips anything on hold, and keeps a message while a flag still points at it.
2. **Interests other people sent to a person who is deleted.** Any still open are **expired with the usual refund** (the same refund expiry gives; the event says `reason: recipient_erased`), because they can never be answered. Nothing else is refunded, and no other rule changes. If you would rather they simply vanish with no refund, that is a one-line change.
3. **Deletion by command, not a button.** `npm run account:delete -- <user id or email>` is a dry run; add `--yes` to do it.
4. **The notice's contact** is not decided; it belongs in the final text the owner supplies (options were discussed; a `PRIVACY_CONTACT_EMAIL` setting is the way to build it, never a hardcoded address).
5. **Deleting accounts at the end of the beta** is separate from anonymising the log, and optional (`beta:close -- delete-accounts`), because a beta that continues into the next phase should not delete people who are still taking part.

## What deleting a person does (one transaction: all of it or none)

**Removed:** login and sessions, email-link tokens, profile, photos, their messages, interests in both directions, passes, blocks, token account, notices, and what they wrote in reports and flags (their note and their messages).

**Kept, without them:** the match as an ended row under their token, so the other person's own messages follow the 30 day rule; reports and flags made by or about them, with their id replaced by the token (copied text follows the 90 day rule); their agreement record, under the token.

**Event log:** the person's id is replaced by one irreversible token in both id columns, every place it appears in `props` (including inside lists and the seeded interest's id), and the "once only" keys. No event is added, removed or reordered, and nothing stores the mapping back. This is the one deliberate exception to "events are append-only". An `account_erased` event records the counts and the token, never the person.

**Right after a deletion.** Every request checks that the account row still exists, so a deleted person can do nothing from that moment (the login library alone would trust their cookie for up to 5 minutes). Their open browser may still show the notice screen until the cookie lapses; clicking agree says "That did not save", and nothing is written. Checked in a real browser: no profile, consent or event was created from that state.

**Not reachable from here:** Neon's point-in-time history until its window passes, the mail provider's logs (Resend), Vercel's request logs, and any CSV already downloaded. Whatever the final notice says should state this honestly; confirm the Neon window for your plan.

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

## The notice text: a placeholder, and what must happen before going public

**2026-11-02: the notice screen shows a 100-word Lorem ipsum placeholder** (`noticeBody` in `src/lib/copy.ts`, version `2026-11-02-placeholder`). The owner supplies the final **privacy notice and terms and conditions**; nobody drafts them here (pin `FINAL-LEGAL-01` in `CLAUDE.md`). The agreement mechanism is unchanged: it records which version a person accepted.

**When the final text arrives:** replace `noticeBody` (and add any linked pages), change `NOTICE_VERSION` so everyone agrees again, then check that the app's real behaviour matches the text: the 30 and 90 day periods, deletion on request, who can see what, and the privacy contact.

**Before any public deployment, or inviting testers beyond the owner's circle** (`FINAL-LEGAL-01` and `REVIEW-PUBLIC-01`): the final notice and T&C; a named privacy contact (a `PRIVACY_CONTACT_EMAIL` setting); the retention periods and Neon's history window; whether a registration or fee applies; the "DTF" and other casual wording (F-08); photos in object storage with signed-in access; the autonomous demo profiles (`AUTOPILOT-01`: whether and how testers are told some profiles are scripted); the casual style (Casual wording in `docs/12`, locked 2026-11-03, not built yet), which tells other casual users what someone is looking for, so the final notice must say who sees it.

## Still to do (owner), even for the closed beta

1. ~~Make sure `CRON_SECRET` is set in Vercel~~ — done (owner-confirmed 2026-11-04); without it nothing is purged, so keep it set.
2. ~~Confirm the Neon history window~~ — **6 hours** (the project `INTENTS_PG` has `history_retention_seconds = 21600`, checked 2026-11-12). This is the window for point-in-time restore / branching, not app retention: deleted rows can be recovered from history for up to 6 hours after deletion, then they are gone from history too. The app's own retention (deletion on request, 30/90-day purges, event-id tokens) is unchanged by it. If a longer or shorter restore window is wanted, change it in the Neon project settings.
3. Decide whether the owner's own downloaded CSVs have a deletion date.

## In the code

`src/lib/intents-retention.ts` (erasure, purge, end of beta), `src/lib/intents-notice.ts`, `src/lib/intents-alias.ts`, `scripts/account-delete.mjs`, `scripts/beta-close.mjs`, migration `0021_retention.sql` (undo in `docs/ROLLBACK.md`), tests `scripts/retention.test.mjs`.

## Audience (owner, 2026-11-04)

The demo is shared with a closed group of friends. The owner adds each one to `DEMO_ALLOWED_EMAIL`; there is no cap on testers. The dashboard's tester count (the "anecdotal under 5 testers" label and percentage thresholds) is the number of accounts that signed up over the whole beta.

## Privacy notice skipped in DEMO_MODE (owner decision 2026-11-13)

In `DEMO_MODE` the privacy notice is **not shown** and **no consent is recorded** for anyone — every user there is already allowlisted (`DEMO_ALLOWED_EMAIL`). This is a deliberate owner decision for the closed beta and it **overrides the recorded-agreement** part of RETENTION-01 for that beta. Implementation: `getMe` and `saveProfile` treat `demoMode()` as accepted (`src/lib/intents.functions.ts`); `acceptPrivacyNotice`, the `consents` table and the `notice_accepted` event are simply unused while `DEMO_MODE` is set.

**Before any public deployment** (FINAL-LEGAL-01, REVIEW-PUBLIC-01): either do not run with `DEMO_MODE` set, or re-enable the notice so it is shown and consent is recorded. Confirm the notice appears and writes a `consents` row + `notice_accepted` event in the public build.
