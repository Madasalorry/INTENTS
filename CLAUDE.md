# CLAUDE.md

All live work is in `INTENTS PHASE 2/`. `archive/` is history only: don't edit it or take rules from it.

Locked rules come from `INTENTS PHASE 2/docs/` and `src/lib/intents-*.ts`. Don't invent or change product rules without an explicit product decision. Read the specific doc only when a task touches that area:
`07_GATE` (tokens) · `14_SCORE_LOGIC` · `13_MATCH_LOGIC` · `12_COPY_RULES` · `09_EVENT_ANALYTICS_SCHEMA` · `11_MVP_FEATURE_CHECKLIST` · `EPIC2_NOTES`.

## Fixed rules
- 10 tokens a day, hard UTC reset, no rollover. Daily spend cap is 10, even after refunds.
- Costs: Standard 1 · High 3 · Strong 5. Badges: Interested · Highly interested · Strong interest.
- The recipient sees the badge only, never the cost or the sender's balance.
- One pending interest per sender→recipient until expiry. A second attempt returns `409` and spends nothing.
- Discover sorts by compatibility only. Inbox boost is +0 / +5 / +7.
- Intents: `relationship`, `dating`, `drinks`, `not_sure`, `explore`, `nsa`. Same +20, one step +14, two steps +7, `not_sure` +10, farther 0.
- A deal-breaker is off by default. When set, it keeps that intent and its neighbours, in both directions.
- Matches are mutual only. No refund on match, dismiss, block, report or unmatch.
- Expiry after 7 days refunds the original cost once. `daily_spend` is unchanged.
- Block, report and flag never notify the other person.
- Never show compatibility scores. No paid packs, revoke-to-upgrade, or stake-gated photos or bios.

## Where rules live
`intents-allocate.ts` (costs, badges, boosts, spend, expiry) · `intents-profile.ts` (intents, neighbours) · `intents-score.ts` · `intents.functions.ts` (server functions).

## Checks
Run from `INTENTS PHASE 2/`: `npm run typecheck`, `npm test`, and `node --experimental-strip-types scripts/verify-<rule>.mjs` for the rule you touched. Migrations go through `scripts/migrate.mjs` only.
