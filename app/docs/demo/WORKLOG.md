# INTENTS demo — work log

Running log for the demo extension (`INTENTS_DEMO_IMPLEMENTATION_BRIEF.md`). Newest entries at the bottom. Each entry: what was done, how it was checked, result.

## 2026-10-30 — Session start: steps 1–3

- **Branch:** `claude/demo-brief` (brief committed as `f06aba3`, pushed; no PR). `main` at `5c02a17`.
- **Plan:** (1) settle the brief's "Needs approval" items, (2) Stage A repository assessment (read-only), (3) decide whether to PR the brief to `main`.
- **Rules for this run:** no app code changes, no installs, no auth/DB/env/deploy changes, no workflows. Errors and gaps go to `FIXES.md`.

## Step 1 — Owner decisions (4 of 7 settled)

- **F-04:** DISC-01 is the name (DMech becomes "DISC-01 (was DMech)").
- **F-05:** `npm run dev` stays dev-user; `dev:auth` and the hosted demo use email/password with the `DEMO_ALLOWED_EMAIL` allowlist.
- **F-06:** about 70% of seeds are `nsa`; about half of those are casual, across all 6 styles including a few `dtf`.
- **F-07:** keep DTF for the hosted demo. Logged F-08 (separate review before any public launch).
- **Deferred to after Stage A:** F-01 gender, F-02 coordinates, F-03 interests (data model).
- **Check:** decisions recorded in FIXES.md; F-04–F-07 now marked Decided with follow-up actions; no other files touched.

## Step 2 — Stage A repository assessment (read-only)

- **Written:** `STAGE_A_ASSESSMENT.md`.
- **Checked by:**
  - reading `package.json`, the route list, `src/lib`, every `alter table profiles` in the migrations, `listDiscover` and `compatibility()`, the auth flags, the `record()` event names and `vercel.json`;
  - searching src and migrations for gender, interests and coordinates (none found).
- **New issues:** F-09 to F-15 (7). F-15 is marked "to verify" rather than asserted.
- **No files outside `app/docs/demo/` changed.**
- **Double-check:** confirmed 4 sample profiles, the photo rule on both sides (`listDiscover`), and activity up to 10 points (`intents-score.ts`). The assessment was corrected to say so.

## Step 1 (continued) — Data-model decisions

- **F-01:** gender field **plus** a "show me" filter (owner-approved exception to the discoverability parking lot), defaulting to "everyone". Sub-decisions logged as F-16.
- **F-02/F-09:** distance means "distance from the demo centre" (100 km or less); no schema change for distance.
- **F-03:** a display-only interests list, not used in scoring.

## Step 3 — PR of the brief and docs to `main`

- **Owner chose "not yet".** Everything stays on `claude/demo-brief` until Stage B is planned.

## Summary at end of steps 1–3

- Decided: F-01 to F-07 and F-09 (demo).
- Open: F-08 (public-launch review), F-10, F-11, F-12, F-13, F-14, F-15 (verify), F-16 (Stage B).
- Next: Stage B, the implementation plan. It starts with F-16 and F-14 (seed photos).

## Step 1 (continued) — F-16 and F-14

- **F-16 (b):** the gender filter works **both ways**. Still open: (a) gender options and (c) wording.
- **F-14:** photos will be generated later.
- **New F-17:** without photos, seeds are invisible in Discover (both people need a photo). Proposed interim fix: the existing `/uploads/sample.svg` placeholder. Awaiting the owner's OK.

## Step 1 (continued) — F-16 and F-17 settled

- **F-16:** Man / Woman / Non-binary plus "Prefer not to say"; both ways; field "Show me" (Everyone / Men / Women / Non-binary people), default Everyone. To confirm in the Stage B plan: "Prefer not to say" profiles show only to "Everyone" viewers.
- **F-17:** seeds use the `/uploads/sample.svg` placeholder until generated photos exist.
- **Status:** every decision needed for Stage B is made. Open items are now only implementation work or later checks (F-08, F-10 to F-13, F-15).

## Stage B — Implementation plan drafted (awaiting approval)

- **Checked first:**
  - the session exposes the user's email (`VerifiedUser`), so the allowlist goes in `requireUserId`;
  - sign-up arrives through the `/api/auth/$` handler;
  - `listInbox` applies only `intentCompatible`.
- **Written:** `STAGE_B_PLAN.md`, covering stages C1–F with files, migration 0017, tests and rollback approach.
- **New issues:** F-18 (public photo links) and F-19 (gender filter scope).
- **Open tickets noted** in `FIXES.md` under "Carry into Stage B", each mapped in the plan.
- **6 approvals** are needed before Stage C (listed at the end of the plan). No app code changed.

## Stage B — Approved

- **Demo centre:** London.
- **Approved:** F-16 (`prefer_not` and unset match only "Everyone"), F-19 (Discover only), F-13 (owner at the centre in demo mode), F-18 (photos need sign-in in demo mode).
- **Plan and order approved:** C1 → C2 → C3 → D → E → F, each PR waiting for the owner's go. Starting C1.

## Stage C1 — Profile fields built (PR #18, awaiting go)

- **Branch:** `claude/c1-profile-fields`, commit `bc77fda`.
- **Built:** migration 0017 (`gender`, `show_me` default `everyone`, `interests` up to 8), `showMeMatches` / `genderCompatible` / `cleanInterests` in `intents-profile.ts`, the Discover filter (both ways), onboarding and You-tab fields, interests on profiles, wording in `copy.ts`, 5 new tests, the CLAUDE.md rule, README and ROLLBACK (0017 undo SQL).
- **Checks:** typecheck passes; `npm test` 212 pass, 0 fail, 9 skipped (plus 59/59); 12-screen snapshot shows only the new fields on onboarding and You; 0017 applied on Postgres and re-run is a no-op; undo SQL dry-run passed; live check: "Show me: Women" hides the 4 genderless samples, "Everyone" shows them.
- **F-15 resolved:** the score reads only `other.activeAt`. No change needed.
- **Next:** C2 seed script, after #18 is merged.

## Stage C1 merged; C2 seed script built (PR #19, awaiting go)

- **C1:** PR #18 merged (`cfd0df7`).
- **C2 built** on `claude/c2-seed-demo`: `seed/demo.config.json` (24 profiles: 12 men, 12 women, ages 18–60, unique towns 15–85 km from London, 17 nsa with 9 casual across all 6 styles), `scripts/seed-demo-lib.mjs`, `scripts/seed-demo.mjs`, `npm run seed:demo [-- --reset]`, 6 tests, README and ROLLBACK notes.
- **Checks:** typecheck passes; `npm test` 218 pass, 0 fail, 9 skipped (plus 59/59); on Postgres, seeding twice gives 24 rows and reset leaves only the 4 samples.
- **New issue F-20:** reset keeps events because they are append-only. Needs approval.
- **Limit:** `npm run dev` (in-memory) is not seeded, so there is no browser check until C3.

## C2 merged; C3 sign-in and allowlist built (PR #20, awaiting go)

- **C2:** PR #19 merged (`0029481`). F-20 approved as built.
- **Missed in C2 and fixed in C3:** F-13 (new users start at `distance_km = 0` in demo mode).
- **C3 built** on `claude/c3-signin-allowlist`:
  - email/password sign-in;
  - the `DEMO_ALLOWED_EMAIL` allowlist at sign-up and sign-in and in `requireUserId` (403);
  - a fail-closed `DEMO_MODE`;
  - the DEV MODE banner;
  - `/photos/*` needs sign-in in demo mode;
  - Grok buttons only when the broker is configured;
  - CLAUDE.md pins updated (email resolved, DTF kept, DISC-01).
- **Checks:**
  - typecheck passes; `npm test` 222 pass, 0 fail, 9 skipped (plus 59/59);
  - live `dev:auth` on Postgres: stranger sign-up and sign-in 403, owner 200, a stranger's existing session refused 403, photos 401/403/200;
  - browser: owner onboarding, banner and Discover work;
  - `npm run dev` snapshot identical to C1.
- **Limits:** no email verification or password reset (fine for one owner).

## C3 merged; D1 events built (PR #21, awaiting go)

- **C3:** PR #20 merged (`b745a51`) with the owner's wording set A.
- **D1 built** on `claude/d1-events`:
  - 7 events: `sign_in`, `sign_in_failed`, `session_start`, `profiles_displayed`, `profiles_filtered_out`, `search_criteria_changed`, `profile_viewed`;
  - `recordOnce` de-duplication;
  - `docs/demo/EVENTS.md` and a dated addendum to the locked `09` (catalogue unchanged).
- **Checks:**
  - typecheck passes; `npm test` 226 pass, 0 fail, 9 skipped (plus 59/59);
  - live run on Postgres: every event fired, refreshes didn't double-count, and the filter counts added up to all other profiles;
  - dev snapshot identical.
- **Note:** `docs/demo/` existed only on this branch, so D1 creates `app/docs/demo/` on main with `EVENTS.md`. The demo docs here are to be merged to main at handover (Stage F).

## D1 merged; D2 dashboard built (PR #22, awaiting go)

