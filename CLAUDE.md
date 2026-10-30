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
- Intents: `relationship`, `dating`, `drinks`, `not_sure`, `explore`, `nsa`. Same +20, one step +14, two steps +7, `not_sure` +10, farther 0.
- A deal-breaker is off by default. When set, it keeps that intent and its neighbours, in both directions.
- Matches are mutual only. No refund on match, dismiss, block, report or unmatch.
- One match per pair, ever, even after unmatch (DB index `matches_one_per_pair`). Each interest's cost must equal its level's cost (`interests_level_cost_check`).
- Profile ids are not UUIDs (better-auth ids, gate `sub`, `sample-*`). Validate them with the `profileId` check in `intents.functions.ts`.
- Expiry after 7 days refunds the original cost once. `daily_spend` is unchanged. Runs daily at 03:00 UTC via `/api/cron/expire` (needs `CRON_SECRET`) and on list/send paths.
- Photos (MVP) are stored in Postgres `photo_files` and served from `/photos/<id>.<ext>`. Links are public but unguessable. A profile may only keep photos it owns. Don't write uploads to disk: Vercel doesn't keep them.
- Block, report and flag never notify the other person.
- Never show compatibility scores. No paid packs, revoke-to-upgrade, or stake-gated photos or bios.

## Pinned decisions (ask before any build)
- **Email and password sign-in (pinned 2026-10-30).** Sign-in only goes through the Grok auth broker (Google/X), which rejects any redirect outside Grok (`localhost` gets "Invalid redirect URI", and the Google page 404s in iframes). The proposed fix: turn on `emailAndPasswordEnabled` (`src/lib/auth/email-password.ts`), add a sign-up/sign-in form to `/login`, show the Grok buttons only when the broker is configured, and check that Safari keeps the session cookie on `http://localhost`. **Before starting any new build, feature or deploy work, ask the user whether to include this.** Until then, local testing runs with sign-in off: `VITE_AUTH_ENABLED=false npm run dev` (one built-in "Dev User", so two-person flows can't be tested).

## Where rules live
`intents-allocate.ts` (costs, badges, boosts, spend, expiry) · `intents-profile.ts` (intents, neighbours) · `intents-score.ts` · `intents.functions.ts` (server functions).

## Checks
Run from `app/`: `npm run typecheck`, then `npm test` with `TEST_DATABASE_URL` set to a throwaway Postgres whose name contains `test`. Run `npm run db:migrate` against that database first. Expect 0 failures. Nine retired Grok-template tests are skipped on purpose (see `app/README.md`); don't un-skip them. Migrations go through `scripts/migrate.mjs` only, and each new one is a new numbered file; never edit an applied one. Retired scripts are in `archive/retired-scripts/`: don't revive them.
