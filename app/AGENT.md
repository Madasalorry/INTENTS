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

## Session Agent Delegation Rules

How to decide whether a session needs agents, which model and effort each task gets, and who is accountable. These rules sit on top of the locked product rules in `../CLAUDE.md`; delegation never relaxes them.

### 1. General principle

Use session agents when parallel work offers a genuine advantage. Do not create agents to make a task look more sophisticated. Prefer one agent for straightforward, self-contained work.

**Primary session: coordinator and decision-maker.** The primary Claude Code session is always responsible for overall control of the task. It must:

- Understand and retain the overall project context and objectives.
- Decide how work is divided and delegated.
- Select appropriate models and effort levels.
- Assign clearly defined tasks to specialist session agents.
- Coordinate dependencies and prevent conflicting work.
- Review and evaluate all agent findings and proposed changes.
- Resolve conflicting recommendations.
- Decide what is implemented and integrated.
- Verify the combined result and report completion.

**Session agents are specialists, not independent project managers.** They may investigate, recommend, implement assigned changes and report results. They must not redefine objectives, change established product decisions or override instructions from the primary session. The primary session has final decision-making authority.

### 2. Model routing

Ultracode is a **session** setting only. Agent-start accepts effort: low, medium, high, xhigh, max. You cannot set Ultracode on a subagent.

| Task | Model | Effort | Ultracode |
|------|-------|--------|-----------|
| Mechanical (rename, comment, stub, run existing test) | Haiku | low/medium | No |
| Standard implementation following existing pattern | Sonnet | medium/high | No |
| Token economics, match, safety, expiry, filters, concurrency | Opus | high/xhigh | Yes (new session) |
| New abstraction or conflicting locked docs | Opus | xhigh | Yes (new session) |
| High-risk review / invariant check | Opus | high/xhigh | Yes (new session preferred) |

**Ultra discipline** (Ultracode session): test first, small diff, invariant comment + assertion, re-run behavioural tests, 5-line checklist. Stop if >200 lines or two failed attempts.

**Mismatch prompt** (applies only to the Ultracode rows above: emit and stop if the task needs Ultracode and the session does not have it; for all other rows, just proceed or pick the model and effort yourself):

> **Model/mode mismatch**  
> Current: [model] / [effort] / Ultracode [yes/no]  
> Task: [short]  
> Recommended: [model] / [effort] / Ultracode [yes/no]  
> Ultracode must be set on the session itself.  
> Options: 1) switch here  2) new session with correct settings (preferred if Ultracode needed)  3) proceed with risk acknowledged.

Coordinator: Sonnet (medium/high, Ultracode off). Spawn Haiku for mechanical work. For Ultracode tickets prefer a new session over a subagent. Hand over only the relevant locked doc + service + test.

### 2.5. Minimise agent overhead

Use one agent by default. Parallelise only genuinely independent tasks where the time/token savings justify the overhead. Delegate narrowly with minimal context. The coordinator reviews, resolves conflicts and integrates; avoid duplicated work and unnecessary handoffs.

### 3. Delegation rules

Delegate independent work only where parallel execution offers a genuine advantage. Examples:

- One agent reviews frontend changes.
- One agent reviews backend and database changes.
- One agent checks test coverage and regression risks.
- One agent reviews security implications.

For larger workflows, the primary session coordinates the agents and distributes investigation or implementation tasks. Tasks that need Ultracode follow the routing in section 2.

The primary session must:

- Define the boundaries of each agent's responsibility.
- Make sure agents do not duplicate work.
- Coordinate shared-file modifications.
- Review outputs before integrating them.
- Resolve dependencies between specialist tasks.

Do not give several agents the same task unless independent verification is specifically useful.

### 4. Agent instructions

Every delegated task must include:

- A clearly defined objective.
- The relevant files or areas of the repository.
- The specific expected deliverables.
- Any restrictions or established project decisions (point to the relevant locked rules in `../CLAUDE.md`).
- Whether the agent may modify files or is investigation-only.
- Any dependencies on other agents or tasks.

Agents must report findings, changes made, tests performed and outstanding assumptions.

Agents must not independently:

- Change shared architecture or established product mechanics.
- Modify another agent's assigned work without coordination.
- Change project configuration or deployment settings without approval.
- Merge branches or deploy changes.

### 5. Token efficiency

- Use one agent for simple tasks.
- Delegate only work that can genuinely happen independently.
- Do not give every agent the full project history. Provide relevant files, context and instructions only.
- Prefer concise findings over lengthy summaries.
- Do not repeat investigations already completed.
- Reuse existing test results and documentation.
- Avoid repeated reviews that add no assurance.
- Stop agents once their assigned deliverables are complete.

The primary session consolidates specialist findings rather than reproducing their investigations.

### 6. Final verification

The primary session must review all delegated outputs before integrating changes. For code changes:

- Inspect the combined changes.
- Check for conflicts and unintended overlapping modifications.
- Run the relevant tests (see "Checks" in `../CLAUDE.md`).
- Check for regressions.
- Verify that established product mechanics remain unchanged.

For GitHub pull requests and merges, keep human approval requirements. No agent may treat its own successful task completion as approval to merge or deploy.

### 7. Reporting

At completion, the primary session gives a concise summary of:

- Agents used and their responsibilities.
- Model / effort choices, where relevant.
- Changes made and integrated.
- Tests executed and results.
- Outstanding risks or decisions.
- Any work deliberately left for later.
