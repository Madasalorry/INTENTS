# AGENT.md — continue the INTENTS MVP

Read the locked docs before changing code. Do not invent product rules.

## Do not optimise on the first analytics

**Do not tune or optimise the product from the first set of analytics.** Early event data comes from a small, closed-beta pool and is noisy, so it is not evidence for changing scoring, costs, Discover or Inbox order, copy or any other product rule.

- Collect it, report it, and flag what looks odd. Do not "fix" the product because of it, and do not change weights, thresholds or sort order to move a number.
- Revisit with real event and OODA data after 2-4 weeks of beta (see DISC-01, D4 and D5 in `../CLAUDE.md`).
- Any change to a locked rule still needs an explicit product decision.

## Read order

1. `README.md`
2. `docs/07_GATE_Noddy_Allowance_Levels.md`
3. `docs/14_SCORE_LOGIC.md`
4. `docs/13_MATCH_LOGIC.md`
5. `docs/12_COPY_RULES.md`
6. `docs/09_EVENT_ANALYTICS_SCHEMA.md`
7. `docs/11_MVP_FEATURE_CHECKLIST.md`

## Hard constraints

- 10 tokens a day. Costs are 1 / 3 / 5. The recipient sees a badge, never the cost.
- One interest per profile until expiry. A second pending interest is `409` and does not spend.
- Discover sorts by compatibility only. Inbox boost is +0 / +5 / +7, not an older +0 / +2 / +4.
- Profile intents are `relationship`, `dating`, `drinks`, `not_sure`, `explore`, `nsa`.
- Same intent +20. One step +14. Two steps +7. Working it out +10. Farther is 0.
- A deal-breaker is off by default. If set, it keeps that intent and its neighbors, both ways.
- Match is mutual. No refund on match, dismiss, block, report, or unmatch.
- Expiry refunds the original cost once. `daily_spend` does not change.
- Do not add paid packs, revoke-to-upgrade, or stake-gated photos or bios.
- Do not show compatibility scores.

## Where the rules live in code

- `src/lib/intents-allocate.ts` — costs, badges, boosts, spend, expiry
- `src/lib/intents-profile.ts` — intent labels and neighbor windows
- `src/lib/intents-score.ts` — compatibility and inbox key
- `src/lib/intents.functions.ts` — server functions the UI calls
- `src/routes/index.tsx` — the live screens' data and actions (Discover, Inbox, Chat, You). The screens themselves are props-driven components in `src/components/screens/`, shared with the playground.
- `migrations/` — schema, including `0010_variant.sql` and `0012_intent_levels.sql`

## Design playground

A live preview for trying display changes on the real screens (Landing, Onboarding, Discover card, Inbox, Chat, You) without touching the app.

- **Where:** `/playground` (`src/routes/playground.tsx`). Mock data only: no sign-in, database or server functions. State is saved in the browser (localStorage) and can be exported as `:root` CSS, an `@theme` block or JSON. It does not change the live app.
- **Code:** `src/components/playground/` (panels, preview) and `src/lib/playground/` (token registry `tokens.ts`, state schema `types.ts`, store `store.ts`, UX checks `rules.ts`). The screens it shows are the shared ones in `src/components/screens/`.
- **Read first:** `docs/playground/CONTRACT.md` (decisions, file ownership, quality bar).
- **Rules still apply:** `docs/15_NO_BID_DESIGN_RULES.md` (badges are words, no scores, no countdowns). The playground's UX checks warn only and never block. Wording stays in `src/lib/copy.ts`; copy edits in the playground are an overlay in its own state and are never written back.
- **Save to GitHub:** the Export / Import dialog has an owner-only "GitHub" tab. It posts to `/api/playground/save` (`src/routes/api/playground/save.ts`, logic in `src/lib/playground/github-save.ts`), which checks the owner with `requireOwner`, validates the design with `parseImport`, then opens a pull request adding `docs/playground/designs/<name>.json` (the full design) and `<name>.css` (the `@theme` and `:root` blocks) on a new `playground/*` branch. The owner types the name each time (no default). It never writes to `main`, never overwrites a saved design and never changes the live app. It needs `GITHUB_DESIGN_TOKEN` and `GITHUB_DESIGN_REPO` (see `.env.example`); without them it answers 503 "not set up".
- **Tests:** `scripts/playground-*.test.mjs` (run by `npm test`).
- **The live design:** the live app uses the owner's "midnight" design of 2026-10-31. Colours and fonts are in `@theme` and the other tokens in `:root` in `src/styles.css`; the module order is `DEFAULT_MODULES` (`src/components/screens/modules.ts`); icons, size and stroke are `LIVE_ICONS` (`src/lib/live-design.ts`). The playground starts from the same values. Saved designs, including the original light one, are in `docs/playground/designs/`. To change the live design, export from the playground, update those places and the saved JSON; `scripts/live-design.test.mjs` fails if they drift apart.

## Suggested next tickets

1. ~~Move photo files off the app disk.~~ Done for MVP (2026-10-29): photos are stored in Postgres (`photo_files`, migration 0014) and served at `/photos/<id>.<ext>`. Before launch, move them to object storage and restrict access to signed-in users.
2. ~~Run `expireDue` on a schedule.~~ Done 2026-10-29: Vercel Cron calls `GET /api/cron/expire` daily at 03:00 UTC (`vercel.json`), guarded by `CRON_SECRET`. See `src/lib/intents-cron.ts`.
3. Leave `events.variant` null until an A/B test is designed. Do not change weights inside the test.

## How to check your work

- A second interest on the same pending pair returns 409 and does not spend.
- Inbox JSON has a badge and does not contain cost or balance.
- Reciprocate creates one match. Tokens stay spent.
- A Serious Relationship deal-breaker still shows Dating, and hides Short-term or FWB.
- Block, report, and flag do not notify the other person and do not refund.