- **D1:** PR #21 merged (`2d69a29`).
- **D2 built** on `claude/d2-dashboard`:
  - `/admin/analytics` (the brief's 7 figures plus access and discovery) and `/admin/analytics.csv`;
  - `requireOwner` (server-side; a non-empty allowlist is required).
- **Correction:** the plan said "10 metrics", but the brief lists 7. All 7 are built.
- **Checks:**
  - typecheck passes; `npm test` 229 pass, 0 fail, 9 skipped (plus 59/59);
  - live: CSV 401 / 200 / 403 as expected, and CSV rows equal the database rows;
  - phone and desktop render cleanly; a bar-scaling bug was found in the screenshot and fixed;
  - dev snapshot identical.

## D2 merged; Stages E and F (one PR, owner's choice)

- **D2:** PR #22 merged (`5066c50`).
- **E:**
  - `.env.example` with placeholders only; `.gitignore` gains an exception so it's tracked;
  - `DEPLOYMENT.md`: Vercel Hobby plus Neon recommended, with Supabase and Cloudflare compared. Steps, checklist and undo included. **Not deployed.**
  - The plan's `APP_ENV` variable was dropped: nothing in the code reads it.
- **F:**
  - signed-in click-through on 3 device sizes: all steps passed, no horizontal scroll, no errors;
  - `HANDOVER.md`; ROLLBACK rows for #15–#22;
  - the demo docs (brief, assessment, plan, worklog, fixes) are now on main.
- **New finding:** the 4 old `sample-*` profiles show in Discover with the demo profiles, and came first. Logged in HANDOVER as an open item; hiding them would be a Discover change, so it needs a decision.

## Review of E and F, and fixes (PR #23)

Owner asked for a check of E and F. Found and fixed:
1. **Cron missing from the Vercel build output.** The build writes `.vercel/output/config.json`, which had no cron; `vercel.json` alone may not register it. Added it to the Nitro `vercel` options in `vite.config.ts`. Rebuilt and confirmed: `crons: [{ path: "/api/cron/expire", schedule: "0 3 * * *" }]`. Running twice is safe.
2. **`.env.example` advised copying to `.env.local`.** Nothing loads `.env` files, so those values would be ignored. Now it says to set them in the host's settings or on the command line.
3. **DEPLOYMENT:** the Framework Preset wording, the undo step (delete the project instead of "Pause") and the Mac update steps (`git pull`, `npm ci`) before seeding.
4. **FIXES:** F-11 and F-12 marked Done; C1 shown as merged.
5. **HANDOVER:** real test figures and PR number; the build check; main is now the master copy of these docs.
6. **ROLLBACK:** #17 can only be reverted after #18–#22.
7. **README:** links to DEPLOYMENT, HANDOVER and `.env.example`; the cron note. **CLAUDE.md:** the photo rule mentions the demo-mode sign-in.

## 2026-10-31 — Read-only test review (counts only)

- **How:** `intents_readonly` role via the `nq` CLI in a cloud session. Counts only; no profile data, emails or message text read.
- **Interests:** 5, all pending, all created 2026-10-30. 2 Standard, 1 High, 2 Strong (15 tokens in total).
- **Reconciles:** 4 real→real interests cost 10 tokens. That matches the owner's `daily_spend` of 10 (balance 0) and the 4 `interest_sent` and 4 `tokens_spent` events. The 5th is a `sample-*` → real Strong (5), seeded, with no event and no spend. The spend cap and level costs behave as in CLAUDE.md.
- **Other counts:** passes 1; blocks, matches, messages, reports 0; token accounts 29 (the other 28 untouched at 10). Day key was still 2026-10-30 at review time, so the daily reset hadn't run yet.
- **Not checked:** what `interest_received` records (4 events, all on the one event-logging user), and who the real recipients are (needs profile data; ask first).
- **Changed:** this entry and the pinned item PICKUP-01 in CLAUDE.md. No app code changed.

## 2026-10-31 — DB-READONLY: role dropped

- **What:** the Neon role `intents_readonly` was dropped from the `production` branch of project `INTENTS_PG`, with the owner's go, through the Neon connector.
- **Checked first (catalog only, no app data):** the role owned 0 objects, had no default privileges and no memberships, USAGE on `public`, and SELECT on 9 tables: blocks, events, interests, matches, messages, passes, profiles, reports, token_accounts.
- **Ran, in one transaction:** `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM intents_readonly; REVOKE USAGE ON SCHEMA public FROM intents_readonly; DROP ROLE intents_readonly;`. It completed without error.
- **Verified:** the role list for the branch now shows only `neondb_owner`.
- **Owner steps done (same day):** `NEON_READONLY_URL` deleted and the `nq` install line removed from the cloud environment settings. DB-READONLY is closed.
- **Changed:** this entry, HANDOVER.md, and CLAUDE.md (DB-READONLY item removed; PICKUP-01 now lists only the open review questions). No app code changed.

## 2026-10-31 — Review questions (PICKUP-01 item 3), answered from code

- **What `interest_received` records:** it fires inside `sendInterest` (`intents-allocate.ts`), in the same transaction as the spend and `interest_sent`. Props: `recipient_id`, `sender_id`, `interest_id`, `level`, `badge_shown`, plus a timestamp. This matches `docs/09`.
- **Why the 4 events sat on one user:** `record()` (`intents-events.ts`) fills `events.user_id` with the first of `user_id`, `sender_id`, `recipient_id`, and so on. The recipient-side events (`interest_received`, `interest_opened`, `interest_dismissed`, `interest_blocked`, `interest_reported`, `interest_reciprocated`) all carry `sender_id`, so the column holds the **sender**. Here that is the owner, who also has the 4 `interest_sent` events. Both ids are still in `props`, so nothing is lost.
- **Not changed, to decide later:** whether recipient-side events should be attributed to the recipient. It changes how analytics reads, and old rows can't be rewritten (events are append-only, F-20).
- **Who the recipients are:** not answerable from code. They are whoever the sender picked in Discover; seeded profiles are `demo-<n>` and `sample-*` (both marked as samples), so "real" recipients could be demo profiles or actual accounts. The owner chose to skip the data check for now. It is pinned as NEON-RECONNECT in `CLAUDE.md`.
- **Changed:** this entry and CLAUDE.md (PICKUP-01 replaced by NEON-RECONNECT). No app code changed; no profile data read.

## 2026-10-31 — events.subject_id (migration 0018)

- **Why:** `events.user_id` holds the sender for the recipient-side events (see the entry above). The owner chose to keep `user_id` as it is and add a dedicated column.
- **What:** `events.subject_id` is the person the event is about: the recipient for `interest_received`, `interest_opened`, `interest_dismissed`, `interest_reciprocated`, `interest_blocked` and `interest_reported`, and the same as `user_id` for everything else. `record()` fills it for new rows.
- **Old rows:** not rewritten (events are append-only, F-20). `subjectOf()` and `subjectOfRow()` in `intents-events.ts` derive the subject from `props.recipient_id` for them. The analytics CSV gains a `subject_id` column filled that way.
- **Unchanged:** `user_id`, the dashboard and OODA figures (they count events by name), and every product rule.
- **Deploy note:** `npm run build` runs the migrations, so the first build after this merges adds the nullable column to the live Neon database. `docs/ROLLBACK.md` has the undo SQL.

## 2026-10-31 — Recipient check (NEON-RECONNECT closed)

- **Question:** who received the 5 test interests (the second PICKUP-01 review question).
- **How:** the owner ran one aggregate query in the Neon SQL Editor and shared the counts. Neon was not reconnected, and no profile data, names, emails or messages were read.
- **Result:** `demo-*` 4, `other` 1, `sample-*` 0 (5 interests in all).
- **What it means:** the 4 interests the owner sent went to seeded `demo-<n>` profiles, not to other real people. The single `other` recipient is a non-demo, non-sample account; the earlier entry shows that interest came from a seeded `sample-*` sender (Strong, no event, no spend). So no third-party user received a test interest. The earlier "4 real→real" wording meant ids without the `sample-` prefix; the recipients of those 4 were demo profiles.
- **Changed:** this entry and CLAUDE.md (the NEON-RECONNECT pin removed). No app code changed.

## 2026-10-31 — DISC-01 analysis written

- **What:** `app/docs/demo/DISC-01_ANALYSIS.md`: current Discover and Inbox mechanics from the code, findings, alternatives compared against docs/14 and docs/15, interaction, and decisions D1-D6.
- **Findings worth knowing:** distance is a per-profile number from the demo centre; activity is the last profile edit; age fit is scored one way; and F1, reproduced on an in-memory database: if B has a pending interest to A, A can still send B an interest from Discover, giving two pending interests and no match.
- **Changed:** the analysis doc, this entry and the DISC-01 status line in CLAUDE.md. No rule, weight, filter or app code changed; no live data read.

## 2026-10-31 — DISC-01 D1, D2, D3, D6 built (migration 0019)

- **Decided by the owner:** D1 hide incoming from Discover; D2 real distance between people with coordinates from a built-in UK place table; D3 real last-active; D6 list position on events. D4 and D5 are pinned in CLAUDE.md.
- **D1:** the Discover query excludes anyone with a pending interest to the viewer. `allocateInterest` also refuses a new interest to such a person (`409 incoming_interest_exists`) unless called from `reciprocate`, which passes `allowIncoming`. This closes the repro in DISC-01_ANALYSIS.md (two opposite pending interests and no match).
- **D2:** `profiles.latitude` and `longitude` (nullable, paired by a check). Filled from the city name at sign-up, lazily for existing profiles (`ensureCoordinates` at the start of Discover and Inbox), and by the seed. Distance filters, the distance score, the profile "N km" line and the filtered-out counts all use the same distance; an unknown city keeps the old `distance_km`. The four built-in `sample-*` profiles are skipped on purpose: their cities do not match their numbers, and skipping them keeps the dev and demo experience unchanged (Sam's welcome interest stays in the Inbox, Morgan stays in Discover).
- **D3:** `profiles.last_active_at`, written at most hourly by `getMe`. The score uses `coalesce(last_active_at, updated_at)`. The tie-break is unchanged (`updated_at`).
- **D6:** `profile_viewed` and `interest_sent` carry optional `position` and `list`. The screens pass them from Discover and from the opened Inbox item.
- **Code layout:** the Discover and Inbox candidate queries moved into `src/lib/intents-discover.ts` (unchanged except for the points above) so they can be tested. Tests: `scripts/discover-geo.test.mjs`.
- **Docs:** `docs/14` (Gate note, distance, activity, new hard filter), `docs/13` (Incoming state), `docs/09` and `EVENTS.md` (position, list), `ROLLBACK.md` (undo 0019), CLAUDE.md, DISC-01_ANALYSIS.md section 7.
- **Deploy note:** `npm run build` runs migration 0019 on the live database: three nullable columns and one check constraint, no data rewritten. Existing profiles get coordinates the first time anyone loads Discover or Inbox. Re-running `npm run seed:demo` also sets them for the demo towns.

## 2026-10-31 — The owner's "midnight" design applied to the live app

- **What:** the design exported from the playground (`docs/playground/designs/midnight-2026-10-31.json`, saved verbatim; the original is `original-warm-paper.json`) now drives the live app, not only the playground.
- **Where it lives:** colours and fonts in `@theme` and the other tokens in `:root` of `src/styles.css`; the module order in `DEFAULT_MODULES` (name above the photo, location below it centred, interest badge after the intent line); the Lucide icon set with the owner's per-place choices, size 0.9 and stroke 3 in `src/lib/live-design.ts`, applied by an `IconProvider` in the live route. The theme-colour meta tag is the new background.
- **Playground:** its defaults, "Reset" buttons and "Compare with live" now use this design; "Midnight" is the live palette (with the owner's accent `#99a9f5`) and "Warm paper" is labelled the original.
- **Fixes found while applying it:** a module's alignment now moves the whole line or pill (the location line stayed on the left); the account button used black-on-light colours that vanished on dark, so it uses the tokens; the live profile card now places the interest badge by the module layout.
- **Checks:** `scripts/live-design.test.mjs` keeps the saved JSON, `styles.css` and the code defaults in step and checks WCAG AA contrast of the live colours. The UX-rules test fixtures now start from the saved original design, so they do not depend on which design is live.
- **Rollback:** revert the merge commit; `original-warm-paper.json` can also be imported in the playground to compare.
- **Not changed:** copy, rules, scoring, the database, and `public/__grok` (the platform's install page and manifest keep their own colours).

## 2026-10-31 — Fix: matched people no longer appear in Discover

- **Symptom:** Sam was in Discover and Chat but not in the Inbox.
- **Root cause:** answering an interest (`reciprocate`) turns both interests from `pending` to `matched` and adds an active match. The Inbox needs a pending interest, so Sam left it; Chat needs an active match, so Sam appeared there. Every Discover exclusion was keyed on a pending interest, a dismissal, a pass, a report, a block or an **ended** match (`m.active = false`), so an active match was never excluded. This was always so; D1 (hide a pending incoming interest) could not cover it because the interest is no longer pending after a match.
- **Fix:** one predicate in `discoverRows` (`src/lib/intents-discover.ts`): any match row for the pair now removes them from Discover. This matches `matches_one_per_pair` and `allocateInterest`, which already treat any match as final. No migration and no data change; it applies to existing matches at once. Inbox, Chat and the profile view are unchanged.
- **Doc:** `docs/14` gains the hard filter "Already matched" and a revision note (the owner's go, 2026-10-31); CLAUDE.md's fixed rule says the same.
- **Tests:** `scripts/discover-visibility.test.mjs` maps who is visible in Discover, Inbox and Chat for twelve states of a pair, with a control profile that must never be hidden. It fails on the old query (the two matched cases and a pending-to-matched walk) and passes with the fix.
- **Left as is (product questions):** a person who dismissed your interest, and an expired interest, still leave the person visible in your Discover. Expiry is intended (`docs/13`); the dismissed case lets you spend tokens on them again without them being told, and needs a decision.

## 2026-11-01 — Playground "Save to GitHub" (owner only)

- **What:** a "GitHub" tab in the playground's Export / Import dialog. You name the design, press Save, and a pull request is opened that adds `app/docs/playground/designs/<name>.json` and `<name>.css`. The PR link is shown.
- **Decided by the owner:** a server route, owner-only (the token never reaches the browser); the owner is prompted for a name each time (empty field, Save stays disabled until named); contents are JSON and CSS: `<name>.json` plus `<name>.css` (the `@theme` block then the `:root` block, same values as the JSON), two commits on one branch.
- **How it stays safe:** the route (`/api/playground/save`) checks the owner on the server (`requireOwner`: 401 signed out, 403 not on `DEMO_ALLOWED_EMAIL`), refuses other origins, caps the body at 3 MB, validates the design with the same check as Import (unknown or unsafe values dropped), slugifies the name, and refuses a name whose JSON or CSS file already exists on the base branch. It commits to a new `playground/<name>-<timestamp>` branch and opens a PR; it never writes to `main`, never changes the live app, and error messages never contain the token. A failed commit deletes the new branch.
- **To switch it on (owner):** create a fine-grained GitHub token limited to this repository with Contents and Pull requests set to read and write; in Vercel add `GITHUB_DESIGN_TOKEN` and `GITHUB_DESIGN_REPO` (`owner/repo`), optionally `GITHUB_DESIGN_BASE` (default `main`); redeploy. Never paste the token into chat. Without them the button says it is not set up.
- **Tests:** `scripts/playground-github-save.test.mjs` (names, config, the five GitHub calls in order, no overwrite, refusals, cleanup, token never in a message). Checked by hand against a dev server: 503 not set up, 400 name/JSON/design, 413 too large, 403 other origin, 401 signed out, 403 not on the allowlist, and a signed-in owner reaching GitHub (a fake token was refused as expected). No real GitHub write was made.
- **Not built:** the GitHub write itself has not been exercised with a real token; do one save after adding the token and check the PR.

## 2026-11-01 — Dismissed and expired people in Discover: options written up

- **What:** `docs/demo/DISMISSED_EXPIRED_OPTIONS.md`: how dismissed and expired interests affect Discover today, the two issues (the sender can infer a dismissal from B reappearing at once; a send, dismiss, send loop limited only by tokens), and four options with a recommendation (hide the pair both ways after a dismissal).
- **Status:** open product question. No rule, query, test or live data changed.

## 2026-11-01 — A dismissal hides the pair both ways (DISMISS-01 pinned)

- **Decided by the owner:** option 2 of `DISMISSED_EXPIRED_OPTIONS.md`: no resend, no notice. The owner's two-round, higher-level resend with a last-chance notice was weighed against the locked no-bid rules and pinned as DISMISS-01 for review in public testing.
- **Changed:** `discoverRows` hides a person when either of you dismissed the other's interest (it used to hide only people the viewer dismissed). The Inbox is unchanged: a pending interest is still shown there. Existing dismissed interests in the database are covered at once; there is no migration.
- **Docs:** `docs/13` (Dismiss), `docs/14` (hard filters, revision note), CLAUDE.md (fixed rule, DISMISS-01 pin), the options doc (decision).
- **Tests:** the pair-state table in `scripts/discover-visibility.test.mjs`: "Sam dismissed my interest" is now hidden; expiry rows unchanged.
- **Not done here:** the server guard (option 4); built in the next entry.

## 2026-11-01 — Server guard for dismissed pairs (option 4)

- **What:** `allocateInterest` now refuses a send between two people when either dismissed the other's interest: `409 pair_unavailable`, nothing spent, no interest created. It covers both directions and direct API calls, which Discover's hiding cannot.
- **Quiet by design:** the caller gets the neutral `pair_unavailable`, never "dismissed". The `interest_rejected` event records `pair_dismissed` for the owner, and the dashboard's "refused by" table has a label for it (`dashRefusal_pair_dismissed`).
- **Not blocked:** reciprocate (`allowIncoming`), so an interest that is open in the Inbox can still be answered even if an older dismissal exists; and a resend after an expiry (unchanged, per docs/13).
- **Tests:** `scripts/dismissed-send.test.mjs` (neutral answer, nothing spent, owner record, both directions, other pairs and expiry unaffected, reciprocate allowed); the dashboard copy test lists the new reason.
- **No migration;** nothing changes for existing data beyond the new refusal.

## 2026-11-01 — Autonomous demo profiles (AUTOPILOT)

- **Decision (owner):** a fixed pool of autonomous profiles, not one per tester session; tick on the tester's own requests plus the daily cron; bot chat messages are a later stage; the public-deployment review is pinned.
- **Why not per session:** it would add rows for every session, bloat the pool, add retention and deletion work, clash with the demo reset guard and with re-used ids such as `demo-3`, and give nothing a fixed pool does not.
- **What:** 16 new demo profiles (40 in all: 19 men, 19 women, 2 non-binary; 28 nsa = 70%, 14 casual; every intent; towns 11–83 km from London). 14 are autonomous (7 personas). `src/lib/intents-autopilot.ts` makes the decisions; every action calls `allocateInterest`, `reciprocateInterest` or the normal dismissal, so the allowance, cap, costs, 409s, expiry and refund, blocks and Discover/Inbox filters apply unchanged. Deterministic, bounded (3 pending opens per tester, 6 actions per tick), allowance-checked before acting. Migration `0022_autopilot.sql` (additive). Wired into `getMe`, `listInbox` and `/api/cron/expire`; `DEMO_MODE=true` only, `DEMO_AUTOPILOT=off` to stop.
- **Tests:** `scripts/autopilot.test.mjs` (21): config and migration, determinism, delay, cap, every Discover filter, the 10-a-day cap and UTC reset, level drop-down, expiry refund once, 409, match / dismiss / silence, blocked sender, events set apart as test data. Population tests now read the config instead of a hard-coded 24.
- **Pinned:** `AUTOPILOT-01` and `REVIEW-PUBLIC-01` item 7 in `CLAUDE.md` (review before any public deployment). Bot chat messages: later stage.
- **Noted, not mine:** `dashboard-metrics.test.mjs` "the figures from a history made by the real code" is flaky on a clean tree too (fails about 1 run in 3; it compares event times that can share a millisecond).
- **After deploy:** run `npm run db:migrate` (the build does) then `npm run seed:demo` to load the new profiles and behaviour. Existing testers can get up to 3 opening interests at their next load.

## 2026-11-02 — Demo profile pictures (AVATARS)

- **What:** an illustrated, gender-matched, passport-style portrait for each of the 40 demo profiles, drawn in code (`scripts/generate-avatars.mjs`, `npm run avatars:demo`) into `public/uploads/demo-<n>.svg`, linked by `photoPattern` in the seed config. Hair colour, length and style, eye colour, face shape and skin tone are randomised per profile (seeded by profile number, so stable); only men get beards; grey hair is likely from 52.
- **Not photographs:** no image model was available. They are deliberately avatar-like. Real photos can replace them per profile (`photo` in the config).
- **Preview:** Playground sidebar section "6. Sample profile photos" (grid, gender filter, tap for details).
- **Display:** `/uploads/*.svg` already passes `cleanPhotos`; no schema change. Checked in the Playground at desktop and phone width, all images loaded. Not checked in a signed-in Discover card (dev mode is not seeded); run `npm run seed:demo` on the demo database to attach them.
- **Tests:** `scripts/avatars.test.mjs` (4): every profile has its own accepted picture, files are safe SVG and match the generator, gender match, variety.
- **After deploy:** run `npm run seed:demo` so the demo profiles point at their pictures.

## 2026-11-03 — Radix kit: overlay dim becomes a playground token (first Radix option)

- **What:** `--overlay-dim` (default 0.8, range 0.4 to 1) controls how dark the screen goes behind the kit's Sheet and ConfirmDialog. It replaces the fixed `bg-bg/80` with an `overlay-dim` utility in `styles.css`, and appears in the playground's "5. RGB and size" panel under "Sheets and dialogs". Open a sheet or dialog on the **Kit** screen to see it.
- **Live app unchanged:** at 0.8 the overlay's computed colour is identical to before (checked in a browser). The token is in `:root` of `styles.css` and in the saved design `midnight-2026-10-31.json` (one key added, because `live-design.test.mjs` keeps the saved JSON, `styles.css` and the code defaults in step). `original-warm-paper.json` is untouched; importing it fills the new token from the default.
- **Tests:** `scripts/radix-kit-tokens.test.mjs` (token def and default, the utility, both overlays use it and none hardcodes a dim).
- **Next, not started:** Motion tokens (`--motion-duration`, `--motion-ease`) for the kit's transitions, CSS only.

## 2026-11-03 — Motion options for the Radix kit (CSS only)

- **What:** two playground tokens, `--motion-duration` (seconds, default 0.15, range 0 to 0.6, 0 turns it off) and `--motion-ease` (Standard, Gentle, Soft or Even). They drive the kit's only transitions today, the Switch's colour and thumb movement, through two `styles.css` utilities (`motion-colors`, `motion-transform`) that replace Tailwind's fixed `transition-colors` and `transition-transform`. Controls: "Motion" group in the playground's "5. RGB and size" panel; toggle the switch on the **Kit** screen to see it.
- **Live app unchanged:** defaults are Tailwind's own (150 ms, standard curve); the computed styles match (checked in a browser). Reduced-motion users still get none: `motion-reduce:transition-none` still wins (checked with reduced motion emulated).
- **No new package.** Added the `ease` token kind (a preset list, like "Radius full"). Both tokens are in `:root` and in the saved `midnight-2026-10-31.json` (the live-design test keeps them in step).
- **Not done (needs a decision):** Sheet and dialog open or close animations. Today they have none, so adding one changes the live look; the tokens are ready to drive it. The `motion` package is not needed for that.
- **Built on top of the overlay-dim change (#72)** (same files), so merge #72 first.
- **Tests:** two more tests in `scripts/radix-kit-tokens.test.mjs`.

## 2026-11-03 — Sheet and dialog open/close animation (owner: go)

- **What:** the kit's Sheet and ConfirmDialog now fade the dim and fade-and-rise the panel (1 rem) on open, and reverse it on close. Radix waits for the close animation before removing the element (checked: they are removed in every case below).
- **Follows the motion tokens:** duration is twice `--motion-duration` (0.3 s by default), easing is `--motion-ease`; speed 0 turns it off. Reduced-motion users get none (the utilities `kit-fade` and `kit-rise` switch the animation off in a `prefers-reduced-motion` block).
- **This changes the live look:** the sheets used to appear instantly. It is deliberately calm (docs/15): no bounce, no overshoot, no countdown or pressure effect, nothing that signals urgency.
- **Checked in a browser:** default (`kit-rise-in`, 0.3 s), speed 0 (0 s), and reduced motion (`none`), on both the Sheet and the ConfirmDialog; each opens, closes with Escape and is removed.
- **Tests:** one more test in `scripts/radix-kit-tokens.test.mjs`.
- **Rollback:** revert the PR, or set Transition speed to 0 in the saved design.

## 2026-11-09 — Playground "Discovery" mockup (playground only, owner exception)

- **What:** a new **Discovery** screen in the playground (`components/playground/DiscoveryPlayground.tsx`, wired like the Kit screen: `SCREEN_IDS`, the tab label, `screens.tsx`). It draws the owner's mockup in two layouts: **Variation A** (default; large four-segment ring, thick LOW / MEDIUM / HIGH pill under the card, small chart) and **Variation B** (thin ring and legend, compact control, larger chart). A Radix ToggleGroup switches them; `motion` (AnimatePresence, a spring, a sliding thumb) animates it, and reduced motion is honoured. Mock data only: no fetching, no scoring, nothing reads or writes the app.
- **Owner exception:** the mockup shows compatibility percentages and a ring (docs/15 A8), a LOW / MEDIUM / HIGH scale instead of the three locked badge words (A6), and a percentage chart (A6, A8). The owner supplied the mockup as the spec, so it is built as drawn, **for the playground only**. It cannot be adopted into the live app without a new product decision and a change to `docs/15`, which was **not** edited. The file header and an on-screen line say "Design Playground only — Discovery mockup".
- **Outside `components/playground/`:** `lib/playground/types.ts` (one screen id), `package.json` and the lockfile (`motion`). The live app (`routes/index.tsx`), services and token logic are untouched.
- **Deviation from the brief:** there is no `DesignPlaygroundDemo`; the playground root is `PlaygroundPage`, which also holds the editor, export and Save to GitHub. Discovery is a tab, not a replacement, and the playground still opens on Discover. "Opens on Variation A" applies when the Discovery tab is opened.

## 2026-11-09 — Playground opens on the Discovery screen

- **What:** the playground's default screen is now `discovery` (Variation A), not `discover` (`defaultState()` in `lib/playground/types.ts`). A first visit, and "Reset all", open on the Discovery tab. A browser that already has a saved playground keeps its own last screen. The live app is untouched; "Compare with live" and the tests do not depend on the default screen.
- **Undo:** change the one word back to `"discover"`.

## 2026-11-09 — Motion rules (docs/16) and calm press and fade on You (replaces PR #66)

- **What:** `app/docs/16_MOTION_RULES.md` (rules for agents doing animation work, approved by the owner 2026-11-03) updated at the owner's request: the `motion` package is installed (playground only; ask before using it in the live app) and animation uses the existing Motion settings (`--motion-duration`, `--motion-ease` and the shared utilities) instead of new fixed numbers. The You screen's Add photo, Remove last photo and Save shrink to 98% while pressed (`motion-press`), and its edit and preview panels and the save note fade in (`motion-fade-in`). Both are new utilities in `styles.css` that follow the Motion settings and switch off under reduced motion.
- **Owner decisions:** the change is limited to docs/16 plus the You change. The Motion AI Kit files (`.claude/skills/motion/`, `.claude/agents/motion-reviewer.md`) and `.mcp.json` from #66 are **not** included. The owner accepted that a project-level `.mcp.json` connects every agent session to a third-party server and that its results are untrusted text; that step comes separately.
- **Layout check:** before and after screenshots of the You screen (Edit and Preview, on iPhone 15 Pro, Galaxy S23 Ultra, Galaxy A51 and the short screen, 8 images). Sizes are identical; 4 of 8 are byte-identical and the rest differ only in anti-aliased glyph edges, including text this change does not touch, so no layout moved. With full motion on, the only difference is gradient dithering in the sample photo (max channel difference 13 of 255).
- **Not changed:** the Edit / Preview tab pills have no press effect: they are the shared kit `Tabs`, so that is a kit change for later. No copy, rule, token or product behaviour changed.

## 2026-11-09 — Tab pills get the calm press (kit Tabs)

- **What:** the shared kit `Tabs` (`components/ui/tabs.tsx`, used for Edit / Preview on You and on the Kit screen) now uses the `motion-press` utility: a tab shrinks to 98% while pressed and eases between its two looks over the Motion duration. It follows `--motion-duration` and `--motion-ease`; under reduced motion there is no scale and no transition. One class added; no layout, wording or behaviour change.
- **Checked in a browser:** pressed under normal motion, the tab's `scale` is 0.98 and the transition covers colour and scale (0.15 s); under reduced motion the scale stays 1 and transitions are off; the tab still selects on release.
- **Layout check:** before and after screenshots of You (Edit and Preview, iPhone 15 Pro): same size; the tab pills are pixel-identical; the only differences are anti-aliased edges of the large display text, which this change does not touch.
- **Not done:** the Motion tools step (the `/motion` skill, `motion-reviewer` agent and `.mcp.json`) was blocked as agent self-modification; it needs the owner's permission rule or the owner adding the files. Nothing for it has been written. The plan for that step includes a docs/16 section saying the repo's rules win over the third-party tool files (the skill tells agents to run `npx motionscore`, to install referenced packages and to run audits proactively, none of which docs/16 allows).

## 2026-11-09 — Motion tools added (the deferred step from #66)

- **What:** the Motion AI Kit (`npx motion-ai@14.2.0`) for Claude Code at project scope: the `/motion` skill (`.claude/skills/motion/`, 11 files), the `motion-reviewer` agent (`.claude/agents/motion-reviewer.md`) and `.mcp.json` with the free `motion` MCP server only (`https://mcp.motion.dev`). The files are byte-identical to the ones in PR #66; the paid `motion-plus` server is not configured.
- **Owner decisions:** the owner accepted that a project-level `.mcp.json` connects every agent session in this repo to a third-party server and that its results are untrusted text (2026-11-09), and asked for this step after reading the review. The skill files were read in full first; they contain no hidden instructions.
- **Rules win over the tool files:** `docs/16` gains section 8, "This doc wins over the tool files": no `npx` or installs of packages the skill names without asking the owner (the skill's runtime audit runs `npx motionscore`; the codex page says to install referenced packages), no proactive audits, no bounce or overshoot, Motion+ mentioned at most once, wording in `copy.ts`. `CLAUDE.md` names the tools in the `16_MOTION_RULES` pointer.
- **What it means for sessions:** Claude Code asks for approval before using a project MCP server; the skill appears as `/motion` and the agent as `motion-reviewer`. `motion-reviewer` and MotionScore audits need Motion+ and are expected to be refused (`docs/16` section 3).
- **Tests:** `scripts/radix-kit-tokens.test.mjs` (docs/16 section 8; only the free server is configured; the skill, agent and MCP config come together). Not run: the full suite.
- **Undo:** delete `.mcp.json`, `.claude/skills/motion/` and `.claude/agents/motion-reviewer.md`; docs/16 section 8 can stay.

## 2026-11-09 — Dashboard tester count from beta sign-ups (rebased replacement for PR #77)

- **What:** the number behind the dashboard's "anecdotal under 5 testers" warning, the percentage thresholds and the Testers and Events tiles is now the count of distinct real accounts that signed up during the whole beta (ignores the date window and filters), not the accounts seen in the window. "Testers active" is unchanged. Docs record that `CRON_SECRET` is set (owner-confirmed 2026-11-04) and that the demo is a closed group of friends with no tester cap. No migration, product rule or scoring change.
- **Rebased on current main:** #77 conflicted with #78 (equation lines) on the same dashboard lines; both are kept. The Testers tile's explanation text (`dashEqTesters`) now says it counts sign-ups over the whole beta; before, it still said "at least one event in the window", which would have been wrong after the change.
- **Open for the owner (unchanged from the review):** the "anecdotal" label now depends on sign-ups, not on the people whose events are in a table, so a window with 2 active people can look less anecdotal once 8 have signed up. The alternative is the smaller of the two numbers. Chosen: the sign-up count, as the owner asked. The count includes the owner's own account.
- **Tests:** `scripts/signups-tile.test.mjs` (the sign-up count tests from #77 plus one that the Testers explanation matches). Checked: signups, dashboard, demo-dashboard and copy tests (29 pass). Not checked in a live browser with real data.

## 2026-11-09 — Autopilot tests no longer depend on the time of day

- **Problem:** three tests in `scripts/autopilot.test.mjs` (allowance drops to a level it can pay for; a second interest is still a 409; a bot that cannot afford a reply leaves the interest alone) failed when run late in the UTC day. They run the bot "an hour from now" while the seeded accounts carry the real clock's allowance day, so a run that crossed midnight UTC rolled the daily allowance over mid-test.
- **Fix:** a `soon(query)` helper returns "an hour from now" and sets the accounts' allowance day to that moment's day (11 call sites). The 409 test also passes that same moment to its own `allocateInterest` call, since another clock would roll the allowance back. Test code only; no app code changed.
- **Proof:** with the clock forced to 23:45 UTC (a preload that shifts `Date`): the old file fails the same 3 tests, the fixed file passes 21 of 21; on the real clock it also passes 21 of 21.
- **Still clock-relative:** a few tests anchor on the real time and add minutes or days (the join-delay, 3 day and 7 day tests). They don't assert on the daily allowance, so they are not affected by midnight; they were left alone.

## 2026-11-09 — Discovery mockup: Variation A now matches the mockup (playground only)

- **What:** `components/playground/DiscoveryPlayground.tsx` updated to the refined mockup. **Variation A** (default): the four ring values curve around the ring (Compatibility 92% on top, Values, Interests and Lifestyle around it), name, location and bio, one-line interest pills (the last clipped, as drawn), the "Looking For" line, a thick LOW / MEDIUM / HIGH pill overlapping the card edges with a glowing selected state, the Intent Allocation chart with "confirm ›", and the bottom tab bar (Matches, Explore, Messages, Profile). It fits one iPhone 15 Pro screen with no scrolling. **Variation B:** the same elements, denser: a thin ring beside its legend, no interest pills, a compact control and a larger chart.
- **Switching:** the settings icon opens a Radix Popover (inside the phone) with a Radix ToggleGroup for Variation A / B; a Radix Tooltip names the icon; `motion` (AnimatePresence, spring) animates the change and a sliding thumb animates LOW / MEDIUM / HIGH; reduced motion is honoured. The switch moved there so Variation A shows only the mockup; the "Design Playground only — Discovery mockup" label is in the file header and the popover.
- **Still the owner exception:** the percentages, the ring, LOW / MEDIUM / HIGH and the percentage chart break docs/15 A6 and A8, so this stays playground-only and cannot be adopted into the live app without a new decision (see the earlier entry). Mock data only; the sample photo is a generated illustration, not a person.
- **Tests:** `scripts/discovery-playground.test.mjs` (playground-only label, defaults to A, Radix and motion used, no product logic or fetching, only the playground imports it).

## 2026-11-09 — You page redesigned in the Discovery style (playground only)

- **What:** a new **You (redesign)** screen in the playground (`components/playground/YouPlayground.tsx`, wired like Discovery: `SCREEN_IDS`, the tab label, `screens.tsx`). The existing **You** tab still previews the live screen and is unchanged. **Variation A** (default): large photo ring, "Change photo", an Edit / Preview toggle, rounded cards for Name, Age, Location and Bio, Interests as removable pills with an add field, "Looking For" as Radix ToggleGroup chips, the LOW / MEDIUM / HIGH control labelled "Intent strength", a Save button with a mock "Saved" note, and the bottom tab bar. **Variation B**: denser: small ring beside the name, paired Name and Age fields, a two-line bio, no interest pills in the preview. The settings icon opens the A / B switch, as on Discovery.
- **Reuse:** `DiscoveryPlayground.tsx` now exports `spring`, `arc`, `SEGMENTS`, `CARD_CLASS`, `LevelControl` (with a label prop), `TopBar` (with a caption prop) and `BottomBar`; the You screen imports them. No visual change to Discovery.
- **Rules:** mock data only; edits live in component state and are lost on reload. The ring is **decorative, with no numbers** (docs/15 A8). The LOW / MEDIUM / HIGH control follows the owner's Discovery exception (A6): playground only, not adoptable into the live app without a product decision. Nothing outside the playground changed; the live You screen and `routes/index.tsx` are untouched. One screen id was added in `lib/playground/types.ts`.
- **Tests:** `scripts/you-playground.test.mjs` (playground-only label, defaults to A, reuses the Discovery pieces, motion and ToggleGroup, no numbers or product logic, only the preview imports it); the Discovery test now allows the You screen to import its pieces.

## 2026-11-09 — Chat page redesigned in the Discovery style (playground only)

- **What:** a new **Chat (redesign)** screen in the playground (`components/playground/ChatPlayground.tsx`, wired like the You screen: `SCREEN_IDS`, the tab label, `screens.tsx`). The existing **Chat** tab still previews the live screen. **Variation A** (default, from the owner's mockup): the "It's a match" card with both badge words (Charlotte in blue, You in red) and the photo, quiet Block / Unmatch / Report pills, glowing gradient message bubbles (theirs left, yours right), a glowing composer with "Say hello", and a bottom bar with icons (Matches, Discover, Messages, Profile). **Variation B**: denser: a compact match card, flat bubbles, an icon-only send button. Both fit one iPhone 15 Pro screen with no scrolling.
- **Editable in the playground:** the app's own wording (match title and line, the badge line, Block, Unmatch, Report, Say hello, the composer placeholder, the confirm dialogs) goes through `T` / `useT`, so the sidebar's Copy and fonts panel edits it. The sample itself is editable too: tap a message to edit or remove it, send new ones, and use the settings icon to rename the person and pick both badge words (only the three locked words). The same settings icon switches A / B.
- **Rules kept:** docs/13 says both people see "It's a match" and both badges, so the card is compliant. No costs, balances or numbers. Block and Unmatch use the shared kit `ConfirmDialog` and ask first; nothing notifies the other person (docs/15 A11). The glow is decoration and never means "read" or "seen". The mockup's odd sample message text was replaced with the sample conversation already in the playground.
- **Reuse:** the screen uses the Discovery pieces (`spring`, `CARD_CLASS`, `TopBar`), and `TopBar` gained a `children` slot for extra settings. No visual change to Discovery or You.
- **Tests:** `scripts/chat-playground.test.mjs` (playground-only label, defaults to A, wording through `T` / `useT` with real copy keys, both badges and only the locked words, no costs or receipts, ConfirmDialog, motion and Radix, only the preview imports it); the Discovery test now allows Chat to import its pieces. Nothing outside the playground changed except one screen id in `lib/playground/types.ts`.

## 2026-11-09 — Inbox page redesigned in the Discovery style (playground only)

- **What:** a new **Inbox (redesign)** screen in the playground (`components/playground/InboxPlayground.tsx`, wired like You and Chat). The existing **Inbox** tab still previews the live screen. No mockup was supplied, so it applies the Discovery, You and Chat language. **Variation A** (default): roomy dark cards, a circular photo in a plain ring, name and age, city, the badge word as a pill, "Open profile". **Variation B**: compact rows. Either way a card opens in place (motion) to show the bio and interest pills, then the live "Express interest back" sheet, "Not for me", and quiet Block and Report. Empty state "Your inbox is quiet.", and the struck-through Dismissed list at the foot. Bottom bar as on Chat.
- **Editable in the playground:** the app's own wording goes through `T` / `useT`, so the Copy and fonts panel edits it. The sample is editable from the settings icon: rename each person, pick each person's badge word (only the three locked words), "Bring everyone back". The same icon switches A / B.
- **Rules kept (docs/15, docs/13):** badge word only; no cost, balance, count, score, "new" marker, timer or "seen" or "read" on the recipient's side; list order is the sample order (the hidden Inbox boost is never shown); the ring is identical for every badge, tint only, no glow, nothing bigger for Strong interest (A6); "Not for me" is quiet and leaves a struck-through line; Block asks first and tells no one (A11). The reply uses the live `ExpressInterest` sheet, so your own costs appear only there. Replying shows a mock "Matched with X: it would open in Chat" note. No owner exception is needed.
- **Reuse:** `BadgePicker`, `TabBar` (with an `active` prop) and the `Badge` type are now exported from `ChatPlayground.tsx`; the screen also uses the Discovery pieces and the real `DismissedList`.
- **Tests:** `scripts/inbox-playground.test.mjs` (playground-only label, defaults to A, wording through `T` / `useT` with real copy keys, no costs, counts, markers or receipts, tint-only ring and no glow, DismissedList and ConfirmDialog, motion, only the preview imports it); the Discovery and Chat tests now allow the Inbox screen to import their pieces. Nothing outside the playground changed except one screen id in `lib/playground/types.ts`.

## 2026-11-09 — Landing page redesigned in the Discovery style (playground only)

- **What:** a new **Landing (redesign)** screen in the playground (`components/playground/LandingPlayground.tsx`, wired like the other redesigns). The existing **Landing** tab still previews the live screen. No mockup was supplied, so it applies the established language. **Variation A** (default): a large photo in a decorative four-segment ring, then the app name, the headline, the line and a gradient Start pill, stacked from the bottom, centred. **Variation B**: left-aligned and denser: a small ring beside the app name, a smaller headline, the same text and Start.
- **Editable in the playground:** all the wording uses the live Landing's own copy keys through `T` (`appName`, `landingTitle`, `landingBody`, `landingStart`, `landingChecking`), so the Copy and fonts panel edits it. The settings icon (which also switches A / B) has a Radix Switch that shows the "Checking your session…" state in place of Start, animated with `motion`. Start only shows a mock note; nothing signs in.
- **Rules kept:** the ring is decorative with no numbers or labels (docs/15 A8); no countdown or waiting pressure; no wording beyond the app's copy keys (the one mock note is playground text). No owner exception needed.
- **Reuse and a small refactor:** the settings gear and its popover were extracted from `TopBar` into an exported `VariationMenu` in `DiscoveryPlayground.tsx` (the top bar renders the same as before) so a screen with no top bar can use it. The other redesigns and Discovery are unchanged.
- **Layout note:** `min-h-full` on a screen root does not resolve in the preview (the parent's height is not definite), so Landing uses `flex-1` to fill the screen. The You, Chat and Inbox screens use `min-h-full` and only look right because their content fills the screen; if their content ever gets shorter they would not stretch.
- **Tests:** `scripts/landing-playground.test.mjs` (playground-only label, defaults to A, all five copy keys through `T`, no numbers or waiting wording, Radix Switch and motion, reuses the Discovery pieces, no sign-in or fetching, only the preview imports it); the Discovery test now allows Landing to import its pieces. Nothing outside the playground changed except one screen id in `lib/playground/types.ts`.

## 2026-11-09 — Onboarding page redesigned in the Discovery style (playground only)

- **What:** a new **Onboarding (redesign)** screen in the playground (`components/playground/OnboardingPlayground.tsx`, wired like the other redesigns). The existing **Onboarding** tab still previews the live screen. No mockup was supplied, so it applies the established language, and this completes the set: Discovery, You, Chat, Inbox, Landing and Onboarding. **Variation A** (default): the "How interest works" intro and a three-step flow with a slide between steps: about you (name, age, city, gender chips), the intent chips, and a review card (photo in a decorative ring, name, place, intent, gender) with Back and a gradient "Start browsing". **Variation B**: the same form on one denser page.
- **Editable in the playground:** all the wording uses the live Onboarding's own copy keys through `T` / `useT` (title, line, Name, Age, City, Gender, Intent, the error, Start browsing, Back, Next), so the Copy and fonts panel edits it. The form is live in the component. The settings icon (which also switches A / B) has a Radix Switch that shows the error message so its wording can be edited, and a "Clear the form" button. Submitting with a missing name or city, or an age under 18, shows the live error wording; a valid form shows a mock "Profile saved" note. Nothing is stored.
- **The app's own options:** the intents (with their labels, "Short-term or FWB" included) and the gender options come from the read-only constants in `intents-profile.ts` and the existing label keys; nothing was invented or relabelled.
- **Rules kept:** the ring is decorative with no numbers or labels (docs/15 A8); no pressure wording; no wording beyond the app's copy keys (the mock notes are playground text). No owner exception needed.
- **Tests:** `scripts/onboarding-playground.test.mjs` (playground-only label, defaults to A, eleven copy keys through `T` / `useT`, the app's own intents and genders, no numbers or pressure wording, Radix and motion, no sign-in or fetching and only the profile constants imported, only the preview imports it); the Discovery test now allows Onboarding to import its pieces. Nothing outside the playground changed except one screen id in `lib/playground/types.ts`.

## 2026-11-09 — Drag-and-drop sections on the six redesign screens (playground only, PR 1 of 2)

- **Owner decision:** all elements and sections on the redesign screens must be drag-and-drop in the playground; chosen scope: **reorder sections, saved**. Also chosen for the live design (to come): Landing A, Onboarding B, Discover A, Inbox A, Chat B, You B. The content changes that came with those choices (Discover shows Low / Medium / High instead of percentages, Chat hides the received level, You gets a graph of recent allocations) are **PR 2**, not in this change.
- **What:** each redesign screen is now a list of sections. The settings gear has a Radix Switch "Drag sections to reorder" and a "Reset section order" button. With the switch on, every section gets a dashed outline and a 44 px grip handle: drag it up or down (`motion` Reorder), or focus it and press the arrow keys; a screen-reader line announces each move. With it off, sections render in their saved order inside layout-neutral `display: contents` wrappers, so nothing looks different (checked: 11 of 12 before and after screenshots are byte-identical; the twelfth differs in a 3 px strip). The top bar and tab bar are navigation chrome and do not move. Inbox people keep their order (the Inbox order is not something users arrange).
- **Sections:** Landing A (ring, app name, headline, line, Start) and B (ring and name, headline, line, Start); Onboarding A (intro, current step, Back and Next) and B (intro, about you, looking for, message and Start); Discovery A and B (ring, profile card, intent level, chart); Inbox (received interests, dismissed list); Chat (match card, Block / Unmatch / Report, messages, message box); You (photo and name, edit or preview, form, intent strength, save). Each variation keeps its own order.
- **Saved and exported:** the order lives in the playground state at `layout.screens["<screen>:<variation>"]` (a list of section ids), so it persists in the browser, appears in the JSON export and goes through Save to GitHub. An older saved design without it still imports (it loads with no saved orders, so every screen opens in its default order). Unknown or missing ids are repaired on load (`resolveOrder`). The module actions for the profile card now keep `layout.screens`. "Reset all" clears them.
- **Code:** `lib/playground/section-order.ts` (pure), `components/playground/sections.tsx` (`SectionStack`, `DesignControls`), `components/playground/motion-presets.ts` (the shared spring, re-exported from `DiscoveryPlayground`), `layout.screens` in `types.ts` and two store actions. Nothing outside the playground changed.
- **Checked in a browser:** all 12 screen and variation combinations: keyboard move, saved in state; a real mouse drag, saved, still there after a reload, and Reset restores the default; the export contains the order; importing an old design clears it.
- **Tests:** `scripts/section-order.test.mjs` (resolve, move, repair) and `scripts/playground-sections.test.mjs` (the saved shape, the store actions, SectionStack, and that every screen uses it in both variations).

## 2026-11-09 — Chat hides the received level; You gets a 7-day allocations graph (playground only, PR 2 of 2)

- **Owner decisions:** Discover keeps its percentages (**no change**: the merged Discovery already shows them; an earlier "hide %" message was replaced by "Show %"); Chat hides the received level and shows your own level as Low / Medium / High (chosen from three readings); You adds a graph of the last 7 days of allocations. All playground-only exceptions, each written in its file's header.
- **Chat (both variations):** the match card no longer shows the other person's level at all. Your own line shows Low, Medium or High (your level mapped Interested = Low, Highly interested = Medium, Strong interest = High) instead of a badge word. The sample editor lost "Their badge" and "Your badge" and has "Your level" (Low / Medium / High). **Must be settled in the docs before it can go live:** docs/13 says both people see "It's a match" and both badges, and the three badge words are locked (docs/12, docs/15 A6).
- **You (both variations):** a new draggable section "Recent intent allocations": a small line graph of your last 7 days (oldest first, "6d" to "Today"), tokens allocated per day from 0 to the daily limit of 10, sample numbers only, "Only you see this". It sits between Intent strength and Save by default. **Must be settled in the docs before it can go live:** docs/15 and the Radix skill ban meters for tokens, and "Spent" is a banned word (the wording avoids it); the sender's own private view is otherwise allowed (A10). Needs a "Needs decision" verdict.
- **Not changed:** the live app, the real Chat and You screens, Discovery. The redesign tabs only.
- **Tests:** the Chat test now asserts the received level is gone and the tier mapping and exception note are present; a new You test covers the graph (a draggable section, sample data, no banned wording, exception noted).

## 2026-11-09 — The two playground exceptions are settled in the locked docs (docs only)

- **Owner decisions** (three questions, one at a time): (1) **Low / Medium / High only for your own level on the Chat match card**, with the three badge words staying locked everywhere else; (2) **the You graph plots tokens per day, visible only to you**; (3) **docs only now**, not the live app.
- **Chat (docs/13, 12, 15, 08, 11):** the match screen no longer shows both badges. Each person sees only their own level as Low / Medium / High (Low = Interested, Medium = Highly interested, High = Strong interest) and **never the other person's**, from either side. The Inbox badge before a reply is unchanged. `docs/13` line 5 of "How a match is created", `docs/12` rule 4 and the Match section, the locked-words note, `docs/15` A6, `docs/08` step 2 and the `docs/11` checklist item were amended, each with a dated note. `docs/13` records that this revision is the Gate its "Changes require a new Gate" asks for.
- **You graph (docs/15 A10, docs/12):** a plain line of the tokens you allocated each of the last 7 days, 0 to the daily limit of 10, labelled "Recent intent allocations", visible only to you on your own You screen: no levels, names, totals, targets or comparison, never the word "Spent", not a meter, never on the recipient's side. `docs/12` keeps "Spent" banned and says so next to the graph.
- **Also:** `docs/15`'s status line and a closing note record the revision (verdict for both: Passes under it). The root `CLAUDE.md` has the new fixed rule, plus a reminder in `REVIEW-PUBLIC-01` that the final privacy notice should say your own recent allocations are shown back to you. The playground headers for Chat and You now say "settled" instead of "must be settled" (their tests too).
- **Not done (on purpose):** the live app is unchanged. The live Chat card still shows the other person's level (`their_badge` is sent to the client), and You has no graph. Building them is separate: for Chat, stop sending the other person's level and add a copy key for the tier line; for You, add a query over your own past allocations (with a retention check) and the graph. The Radix skill (`.claude/skills/radix/SKILL.md` section 4) still lists meters for tokens as "never use"; this file was not edited (agent configuration), and `CLAUDE.md` and the locked docs win over it, but it should be updated when the graph is built.
- **Tests:** `scripts/docs-level-rules.test.mjs` keeps the docs, `CLAUDE.md` and the playground in step (the tier mapping, no leftover "both badges" rule, the graph rules, the dated revision notes).

## 2026-11-09 — Live Chat card: each person sees only their own level (built)

- **What:** the first live build of the 2026-11-09 decision (docs/12, 13, 15). On the Chat match card, each person now sees only **their own level, as Low / Medium / High** ("You · Medium"), and **never the other person's**. The other person's level is not hidden in the browser: the server no longer selects or sends it. The Inbox badge a recipient sees before replying is unchanged.
- **Server:** `listMatches` (`intents.functions.ts`) no longer reads the other person's level or the viewer's copy mode for it, and returns `matchItem(row)` from the new pure module `lib/intents-match-view.ts` (`my_tier` only; `LEVEL_TIER`: standard = low, high = medium, strong = high). **Screen:** `components/screens/chat.tsx` shows the person's name and `You · {tier}` through three new copy keys, `tierLow`, `tierMedium`, `tierHigh` (in `copy.ts`, listed in the playground's Chat wording group and its recipient-wording check). `ChatMatchView` is now `{ id, other_id, display_name, my_tier }`.
- **Not changed:** the badge words (Inbox, sender's picker, Dismissed list), costs, scoring, casual mode's badge wording (the tier words are the same for everyone), the Chat screen's look, and the messages. The full Chat redesign (glowing bubbles and so on) is **not** part of this change; it stays playground-only.
- **e2e specs updated:** `04-recipient` and `06-autopilot` used to assert both badges in Chat; they now assert `You · {tier}` and that none of the three badge words appears next to the other person (new `TIER` and `ANY_BADGE` in `e2e/lib/rules.ts`). Both passed against the real production build with two real browsers (28 s).
- **Checked:** before and after screenshots of the live card (`Maya` and `You · Medium`; the old card showed both levels); full suite and lint (see the PR).
- **Not built yet:** the You graph (the other half of the decision).
- **Undo:** revert the PR. No migration, no data change.

## 2026-11-09 — Live You graph: your own recent intent allocations (built)

- **What:** the second live build of the 2026-11-09 decision (docs/12, 15 A10). The You screen (Edit view, not Preview) shows a plain line of your own tokens per UTC day for the last 7 days, oldest first, today last, scale 0 to 10, titled "Recent intent allocations". No levels, names, totals, targets or comparison; never the word "Spent"; not a meter.
- **Server:** `listAllocations` (`intents.functions.ts`) takes no input and reads only `context.userId`; the query lives in `lib/intents-allocations.ts` (sums `interests.cost` by UTC day for the sender, zero-fills missing days, clamps to 0..10).
- **Data:** no migration. `interests` rows are already removed on account deletion (`intents-retention.ts`).
- **Privacy:** the final notice should say your recent allocations are shown back to you (reminder in CLAUDE.md REVIEW-PUBLIC-01). No wording drafted here.
- **Undo:** revert the PR.

## 2026-11-10 — Playground: Sign-in, Privacy notice and Express interest redesigns (Design Playground only)

- **What:** three more screens in the Discovery style, from the "missing from the new design" list (items 1, 2 and 4): **Sign-in (redesign)** (`SignInPlayground.tsx`: Sign in, Create account, Forgot password and New password, picked in the settings, with each page's message on a Switch), **Privacy notice (redesign)** (`NoticePlayground.tsx`: only the look; the text is the live placeholder, saving and error states on Switches), and **Express interest (redesign)** (`ExpressPlayground.tsx`: the sender's sheet with tokens left, the three levels and costs, Send interest after a pick, Not now; plus Discover's empty state on a Switch). Each has Variation A and B and draggable sections.
- **Rules kept:** wording only through the live copy keys (no new wording; no privacy or terms text written, RETENTION-01 / FINAL-LEGAL-01); the sheet has no default pick, Send waits for a pick, costs only in the sender's sheet (docs/12, docs/15 A10); no compatibility numbers (the sign-in ring is decorative); nothing signs in, sends, spends or fetches.
- **Live app unchanged.** These are playground-only until the owner picks a variation and asks for the live build.
- **Tests:** `scripts/redesign-entry-screens.test.mjs`; `discovery-playground` and `playground-sections` lists updated.

## 2026-11-10 — Playground: Discovery ring scaled, no numbers (Design Playground only)

- **Owner decision 2026-11-10:** keep the four-segment ring but remove every number. Each segment (Compatibility, Lifestyle, Interests, Values) owns a quarter of the ring and fills it in proportion to a hidden value; the owner ruled the scale indicative, not a displayed score. Approved values: 92 / 60 / 35 / 78 (from the "Variation A, varied example" mockup).
- **Changed:** `SEGMENTS` in `DiscoveryPlayground.tsx` now derives each arc from its value (`SLOT` 90°, `GAP` 8°); ring labels show names only (centred on each quarter); the Variation B legend shows names and colours only; the aria label has no values. The Landing, Onboarding, Sign-in and You redesigns reuse `SEGMENTS`, so their decorative rings scale too (still no labels or numbers).
- **Not changed:** the live app; the separate percentage chart on the Discovery mockup.
- **Tests:** `scripts/discovery-ring.test.mjs` (approved values, the scaling formula, no number rendered).

## 2026-11-10 — Profile card module order: "Looking for" first (owner's new design)

- **What:** the owner's new playground design (`docs/playground/designs/midnight-2026-11-10.json`, saved verbatim) now drives the live profile card. The only difference from `midnight-2026-10-31.json` is the module order: intent (Looking for) first, then name and age, photo, bio, location, interest badge, details, interests, prompts. Theme tokens, palette and icons are identical.
- **Rule check (docs/15 A7):** the interest badge still comes after photo, name and bio. The intent line is not the badge.
- **Playground-only fields in the JSON:** `tierColors`, `preset` and `layout.screens` are not used by the live app.
- **Code:** `DEFAULT_MODULES` in `components/screens/modules.ts`; `live-design.test.mjs` and `live-design.ts` point at the new file. The 2026-10-31 file stays as history.
- **Undo:** revert the PR.

## 2026-11-10 — Live Discover: the scaled ring (first screen of the redesign adoption)

- **Owner decisions 2026-11-10:** adopt the redesigns into the live app one screen per PR, starting with Discover; the "indicative, no numbers" ring ruling applies to the live app (docs/15 A8 revision); the live ring's four segments are the real score parts (Distance, Age, Intent, Active, docs/14); the LOW/MEDIUM/HIGH control and the % chart are not adopted (the sender keeps the badge words and costs in the Express interest sheet); `motion` approved for live Discover only (docs/16).
- **Server:** `compatibilityParts` returns the four parts; `compatibility` is their rounded sum (unchanged). `listDiscover` adds `ring` (each part's share of its maximum, in tenths, `ringParts`) and `photo` (first photo; `discoverRows` selects `p.photos->>0`). The score itself is still not sent; order unchanged.
- **Screen:** `components/screens/discover-ring.tsx` above the profile on Discover: photo in the ring, labels via `ringDistance` / `ringAge` / `ringIntent` / `ringActive`, aria `ringAria`; accent token colours; draws in with `motion` over `--motion-duration`, none under reduced motion.
- **Express interest sheet:** unchanged. It already has the redesign's contents and order (tokens left, badge words with costs, Send after a pick, Not now); the redesign's gradient colours are not design tokens, so they were not copied.
- **Tests:** `scripts/discover-ring-live.test.mjs`.

## 2026-11-10 — Live Inbox: redesigned card (second redesign screen)

- **What:** the Inbox card now leads with the sender's photo in a plain decorative ring (one accent border, no segments, no data), then name and age, city and the badge; "Open profile" sits under it. All actions are unchanged and stay visible (Express interest back, Not for me, Block, Report).
- **Server:** `inboxRows` selects `p.photos->>0 as photo`; `listInbox` adds `sender.photo` only. The response still carries no level, cost, score or ring (e2e `04-recipient` and `06-autopilot` guards unchanged).
- **Not adopted from the playground:** the per-level badge tints (they would need the level in the response, which the guards forbid) and the collapsed chevron (it would hide the reply and safety actions behind an extra tap). `motion` is not used here (docs/16: Discover ring only).
- **Tests:** `scripts/inbox-redesign-live.test.mjs`.

## 2026-11-10 — Live Chat: redesigned match card (third redesign screen)

- **What:** the match header now shows the other person's photo (accent ring) beside "It's a match", their name, and your own level as a pill ("You · Low/Medium/High", same copy key). Block, Unmatch and Report are quiet pills; Block and Unmatch still confirm first. Messages are bubbles: yours on the right in the accent colour, theirs on the left; Flag stays on theirs only. The message bar is a rounded field with an accent "Say hello" button.
- **Server:** `listMatches` selects the other person's first photo; `matchItem` adds `photo`. Still never the other person's level (`match-view` tests updated for the new key).
- **Not adopted:** the playground's glowing gradient bubbles (not design tokens) and `motion` (docs/16: Discover ring only).
- **Tests:** `scripts/chat-redesign-live.test.mjs`.

## 2026-11-10 — Live Landing: redesigned (fourth redesign screen)

- **What:** the signed-out Landing is centred, with a purely decorative ring on top (four equal accent segments, no labels, no data, hidden from screen readers), then the INTENTS eyebrow, title, line and a full-width Start pill. Wording unchanged (same copy keys).
- **Not adopted:** the playground's sample photo inside the ring (no one is signed in yet, so there is no photo to show) and `motion` (docs/16: Discover ring only).
- **Tests:** `scripts/landing-redesign-live.test.mjs`.

## 2026-11-11 — Live Chat gradients removed; Sign-in, You and Onboarding redesigns (PRs 112–115)

- **Playground Chat gradients removed (#112).** Flat design tokens instead: your bubbles `bg-accent` / `text-accent-ink`, theirs `bg-surface` / `text-ink`; the send button flat `bg-accent`. Live Chat already used flat tokens. Playground only.
- **Live Sign-in, Variation B (#113).** `/login`, `/forgot-password` and `/reset-password` put the controls in one compact surface card, inputs on `bg-bg`. Wording, behaviour and the allowlist checks unchanged. Owner approved a draft preview first.
- **Live You, Variation B (#114).** Your own photo in a plain accent ring (no data, `aria-hidden`, no motion) above the Edit/Preview tabs. Everything else on You unchanged, including the 7-day allocations graph.
- **Live Onboarding, Variation B (#115).** A small decorative `LandingRing` (now takes an optional `className`) above the form; the form in a surface card; a full-width accent Start pill. Same fields, validation and saved data.
- **Not adopted anywhere (same reasons as the earlier screens):** playground gradients (not design tokens), the LOW/MEDIUM/HIGH control and the % chart (locked badge words and costs, docs/15 A6/A8), and `motion` outside the Discover ring (docs/16).
- **Checks:** the three live PRs (113–115) were verified together on one combined tree — typecheck, lint, `npm test` (599 + 65, 0 failures, 9 retired skipped) and the full e2e suite (67 passed, 1 non-critical skip). With these, every live screen in the redesign table (Landing, Onboarding, Sign-in, Discover, Inbox, Chat, You) is updated.

## 2026-11-12 — Neon history window recorded (RETENTION-01)

- Checked the Neon project `INTENTS_PG`: `history_retention_seconds = 21600` = **6 hours**. This is the point-in-time restore / branching window, not the app's own retention. Recorded in `RETENTION.md` and `CLAUDE.md` (RETENTION-01 and REVIEW-PUBLIC-01); the open "confirm the Neon history window" item is now closed. No code change.

## 2026-11-12 — Playground: owner only, Publish to demo (PR 1 of 2)

- **What:** `/playground` is locked to the owner (`playgroundAccess` -> `requireOwner`). New header buttons: Publish to demo, Revert to built-in, Open demo.
- **Data:** migration `0023_published_design.sql` (additive): one row per publish, a null design means built-in, newest row wins, history kept. `lib/playground-publish.ts` (storage), `playground-publish.functions.ts` (owner-only server functions plus a public read-only `getPublishedDesign`).
- **Safety:** the design is validated with the Import rules (unknown or unsafe values dropped) and capped at 3 MB. No user id is taken from the client.
- **Not done:** the live app does not read the published design yet (PR 2). Nothing the testers see changes in this PR.
- **Undo:** revert the PR (the table can stay; it is unused).

## 2026-11-12 — Live app applies the published design (PR 2 of 2)

- **What:** the live app reads the design the owner published (PR 1) on page load and applies it, for everyone, only after "Publish to demo". Nothing published or any error: the built-in design, unchanged.
- **How:** `usePublishedDesign` (called in the route) fetches the public read-only `getPublishedDesign`, `readPublished` (pure, in `lib/published-design.ts`) picks only safe tokens, the tier colours and the module order, tokens and `--tier-*` are set on the page root, and the module order goes through `DesignContext`. Every profile card (Discover, Inbox, You preview, and any screen added later) reads that context, so no screen needs its own code.
- **Applied now:** colour and other tokens, `--tier-low/medium/high`, the card module order. **Stored but not applied yet:** screen section order, presets, icons.
- **Not changed:** product rules, INTENTS economics, copy, scoring.
- **Undo:** "Revert to built-in" in the playground (takes effect on the next page load), or revert the PR.

## 2026-11-13 — Live app applies layout presets (PR 1 of 5, live-presets)

- **What:** the live app applies the layout preset in the published design. `compact` and `spacious` set `--preset-gap` and `--preset-pad` on the page root (values from `lib/playground/presets.ts`); `classic` sets nothing, so the default look is unchanged.
- **How:** `readPublished` returns `preset` (null when missing or unknown). The live Discover and Inbox stacks, the You edit and preview stacks and the main page padding (and the bottom nav, so it lines up) read `--preset-gap` / `--preset-pad`, with today's values as fallback.
- **Note:** `lib/playground/presets.ts` was not on `main`; it is copied verbatim from the `live-you-graph` branch so the live app can import it.
- **Not changed:** product rules, copy, scoring, the playground components.
- **Undo:** revert the PR, or publish with `preset` set to `classic`.

## 2026-11-13 — Live app applies the published icons (PR 2 of 5, live-icons)

- **What:** the live app draws the icons in the published design (set, per-slot choices, size, stroke). Nothing published, or an invalid icons block: the built-in `LIVE_ICONS`, unchanged.
- **How:** `readPublished` returns `icons` (null unless the set id is known, size is 0.5 to 2 and stroke is 0.5 to 4; override keys and values must be short slugs). `usePublishedDesign` returns `{ modules, icons }`. The route builds its renderer from the published icons, or from `LIVE_ICONS`; an unknown icon name falls back to the set default, and any error draws nothing.
- **Not changed:** the playground components, `copy.ts`, product rules, scoring, the default look.
- **Undo:** "Revert to built-in" in the playground, or revert the PR.

## 2026-11-13 — Section order on live Discover (PR 3 of 6)

- **What:** the live Discover screen renders its parts in the order saved in the playground (key `discovery:A`) and published with "Publish to demo". Parts: the ring, the profile (card and Intent level picker move together) and Previous / Next (always last).
- **How:** `lib/live-section-order.ts` (pure `liveOrder`), `readPublished` returns `screens`, `SectionOrderContext` and `useLiveSectionOrder` in `design-context.ts`, provided by the route. No drag on live screens, so no `motion` approval is needed.
- **Safety:** unknown ids and repeats are ignored; no part is ever dropped or duplicated. Nothing saved means the built-in order, so the default look is unchanged.
- **Not done:** Inbox, Chat and You section order (next PRs).
- **Undo:** "Revert to built-in" in the playground, or revert the PR.

## 2026-11-13 — Section order on the live Chat card (PR 4)

- **What:** the open-match Chat card renders its parts in the order saved in the playground (`chat:B`) and published with "Publish to demo". Parts: the match header, the safety actions (and report form) and the messages. The message box has no playground section and always stays last.
- **Inbox:** nothing to do, the playground Inbox has one section only.
- **Safety:** unknown ids and repeats are ignored, nothing is dropped or duplicated, and nothing saved means today's order. The Block and Unmatch confirms and the report form are unchanged.
- **Not done:** You section order (next PR).
- **Undo:** "Revert to built-in" in the playground, or revert the PR.

## 2026-11-13 — Section order on live You (PR 5)

- **What:** live You renders by the order saved in the playground (`you:B`) and published with "Publish to demo". Top: photo ring and tabs. Edit view: the form and the allocations graph, with Save (and its note) always last.
- **Safety:** unknown ids and repeats are ignored, nothing is dropped or duplicated, nothing saved means today's order. The graph stays optional (shown only when your data is loaded) and private to you. Save still saves the same fields.
- **Not done:** the Notice and Express interest redesigns.
- **Undo:** "Revert to built-in" in the playground, or revert the PR.

## 2026-11-13 — Playground ring: pills centred on their slots, with length sliders (Design Playground only)

- **What:** each Discover ring pill is now centred on its slot (Compatibility at exactly 12 o'clock, Lifestyle right, Interests bottom, Values left), whatever its length. The labels share the pill's centre. A new "Ring segment lengths" group in the Discover settings has one slider per segment and a reset.
- **How:** `centredSpan` and `ringSegments` in `ring-geometry.ts`; `Ring` takes the lengths. No number appears on the ring. The other playground screens that reuse the ring colours are unaffected apart from the centring.
- **Not changed:** the live Discover ring (still anchored at the start of each quarter, with its own four parts), the app, scoring and copy.
- **Tests:** `playground-ring-centred.test.mjs`; `discovery-ring.test.mjs` points at the new location.
- **Undo:** revert the PR.

## 2026-11-13 — Live Discover ring: pills centred on their slots

- **What:** each live ring pill (Distance top, Age right, Intent bottom, Active left) is now centred on its slot, so Distance sits exactly at 12 o'clock and extends equally left and right. Before, each pill started at the left edge of its quarter and grew clockwise, so its middle moved with its share.
- **Not changed:** the parts, shares, scoring, order, labels (already centred on each quarter), colours, glow, animation and the no-number rule.
- **Code:** `lib/ring-span.ts` (`centredSpan`), used by `screens/discover-ring.tsx`. Test in `discover-ring-live.test.mjs`.
- **Undo:** revert the PR.

## 2026-11-13 — Privacy notice skipped in DEMO_MODE (owner decision)

- **What:** in `DEMO_MODE`, the privacy notice is skipped for every allowlisted user and no consent is recorded. `getMe` returns `noticeAccepted = demoMode() || <consent row>`; `saveProfile` only refuses for a missing notice when not in `DEMO_MODE`. `acceptPrivacyNotice` / the `consents` table / `notice_accepted` go unused while `DEMO_MODE` is set.
- **Why / caveat:** owner decision 2026-11-13. It overrides RETENTION-01's recorded-agreement for the closed beta (no tester records consent). A public build must not rely on this — re-enable the notice + consent before any public launch (RETENTION-01, FINAL-LEGAL-01, REVIEW-PUBLIC-01, all updated).
- **Tests:** `01-auth` now asserts `notice_accepted` length 0; the e2e harness `acceptNotice()` tolerates the notice being absent. Unit suite and e2e re-run.

## 2026-11-14 — Open testing mode (`OPEN_TESTING_MODE`), for a separate deployment

- **What:** `OPEN_TESTING_MODE=true` lets anyone sign up or sign in with no `DEMO_ALLOWED_EMAIL` check and no email confirmation (confirmation was already skipped whenever no mail provider is configured). Off by default; unset or anything other than exactly `true` behaves exactly as before, so the real demo's allowlist is untouched.
- **Where:** `emailAllowed` (`lib/auth/allowlist.ts`), checked in both places the allowlist already was — `requireUserId` and the sign-up/sign-in route — so there is no second path that misses it. Owner-only pages (`requireOwner`) are unaffected.
- **Not a database change, not a new deployment by itself:** this PR is code only. Setting it up for real needs a separate Neon database (migrated and seeded with sample profiles, never branched from production) and a separate Vercel project, both outside what this session can provision on its own. Steps: `docs/demo/OPEN_TESTING.md`.
- **Why separate:** the real demo's testers did not agree to "anyone with the link." This flag must never be set on the deployment whose database holds their data.
- **Tests:** `allowlist.test.ts` (on by default-off, exact-`true` matching, still requires an email).
- **Undo:** revert the PR, or just never set the env var.

## 2026-11-14 — Owner "act as" testing admin (god-mode, DEMO_MODE only)

- **What:** a single owner-only testing admin that can browse everyone and use the app **as** any chosen profile, to drive flows during the closed beta. It is **not** a rule bypass: acting-as runs every action through the normal server functions, so the allowance, daily cap, costs, 409s, expiry, one-match-per-pair and all DB constraints still hold (same posture as the autopilot profiles). Owner only (`DEMO_OWNER_EMAIL`) **and** `DEMO_MODE=true` only — fail closed otherwise.
- **How:** `requireGodMode` (owner + DEMO_MODE) and `resolveCallerId(bearerToken, actAs)` in `src/lib/auth/verify.server.ts`; `authMiddleware` (`src/lib/auth/middleware.ts`) forwards a client `actAs` id (`getActAs`/`setActAs` in `auth/client.ts`, sessionStorage) and honours it only for the owner in demo mode, setting `context.userId = actAs` and request-scoped `impersonatedBy`. One hook → every existing server function inherits act-as with no per-function change. Read-only `adminListUsers` / `adminGetProfile` and the picker screen `src/routes/admin/god.tsx` (mirrors the `/admin/analytics` owner guard). Copy via `copy.ts` (`god*`).
- **Audit tag:** events caused while acting-as carry `impersonated_by: <ownerId>` — folded into `emit`/`emitOnce` (best-effort events) and threaded through `allocateInterest` / `reciprocateInterest` (the transactional interest/match events) — so simulated activity can be set apart from real tester figures.
- **Tests:** `scripts/god-mode.test.mjs` — the owner+DEMO_MODE gate matrix, impersonation tags events, acting-as still hits the daily cap (no bypass) and still obeys one-match-per-pair; a normal send carries no tag.
- **Caveat:** `DEMO_MODE`-gated, so REVIEW-PUBLIC-01 already blocks it on a public build; both CLAUDE.md (new fixed rule) and REVIEW-PUBLIC-01 updated to confirm it stays off there. Raw/unbounded manipulation and reading real prod profiles are out of scope — Neon branch only, never live prod.
- **Undo:** revert the PR.

## 2026-11-16 — Ring look: pastel gradients, bigger scale; static version for Inbox detail

- **What:** the live Discover ring keeps its real four parts (Distance, Age, Intent, Active) and positions, now with the owner's reference look: four fixed pastel radial-gradient colours (green/blue/purple/red, top/right/bottom/left), a bigger ring filling more of the card, tighter photo-to-ring padding, and labels coloured to match their segment.
- **Not adopted:** the reference images' category names (Compatibility, Lifestyle, Interests, Values) — raised with the owner as a rule conflict (those aren't the real score parts, and "Compatibility" is the banned word) and explicitly declined; only the colours/positions/scale came from the reference, the real labels stay.
- **Shared module:** `lib/ring-visual.ts` (geometry + the four fixed pastel colours, no per-call configuration). `discover-ring.tsx` (motion, Discover only) and the new `screens/profile-ring.tsx` (`StaticProfileRing`, no motion) both use it.
- **New:** `StaticProfileRing` on the Inbox opened-profile view only (`getPerson` now also computes and returns the viewer's ring shares for the viewed person, same formula as Discover, never a number; null when the viewer has no profile). Discover's own detail view is unchanged (it already shows the ring separately, so this avoids a redundant second ring there).
- **Deferred, flagged, not built:** You (Preview/Edit), Landing and Onboarding keep their existing decorative, dataless rings — there is no other person's score to show on those screens. Chat's header has no ring; adding one needs new server-side scoring for matched pairs, a separate decision.
- **Tests:** `discover-ring-live.test.mjs` extended (shared-module centring, fixed four pastel colours, `getPerson`'s ring computation, the static ring never imports motion, used only outside Discover).
- **Undo:** revert the PR.

## 2026-11-16 — Full-screen photo viewer (Discover, Other Profile, Inbox, You Preview)

- **What:** tapping a profile photo opens a full-screen viewer. Swipe left/right or tap the edges to page through all of that person's photos; Escape or the close button dismiss it (Radix Dialog gives the focus trap and Escape for free). The index ("n of total") only announces after a real page change, never on open. Reduced motion is honoured (no slide, the page jumps).
- **New kit part, its own step first (per `.claude/skills/radix/SKILL.md`):** `components/ui/photo-viewer.tsx` (`PhotoViewer`), added to the playground Kit screen. It is pure chrome — the close label, the position text and the bottom action area all come in as props, so it holds no wording and no product logic. Plain Pointer Events and a CSS transform; no `motion` import (docs/16 confines that to the Discover ring), and no dependency on the not-yet-merged swipe-to-browse work (`src/lib/photo-swipe.ts` is self-contained, so the two can land independently).
- **Wired into:**
  - `ProfileCardView` (Discover's and Inbox's opened-profile view, i.e. "Other Profile") — the SAME action area (Express interest, the note, Not for me, in the same order as before) feeds both the card and the viewer; tapping a pill inside the viewer does exactly what it does on the card, then closes the viewer. `Gallery` gained an optional `onPhotoTap`, off by default.
  - You's Preview tab — same viewer, no action area (you cannot express interest in yourself).
- **Deliberately not touched, to keep the change minimal and the ring semantics untouched:**
  - The Discover ring's and the Inbox static ring's own photo are not (yet) tap targets — the full photo gallery right below each already opens the viewer for all of that person's photos. Wiring the ring itself would mean lifting state across two separate components for the same benefit.
  - Chat's header photo has no viewer yet: `listMatches` only sends the matched person's first photo today, not the full list; showing "all available photos" there needs a small server addition (same shape as `getPerson`'s ring addition, PR 140), left for a follow-up.
  - The You screen's Edit tab photo list is unchanged (no `onPhotoTap` passed there): tapping a photo while editing must keep doing whatever it does today, not open a view-only overlay.
- **Colours:** the action pills inside the viewer use the app's own locked styling (the accent-coloured `Express interest` button that opens the level sheet, and the plain muted `Not for me` text button) — not the green/red pills from the reference mockups, which don't match the no-bid design rules (docs/15).
- **Tests:** `photo-viewer.test.mjs` (pure paging logic; the component imports no `motion`, no hardcoded wording; the wiring and order in `ProfileCardView` and `you.tsx`).
- **Undo:** revert the PR.

## 2026-11-17 — God-mode: demo profiles only, real testers off-limits

- **What:** a code review of the merged god-mode PR (#139) found that `adminListUsers` / `adminGetProfile` and the `actAs` id honoured in `resolveCallerId` had no `is_sample` filter — the owner could list, inspect (bio, gender, show me, casual style, balance, pending, matches) and act as **any** real tester, not only the scripted demo profiles, even though the picker UI's intent was testing with demo profiles. Owner decision: tighten it to demo profiles only.
- **Fix:** `resolveCallerId` (the one place `actAs` is actually honoured) now checks `isSampleProfile(actAs)` against `profiles.is_sample` before substituting it; a non-sample id silently falls back to the owner's own real id, same as every other guard in that function. `adminListUsers` filters `where p.is_sample`; `adminGetProfile` filters `where user_id = $1 and is_sample`. Both enforced in the SQL itself, not only by hiding rows from the `/admin/god` picker, so a hand-crafted `actAs` can't reach a real account either.
- **Unchanged:** the owner+`DEMO_MODE` gate, the no-bypass guarantee (allowance, cap, costs, 409s, one-match-per-pair), and the `impersonated_by` event tagging — all already correct on review.
- **Tests:** `god-mode.test.mjs` extended — `isSampleProfile`-style checks against a real DB, the two admin functions' SQL filters, a real tester excluded from both the list and a direct lookup.
- **Undo:** revert the PR (the owner would then again be able to act as real testers; not recommended).
## 2026-11-13 — Swipe to browse: component and playground demo (PR 1 of 2)

- **What:** `SwipeBrowse` (`components/screens/swipe-browse.tsx`) and its pure logic (`lib/swipe-browse.ts`). Swipe left for the next person, right for the previous one. **Browsing only:** a swipe never sends interest, spends, passes, dismisses, blocks or reports; no stamps, hearts, tilt or card stack. Commit past 25% of the width or on a flick (0.5 px/ms and at least 40 px); rubber band and snap back at the list ends; never wraps. The caller's handler runs once, after the slide-out (timeout fallback; at once under reduced motion). Native Pointer Events and CSS only (`swipe-settle`, `swipe-enter-*` in `styles.css`, on `--motion-duration` / `--motion-ease`, off under reduced motion); no `motion`, no new dependency.
- **Owner decisions (2026-11-13):** swipe works everywhere on the card: up to the edges (edge guard 0), over controls (a tap still clicks; only a horizontal drag past the slop swipes, and its click is dropped), and over the photo strip, which scrolls photos first and browses once it is at its end (decided at the first locked movement; snaps to the nearest photo). Text fields keep their own behaviour. Controls are **icons**: `BrowseNav` `variant="icons"` (44 px chevrons named by `discoverPrevious` / `discoverNext`, aria-disabled at the ends, position announced politely only after a move). `variant="text"` stays the default.
- **Where:** the playground's original Discover screen only. **Live Discover is unchanged** until PR 2 (after the owner approves the demo). `Gallery` gained a `data-swipe-scroll` attribute; its `touch-action: pan-y` applies only inside a swipe wrapper, so You and live Discover keep native photo scrolling.
- **Checks:** `scripts/swipe-browse.test.mjs` (25 tests), typecheck, eslint, the playground and live-design tests. Real browser (Playwright, 393x852): next, previous, snap back, both ends resist, vertical drag, photo strip handoff (mouse and touch), drag from and tap on the icon buttons, edge drags, Tab to the icon buttons, reduced motion.
- **Undo:** revert the PR.

## 2026-11-17 — Swipe to browse: photo drags only scroll the strip (Task B)

- **What:** a drag starting on the profile photo now only ever scrolls that photo strip — it never hands off to browsing the next or previous person, even at the first or last photo, even with a single photo. Only a drag starting outside the photo moves between people. Previously, once the strip reached its end in the drag's direction, the same gesture carried on into browsing; the owner asked for that removed until the screen layouts are settled.
- **Where:** `dragTarget` (`lib/swipe-browse.ts`) now takes only the strip, no longer the drag direction, and returns `"strip"` whenever a strip was found at the gesture's start. `stripCanScroll` is gone (unused once the hand-off was removed).
- **Not run this round (owner instruction):** typecheck, lint and the test suite were not run for this change. `scripts/swipe-browse.test.mjs` was still updated to match the new, simpler `dragTarget`, but not executed.
- **Undo:** revert this commit (or the merge) to restore the old hand-off.
