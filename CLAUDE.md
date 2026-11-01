# CLAUDE.md

All live work is in `app/`. `archive/` is history only: don't edit it or take rules from it.

Locked rules come from `app/docs/` and `src/lib/intents-*.ts`. Don't invent or change product rules without an explicit product decision. Read the specific doc only when a task touches that area:
`15_NO_BID_DESIGN_RULES` (any UI/design work) · `07_GATE` (tokens) · `14_SCORE_LOGIC` · `13_MATCH_LOGIC` · `12_COPY_RULES` · `09_EVENT_ANALYTICS_SCHEMA` · `11_MVP_FEATURE_CHECKLIST` · `EPIC2_NOTES`.

## Fixed rules
- 10 tokens a day, hard UTC reset, no rollover. Daily spend cap is 10, even after refunds.
- Costs: Standard 1 · High 3 · Strong 5. Badges: Interested · Highly interested · Strong interest.
- The recipient sees the badge only, never the cost or the sender's balance.
- One pending interest per sender→recipient until expiry. A second attempt returns `409` and spends nothing.
- Discover sorts by compatibility only. Inbox boost is +0 / +5 / +7.
- Distance is between the two people: profile `latitude` / `longitude` come from the city name via the built-in UK place table (`intents-geo.ts`, `uk-places.json`); if either person has none, the old `distance_km` is used (the four built-in `sample-*` profiles keep it). Activity is `last_active_at` (set at most hourly in `getMe`), else `updated_at`. A person with a pending interest to you is not in your Discover (they are in your Inbox), nor is anyone you have a match with, active or ended (an active match is in Chat), and a new interest to a pending sender returns `409` (`incoming_interest_exists`); only `reciprocate` answers it.
- Intents: `relationship`, `dating`, `drinks`, `not_sure`, `explore`, `nsa`. Same +20, one step +14, two steps +7, `not_sure` +10, farther 0.
- A deal-breaker is off by default. When set, it keeps that intent and its neighbours, in both directions.
- Matches are mutual only. No refund on match, dismiss, block, report or unmatch.
- One match per pair, ever, even after unmatch (DB index `matches_one_per_pair`). Each interest's cost must equal its level's cost (`interests_level_cost_check`).
- Profile ids are not UUIDs (better-auth ids, gate `sub`, `sample-*`). Validate them with the `profileId` check in `intents.functions.ts`.
- Expiry after 7 days refunds the original cost once. `daily_spend` is unchanged. Runs daily at 03:00 UTC via `/api/cron/expire` (needs `CRON_SECRET`) and on list/send paths.
- Photos (MVP) are stored in Postgres `photo_files` and served from `/photos/<id>.<ext>`. Links are public but unguessable (with `DEMO_MODE=true` they need sign-in; see Demo sign-in below). A profile may only keep photos it owns. Don't write uploads to disk: Vercel doesn't keep them.
- Casual mode (migration 0015, `intents-mode.ts`) is an opt-in wording layer only for intent `nsa` ("Short-term or FWB"), with a style of `fun`, `fwb`, `consistent`, `exploring`, `chat_first` or `dtf` (migration 0016; `dtf` is for testing only, see Pinned). Rules, tokens and scoring are unchanged. Every update that sets `intent` must reset `copy_mode` and `casual_style` in the same statement, or the `profiles_copy_mode_check` constraint rejects it. Badge words follow the **viewer's** mode (`badgeWord`). The casual style is shown only when both people are casual.
- Gender, "Show me" and interests (migration 0017, demo Stage C1). Gender is optional (`man` / `woman` / `non_binary` / `prefer_not`). "Show me" (`everyone` / `men` / `women` / `non_binary`) defaults to `everyone` and filters **Discover only, both ways** (`genderCompatible`). Unset and `prefer_not` match only `everyone`. Interests are display-only (8 or fewer, 30 characters each), not used in scoring.
- Demo sign-in (Stage C3, `app/docs/demo/`): `npm run dev` stays in dev-user mode. `npm run dev:auth` and the hosted demo use email and password, limited to `DEMO_ALLOWED_EMAIL` (`src/lib/auth/allowlist.ts`). The check runs on the server in `requireUserId` (403) and at sign-up and sign-in. With `DEMO_MODE=true` an empty list lets no one in, `/photos/*` needs sign-in, new users start at the demo centre (`distance_km = 0`) and a DEV MODE banner shows. Owner-only pages (`/admin/analytics`, CSV) are for `DEMO_OWNER_EMAIL` (or the one allowed email when it is unset); allowed testers are not owners. Never hardcode the owner's email.
- Block, report and flag never notify the other person.
- Never show compatibility scores. No paid packs, revoke-to-upgrade, or stake-gated photos or bios.

## Don't optimise on the first analytics
Early beta analytics are a small, noisy sample. Collect and report them, but never change scoring, costs, Discover or Inbox order, copy or any other rule because of them. Revisit after 2–4 weeks of beta data (see DISC-01, D4 and D5 below). Any change to a locked rule needs an explicit product decision.

