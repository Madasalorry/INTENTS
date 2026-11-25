---
name: qa
description: Run a 5-minute, read-only QA of the INTENTS app with parallel bots, then give the owner a checklist of fixes. Use when the user runs /qa or asks for a quick QA pass. Never edits code, commits or touches a real database.
argument-hint: "[optional focus, e.g. 'inbox' or 'since #158']"
---

# /qa: 5-minute QA with parallel bots

Read-only. Whole run under 5 minutes. Output is a checklist; fix nothing until the owner says which items to fix.

## 1. Overlap check first (CLAUDE.md "Before any commit, PR or merge")
- `git fetch origin main`. QA the latest `main`, not a stale branch: make a detached worktree of `origin/main` in the scratchpad and symlink `app/node_modules` into it (run `npm ci` in the main checkout first only if `node_modules` is missing).
- List open PRs. Check CI on the `main` head commit (`gh api repos/<owner>/<repo>/commits/<sha>/check-runs`). If CI is green there, do **not** run the database suite or e2e: CI already did.
- If the user gave a focus, scope the bots to it (e.g. the diff since a PR: `git diff <sha>..origin/main`).

## 2. Launch the bots in one message, all in the background
Tell each one: hard limit of 3–4 minutes, read-only, no DB or external services, report in under 250 words as `file:line` + the problem + the fix, or "none found". Use `Explore` for audits and `general-purpose` only for the build bot.

1. **Build** (general-purpose): `npm run typecheck`, `npm run lint`, and the no-database unit tests (the `.ts` half of the `test` script in `app/package.json`). Not `npm test`, not e2e.
2. **Recent changes**: review `main`'s diff since the last QA or the user's focus for bugs and locked-rule breaks (CLAUDE.md "Fixed rules").
3. **Locked rules and privacy**: allocation (costs, cap of 10, exact reset to 10, 409s, expiry refund), `profileId` checks, what the recipient can see (badge or level only, never cost or balance), no score numbers, god-mode fail-closed, allowlist, `/photos` sign-in.
4. **Live-screen UI rules**: wording via `copy.ts`, Radix only through `components/ui/`, `motion` only in `discover-ring.tsx`, accessibility (labels, alt text). Skip `components/playground/*`: it is exempt.

Add a bot only for a focus the user named. Don't repeat checks already proven by CI on the same commit.

## 3. Verify, then report
- Check every finding in the code before listing it. Bots have been wrong before (e.g. a schema that pins `tokens_spent.level` as 1/3/5). Drop false alarms and say so in one line.
- Reply with: one line on overall health; **Fixes required** as a checklist (most severe first, `file:line`, what to change); **Needs your decision** for anything that touches a locked rule; **Not covered** (e.g. e2e).
- Write the same checklist to `QA_CHECKLIST.md` in the scratchpad and give its full path.
- End with 2–4 numbered next steps, including the cheapest safe way to fix and verify (CLAUDE.md "Before any commit, PR or merge").
- Remove the worktree when done.
