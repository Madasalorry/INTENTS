# Parked sessions cleanup: history (2026-11-27)

**Status:** historical record. It is not a source of product rules; locked rules live in `CLAUDE.md`, `app/docs/` and `src/lib/intents-*.ts`.
**Audience:** Claude sessions picking up this work, and anyone reading on GitHub.
**Branch of record:** `claude/zen-newton-hyt36n` (the cleanup session). Related PR: [#176](https://github.com/Madasalorry/INTENTS/pull/176). Last updated 2026-11-28 (sections 4 and 7 refreshed after #176 and #183 merged).
**Companion file:** `PARKED_SESSIONS_TRIAGE.md` (repo root) is the first-pass triage and agent brief. This file supersedes its status columns.

## 1. Outcome in one paragraph

29 INTENTS sessions (everything the session list showed besides the cleanup session itself) were scanned. **26 were archived** (shown as red "Closed" in the Claude app, confirmed by the owner on a one-session test first). **3 stay open** because they hold real work or an owner decision. All archiving is reversible with `unarchive_session`. No code or product rule was changed; one docs PR (#176) was opened for work found stranded on an unmerged branch.

Counting note: earlier chat messages gave running totals of 24 and 27 archived. The correct counts are 23 after the second round and 26 at the end. The "30 other sessions" figure was also one too high (29).

## 2. Method

1. `list_sessions` gave the 29 sessions, their `status_bucket` and `post_turn_summary`. The API does not expose the "[Parked]" group label, so every INTENTS session was included.
2. Each session was sorted by its own summary into Tier A (finished, can close), Tier B (probably obsolete, ask the owner) or Tier C (real work left).
3. Evidence for Tier A: `git fetch origin --prune`, `git branch -r --no-merged origin/main`, GitHub PR states (`list_pull_requests`, `pull_request_read`), and `git merge-base --is-ancestor <sha> origin/main` for named commits. For sessions with no PR number the session's own summary was used and the table says so.
4. Reference standard (owner's example, `session_0173DiqDNKYjgLpBksSinGwT`): completed, work committed, branch gone from origin. Check below shows "branch gone" is not proof of merge by itself (section 5).
5. Archive with `archive_session` only after the owner approved the table. One session was archived first as a test; the owner confirmed it showed red "Closed" before the rest were archived.

Closing routine to repeat: read the last result, confirm the branch is absent or merged, confirm any named PR is merged, then archive. Skip anything with an unmerged branch, an open PR or an error.

## 3. Archived sessions (26)

IDs are `session_0173Diq` plus the suffix shown in the full column. Evidence is what justified closing.

| Session | Full id | Evidence |
|---|---|---|
| NQ query debugging (test) | `session_0173DiqAPFHEBT9cuSuWAu8h` | ended "Stopping here."; archived first as the test |
| [EXP] Post-match ring experiment | `session_0173DiqDNu2WCPDyX931wXpa` | PR #161 merged, branch removed |
| [Opus5.5] 5-minute QA bots | `session_0173DiqCVMvd9wYVyEeQmYNA` | PRs #171-#174 merged |
| INTENTS Design Playground overhaul | `session_0173DiqEDRJBoj9Kf9fNomi6` | commits 12a9107, 8b20c02, 764f2cd are on main |
| App copy editing | `session_0173DiqAuC5sd4A5kWC9WE1Z` | summary: merged, branch deleted (summary only) |
| Badge display in chat screen | `session_0173DiqEZiRmkdzkBULQAETU` | design outline only, no code; chat card built later (PR #101) |
| [IMP] Robo profiles config | `session_0173DiqBWzdYyiY7jEnujbHB` | "no change needed"; PR #145 closed unmerged |
| Radix UI installation | `session_0173DiqBGL5P5PmnWyccAzjj` | PRs #79 and #80 on `hopeful-mendel-69gac6` merged |
| Motion AI Kit installation | `session_0173DiqAUQLSHNPbPPtC6yaZ` | PR #66 closed unmerged; re-landed as #84 and #87 |
| Neon database migration | `session_0173DiqC2RSU6pQ9a63NTTgi` | PR #63 merged |
| Database migration | `session_0173DiqBhbcffKnhMwMyCgtw` | no repo changes made |
| env vars & seq check | `session_0173DiqCDc9C6vVVakytRwxb` | PR #59 merged |
| Dismissed profiles visibility | `session_0173DiqB8mR5v9B5eeWdmNon` | summary: all PRs merged (summary only) |
| [IMP] automated testing system | `session_0173DiqCwGf7AQ1yhaXnckd1` | summary: all merged, no open PRs (summary only) |
| [BUILD] design playground | `session_0173DiqE15dcVaCQ1zsNhjjv` | suite green on main |
| Neon read-only connection test | `session_0173DiqC3xxu3ZTubsgMPdbc` | all merged; `explore-casual` tracked separately |
| Neon read-only database queries | `session_0173DiqAm9eDFFFhfNgMHZSJ` | instructions only |
| Discover swipe and photo zoom | `session_0173DiqAaNke6FE2EXxGbotG` | commits 4f4d5a2, 0b7eeac, 92cff7d, dd77740 are on main (via da9411a, then PR #170) |
| Analytics optimization warning | `session_0173DiqEpqGQfhXew8bdNpt8` | PR #77 closed unmerged; its code and doc changes are on main (section 5) |
| Refund/expiry notifications on Discover page (reference) | `session_0173DiqDNKYjgLpBksSinGwT` | PRs #152 and #160 closed unmerged; fixes are on main (section 5) |
| Claude Code session efficiency report | `session_0173DiqAc3UBBATCV11uk5Zz` | report only, no commits; owner agreed to drop it |
| INTENTS project assessment | `session_0173DiqDCzTs9Q7GLVTYCBiE` | review-ready parent session, owner agreed to close |
| INTENTS – pick up from demo handover | `session_0173DiqCH6zDFNvQRm3wW1Cp` | waited on a stale read-only DB check |
| Database migration and demo seed | `session_0173DiqB4TSmqdpWZmhJqr2S` | owner: obsolete (migration done, PR #63) |
| Sample profiles for public demo | `session_0173DiqC6KbwC8S4qeoq2bDh` | owner: obsolete (demo profiles already seeded) |
| Automated Agent Step 2 | `session_0173DiqBDoX9wbcKpSKj9QpH` | owner: analytics page checked |

## 4. Left open at the end of the cleanup, and what happened next

At the end of the cleanup on 2026-11-27 three sessions, two PRs and two branches were left open. Status as re-checked on 2026-11-28 (PR and branch states from GitHub; the two sessions' own status was not re-checked):

| Item | Id / ref | Status on 2026-11-28 |
|---|---|---|
| Agent delegation rules for AGENT.md | `session_0173DiqEy9L7ro337f1NuHwW` | resolved: docs-only PR [#176](https://github.com/Madasalorry/INTENTS/pull/176) merged on 2026-11-28 and branch `claude/brave-albattani-8z38ta` is gone from origin |
| Design all screens | `session_0173DiqCqpVy14MesbYUMvvr` | no longer blocked: it produced PRs [#181](https://github.com/Madasalorry/INTENTS/pull/181) (Inbox) and [#182](https://github.com/Madasalorry/INTENTS/pull/182) (Chat), both merged |
| [WIP] Free RSVP fork | `session_0173DiqBCmmPq7c4kMTN5Lhe` | PR [#175](https://github.com/Madasalorry/INTENTS/pull/175) "Free_RSVP: free accept (owner decision 2026-11-28)" merged; the `Free_RSVP` branch is gone |
| Branch `claude/explore-casual` | unmerged | unchanged: casual mode is already in main (migrations 0015, 0016); decide to merge or delete |

The free-reply idea conflicted with locked rules (costs, one pending interest per pair, no refund on match). Going by the title of #175 ("free accept (owner decision 2026-11-28)"), it appears to have been settled by that owner decision (PR body not re-read); this file does not restate that rule, so read `CLAUDE.md` and `app/docs/` for the current wording. During the cleanup itself nothing was built.

Also merged after the cleanup: [#177](https://github.com/Madasalorry/INTENTS/pull/177) (this history and the triage file).

## 5. Findings worth keeping

- **"Branch gone" is not proof of merge.** Three archived sessions had PRs closed unmerged: #66, #77, and the reference session's #152 and #160. In each case the content was found on `origin/main` through other PRs (checked by file content or commit ancestry):
  - #66 (Motion AI Kit) re-landed as #84 (`motion-docs16-you-screen`) and #87 (`motion-tools`).
  - #77 (Analytics): `countBetaSignups` is in `intents-signups.ts` and `dashboard.server.ts`; the `CRON_SECRET` wording is in `CLAUDE.md`; the "Audience" section is in `app/docs/demo/RETENTION.md`.
  - #152 and #160 (Refund/expiry): `shell.tsx` shows refund notes only on the Inbox tab, `tester.ts` uses `INTENTS today`, and e2e specs 04 and 06 call `tab("inbox")`. The one non-identical piece is the dashboard test date fix, which main handles differently (a fixed 2026-11-01 anchor); it is cosmetic.
- **PR #176** (merged 2026-11-28) added a "Session Agent Delegation Rules" section (124 lines, one file, clean trial merge). The claim that Ultracode is a session-only setting was not verified.

## 6. Observed but not acted on

- The Neon read-only queries session told the owner to store a `NEON_READONLY_URL` secret. Archiving does not remove that secret; delete it if no longer needed.
- The `[BUILD] design playground` session carried a `safety_stopped` flag in its metadata. It was archived because its final result was a clean green run. Worth a look if that flag matters.
- The efficiency-report session waited on a "Go!" to apply recommended changes; archiving dropped that, and no changes were made.
- The demo handover session waited on a read-only DB check result. The check was not run or verified.
- Several archived sessions' conclusions rest on their own summaries, not on a fresh read of their final events (marked "summary only" above).

## 7. Reversal and follow-ups

- To undo any archive: `unarchive_session` with the full id from section 3.
- To prevent a repeat: a scheduled task could run the closing routine weekly, and `subscribe_pr_activity` could flag a session when its PR merges. Neither was set up.
- Owner questions still open (2026-11-28): fate of `claude/explore-casual`. #176 has merged. The free-reply scope question was answered by #175.
- Branches `claude/affectionate-sagan-h3yy8f`, `claude/eloquent-fermi-wfw299` and `claude/zen-noether-eip7cu` are fully merged (0 commits ahead of main) and are still on origin: the owner asked for their deletion on 2026-11-28, but the push was refused by the session's policy proxy (HTTP 403), so the owner must delete them in GitHub (Branches page, or `git push origin --delete <branch>` from their own machine). `claude/brave-albattani-8z38ta` was already removed when #176 merged. After deleting the three, only `main` and `claude/explore-casual` remain.