## Pinned (ask before the next significant PR)
- **TODO-01, owner variable before tester access (pinned 2026-11-01, DONE 2026-11-01).** `DEMO_OWNER_EMAIL` is set in Vercel and redeployed (owner-confirmed). No reminder needed now. Keep it set and equal to an allowed email whenever `DEMO_ALLOWED_EMAIL` changes; if the owner's address changes, update both. To-do list: root `README.md`.
- **RETENTION-01, retention, deletion and privacy (decided 2026-11-01: Balanced package; built; owner sign-off outstanding).** Chosen and documented in `app/docs/demo/RETENTION.md`: deletion on request (`npm run account:delete`), messages deleted 30 days after a match ends, copied report/flag text after 90 days (owner `hold` extends), event-log ids replaced by irreversible tokens on deletion and at the end of the beta (`npm run beta:close`), notice plus recorded agreement. **Still open for the owner:** sign off the draft notice wording (`notice*` in `copy.ts`, version `2026-11-01-draft`, then drop "draft" from `NOTICE_VERSION`), name a privacy contact, confirm the Neon history window, and make sure `CRON_SECRET` is set (the purge runs on it). Do not change the periods or the notice wording without the owner. Raise any unsigned item before testers beyond the owner's circle are invited.
- **"DTF" in casual copy (decided 2026-10-30, F-07).** The owner keeps "DTF – For one night only" as casual choice 6 (Google Doc v1.1_SandC, section 1). It conflicts with the casual draft's banned-words list. Before a **public** launch, review it with the rest of the casual wording (F-08).

- **DISC-01, discoverability mechanics (was "DMech", pinned 2026-10-30).** Raise this at the **start of Epic 3, Sprint 2**: after the signed-in click-through tests, and before any closed-beta invites, because Discover order shapes testers' first impressions. Revisit with real event and OODA data after 2–4 weeks of beta. Scope:
  1. **Current state:** map how distance, "Looking for" (intent overlap and deal-breakers), hard filters (age, distance, block, dismiss) and interests/facts combine today in Discover order and Inbox order (`intents-score.ts`, `intents-profile.ts`, `listDiscover` / `listInbox`).
  2. **Alternatives:** compare other compatibility and discovery models (for example distance bands, weighted versus gated intent, reciprocal scoring, freshness or rotation, small-pool fairness) against `docs/15_NO_BID_DESIGN_RULES.md` and `14_SCORE_LOGIC.md`.
  3. **Interaction:** how a change to discovery mechanics would change who looks compatible, and how a change to scoring would change who gets seen (pool size, fairness, casual mode). Any change to the locked score or order rules needs an explicit product decision. **Status 2026-10-31:** analysis in `app/docs/demo/DISC-01_ANALYSIS.md`. D1, D2, D3 and D6 are done (incoming interest hidden from Discover plus a 409 guard, real distance between people, real last-active, list position on events). D4 and D5 are pinned below. Revisit the rest with beta data.
- **DISC-01 follow-ups D4 and D5 (pinned 2026-10-31).** D4: reciprocal scoring (score a pair both ways so lists are symmetric). D5: rotation or exposure caps for a small pool. Revisit both with 2–4 weeks of beta data, using the list `position` now recorded on `profile_viewed` and `interest_sent`. D5 conflicts with the locked rule "Discover sorts by compatibility only" and needs an explicit product decision; D4 changes the score inputs and needs a new Gate (docs/14). See `app/docs/demo/DISC-01_ANALYSIS.md`, sections 3 and 6.
- **VIEW-01, view indicator (pinned 2026-10-30, decide later, NOT now).** Open question: "Should users get an indication of how often they have been viewed?" Do not build or decide it yet. It would touch the no-view-receipts rule (`11_MVP_FEATURE_CHECKLIST`) and `profile_viewed` data, so it needs an explicit product decision.

## Where rules live
All on-screen wording is in `src/lib/copy.ts` (`t("key")`); don't write wording inline in components. Stored data values (kids, smoking and drinking options, report reasons) and the "Looking for" labels stay where they are.
`intents-allocate.ts` (costs, badges, boosts, spend, expiry) · `intents-profile.ts` (intents, neighbours) · `intents-score.ts` · `intents.functions.ts` (server functions).

## Checks
Run from `app/`: `npm run typecheck`, then `npm test` with `TEST_DATABASE_URL` set to a throwaway Postgres whose name contains `test`. Run `npm run db:migrate` against that database first. Expect 0 failures. Nine retired Grok-template tests are skipped on purpose (see `app/README.md`); don't un-skip them. Migrations go through `scripts/migrate.mjs` only, and each new one is a new numbered file; never edit an applied one. Retired scripts are in `archive/retired-scripts/`: don't revive them.
