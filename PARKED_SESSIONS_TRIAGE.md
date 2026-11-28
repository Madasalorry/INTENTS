# INTENTS [Parked]: session triage and agent brief

> **Superseded for status.** This is the first-pass triage written on 2026-11-27. The final outcome (26 archived, 3 open at the time; statuses refreshed 2026-11-28, `Free_RSVP` and #28/#29 have since moved on) is in `app/docs/demo/PARKED_SESSIONS_CLEANUP_HISTORY.md`.

Generated 2026-11-27 from `list_sessions` (30 sessions besides the one that wrote this) plus `git fetch origin`.
Caveat: the session API does not expose the "[Parked]" group label, so this covers every INTENTS session listed. Remove any that are not in the group.
Reference "closed" example: `session_0173DiqDNKYjgLpBksSinGwT` (Refund/expiry notifications). Its status is completed, its work is committed, and its branch no longer exists on origin.

Git evidence: of all remote branches, only 3 are NOT merged into `origin/main`: `Free_RSVP`, `claude/brave-albattani-8z38ta`, `claude/explore-casual`. Every other session branch is merged or deleted.

## 1. Summary table

| # | Session (id suffix) | Last state | Tier |
|---|---|---|---|
| 1 | Discover swipe and photo zoom (`AaNke`) | completed, tests 28/28 | A |
| 2 | [EXP] Post-match ring experiment (`DNu2W`) | PR #161 merged, branch removed | A |
| 3 | [Opus5.5] 5-minute QA bots (`CVMvd`) | PRs #171-#174 merged | A |
| 4 | INTENTS Design Playground overhaul (`EDRJB`) | 692 pass, commits pushed | A (verify merged) |
| 5 | Refund/expiry notifications (`DNKYj`) | the closed example | A |
| 6 | App copy editing (`AuC5s`) | merged, branch deleted | A |
| 7 | Badge display in chat screen (`EZiRm`) | design outline only; chat card built 2026-11-09 | A |
| 8 | [IMP] Robo profiles config (`BWzdY`) | "no change needed" | A |
| 9 | Radix UI installation (`BGL5P`) | pushed; branch not on origin | A |
| 10 | Motion AI Kit installation (`AUQLS`) | PR #66 opened | A (verify merged) |
| 11 | Neon database migration (`C2RSU`) | PR #63 squash-merged | A |
| 12 | Database migration (`BhbcF`) | steps 1-2 pass, no repo changes | A |
| 13 | env vars and seq check (`CDc9C`) | PR #59 merged | A |
| 14 | Dismissed profiles visibility (`B8mR5`) | all PRs merged | A |
| 15 | [IMP] automated testing system (`CwGf7`) | all merged, no open PRs | A |
| 16 | Analytics optimization warning (`EpqGQ`) | PR #77 opened | A (verify merged) |
| 17 | [BUILD] design playground (`E15dc`) | green on main | A |
| 18 | Neon read-only connection test (`C3xxu`) | all merged; `explore-casual` still open | A (see B) |
| 19 | Neon read-only database queries (`Am9eD`) | instructions only | A |
| 20 | NQ query debugging (`APFHE`) | "Stopping here." | A |
| 21 | Claude Code session efficiency report (`Ac3UB`) | report done; waits for "Go!" | A-, owner may want the changes |
| 22 | INTENTS project assessment (`DCzTs`) | review_ready, parent of #23 | A- |
| 23 | pick up from demo handover (`CH6zD`) | waits for read-only test result | A- (stale) |
| 24 | Database migration and demo seed (`B4TSm`) | blocked on Neon network allow | B (likely obsolete) |
| 25 | Sample profiles for public demo (`C6Kb`) | blocked on `DATABASE_URL` | B (likely obsolete) |
| 26 | Automated Agent Step 2 (`BDoX9`) | needs owner to check analytics page | B (manual) |
| 27 | Agent delegation rules for AGENT.md (`Ey9L7`) | pushed to `brave-albattani`, NOT merged | C |
| 28 | Design all screens (`Cqpvy`) | blocked on a free-reply scope decision | C (owner decision) |
| 29 | [WIP] Free RSVP fork (`BCmmP`) | active, `Free_RSVP` unmerged | C (keep open) |
| 30 | (casual explore) `claude/explore-casual` | branch only, no listed session | C (decide) |

Full ids are `session_0173Diq` + the suffix, for example `session_0173DiqDNu2WCPDyX931wXpa`. Take the exact id from `list_sessions`, since the suffixes above are shortened.

## 2. Tier A: close with simple automated steps (about 20 sessions)

Per-session routine (no code edits, about 4 cheap calls):
1. `get_session` and `list_events` with `kinds:["result"]`, `limit:100`. Confirm the last turn did not error and nothing is waiting on the owner.
2. Branch check: `git fetch origin --prune`, then `git branch -r --no-merged origin/main`. If the session's branch is absent, or in the merged list, the work is on main.
3. PR check: for any PR number named in the summary, call `pull_request_read`. The state must be `merged` or `closed`.
4. If steps 1-3 pass, call `archive_session`. This is reversible with `unarchive_session`.
5. Record one line in a results table: id, evidence, archived yes/no.

Skip and move to tier C if the branch is unmerged, a PR is open, or a result event shows an error.

One batch agent can handle all of tier A. Sonnet is enough, since the work is read-only plus `archive_session`. Do this one batch at a time, and have the agent show the table before it archives.

## 3. Tier B: probably obsolete, needs one owner confirmation
- #24 and #25 wait on Neon access or `DATABASE_URL`. The migration is done (PR #63, session #12). CLAUDE.md warns never to run `seed:demo` on production. Ask the owner "still wanted?" and archive on yes. Do not re-run either.
- #26 needs the owner to sign in and check the analytics page. Ask the owner to check it, or mark it as done and archive. No agent can do this.

## 4. Tier C: real remaining work
- #27: `origin/claude/brave-albattani-8z38ta` holds an unmerged `app/AGENT.md` change (the mismatch prompt applies only to Ultracode rows). Task: diff against main, check for conflicts, and propose a PR or abandon it. No PR without the owner's go-ahead.
- #28 and #29: free-reply / Free RSVP. `Free_RSVP` is unmerged and the scope is waiting on an owner decision (lowest tier, level ≤ sender, one per day, or custom). It conflicts with the locked rules (costs, one pending interest per pair, no refund on match) and needs an explicit product exception in `app/docs/`. Keep both open, and merge the two sessions into one brief.
- #30: `claude/explore-casual` is unmerged. Casual mode is already in main (migrations 0015 and 0016). Decide whether to delete the branch or merge it.

## 5. Agent brief (to refine into the final prompt)

> You are working on the INTENTS repo (`app/` is live; read `CLAUDE.md` first and follow it exactly). Task: close out parked sessions.
> Rules: Do not invent or change product rules. Do not edit `archive/`. Do not run `seed:demo` or any write against production. Ask before touching the production database or any private service. Do not open PRs or merge unless the owner says so. Before any commit, remind the owner of the checks step in `CLAUDE.md` and wait.
> Step 1 (Sonnet, read-only): for each Tier A session in `PARKED_SESSIONS_TRIAGE.md`, run the routine in section 2 and output a table with the evidence. Archive only after the owner approves the table.
> Step 2 (Sonnet, read-only): for tier B, draft one yes/no question per session for the owner.
> Step 3 (Opus, edits allowed, one agent per item, one branch per topic): #27 (rebase `brave-albattani` and check `app/AGENT.md`), #30 (explore-casual diff against main). Report the diff and a recommendation. Do not merge.
> Step 4 (Opus, plan only until the owner decides): #28 and #29, a one-page options brief on free-reply scope against the locked rules in `app/docs/` (`07_GATE`, `15_NO_BID_DESIGN_RULES`, `13_MATCH_LOGIC`). Build nothing until the owner picks an option.
> Checks: typecheck first; for logic changes only the related test files. The full `npm test` runs once in CI.
> Output: the table and one-line status per session. No long narration.

## 6. Ways to cut token use
- Run Tier A as a single batch agent on Sonnet. Use `list_events` with `kinds:["result"]` instead of reading full transcripts.
- Use `git branch -r --no-merged origin/main` once instead of per-session PR calls, and call `pull_request_read` only where a PR is named.
- Keep Opus for tier C only. Use `/compact` or start fresh sessions when switching topics (per CLAUDE.md).
- Connectors that could automate this: a scheduled task (`create_trigger`) that runs the Tier A routine weekly and archives completed sessions with merged branches; a GitHub webhook / `subscribe_pr_activity` to auto-flag a session when its PR merges.
