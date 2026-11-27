# Free_RSVP handover (for writing a Claude Code prompt)

Updated 2026-11-26. Reader: Grok (can read GitHub) writing a prompt for Claude Code. This file holds only what is NOT in the repo, plus pointers. Do not invent paths, flags or rules: read them from the repo.

## Read first
- Repo `Madasalorry/INTENTS` (private). Read branch **`Free_RSVP`** at commit **`c0acaa0`**, not `main`. It was cut from `main` at **`764f2cd`**; compare the two.
- `CLAUDE.md` (root): locked rules, "before any commit" rules, checks.
- `app/FREE_RSVP_README.md`, the diff of `c0acaa0`, `app/scripts/free-rsvp.test.mjs`.

## The mechanic
Sender still pays 1/3/5 to send (`allocateInterest` unchanged). Recipient sees the tier badge and accepts for free; accepting creates the match and unlocks chat. Discover/Inbox ranking, filters and one-interest-per-pair are unchanged.

## Already built (on the branch, pushed, no PR)
- `acceptInterest` (`app/src/lib/intents-reciprocate.ts`) and server function `acceptFree` (`intents.functions.ts`): claims the incoming interest and creates the match in one transaction; no `token_accounts` change, no reply interest. Both people's level on the match = the sender's level.
- UI: free **Accept** on the Inbox card and on the profile opened from the Inbox; copy keys in `copy.ts`.
- `intents-integrity.ts`: the match-needs-interest-each-way check is relaxed for matches whose `match_created` event has `free_rsvp`.
- The paid `reciprocateInterest` still exists, unused by the UI. Autopilot demo bots still call it (`intents-autopilot.ts`, ~line 245).

## Verified / not verified
- Verified locally: typecheck clean; new tests pass; `integrity-atomicity` passes (15/15). Sender balance drops, accepter spends nothing, match created, double accept 404, block refuses.
- NOT verified: CI and full `npm test` on the branch; any browser test of Accept; chat/list behaviour on a live instance; e2e (deliberately skipped; the branch is not merging).

## Decisions
**Owner-confirmed**
1. Accepter's level on the match mirrors the sender's (already built). No "no-level" change, **no migration** (`matches.level_b` is `not null`; do not add, edit or run any migration).
2. Experimental only: one commit on `Free_RSVP`, no PR, no merge to `main`. Skip e2e; CI runs the full suite after the push.

**Defaults, treated as agreed unless the owner says otherwise**
3. Keep `reciprocateInterest`; the UI never calls it.
4. Daily allowance stays 10.
5. Docs and `CLAUDE.md` notes are edited on this branch only.

6. **Confirmed by the owner 2026-11-26:** autopilot bots switch to free accept (`acceptInterest`). This touches the AUTOPILOT-01 pin and the "no shortcuts" sentence in `CLAUDE.md` (reword on this branch only), and the persona's reply level then no longer matters.

**PENDING:** none.

## Remaining work (status 2026-11-27: a to d DONE and pushed; draft PR #175 CI green on 8ba3a4c; tag `pre-free-rsvp` and Neon snapshot `pre-free-rsvp-2026-11-27` exist)
a. DONE: bots call `acceptInterest` (`intents-autopilot.ts`, was the `reciprocateInterest` call near line 245); tests in `autopilot.test.mjs` updated (21 pass).
b. DONE (copy only): metrics/dashboard: `intents-metrics.ts` ("replied" terminal, `dashEqReplies` wording, `seedReplied`) and `intents-ooda.ts` (`reciprocal_level`) now see free accepts; adjust labels or filters so they are not read as paid replies.
c. DONE: docs and `CLAUDE.md` notes on this branch only (reply cost, bots).
d. DONE: quirk recorded in README, docs/13 and CLAUDE.md.

**Known quirk (do not fix):** the accepter's Chat card shows the sender's level as `You · …`, a level they did not choose or pay for. This contradicts the card's usual meaning ("each person sees only their own level"). Accepted for the experiment; note it in the README and the final summary.

## Outside the repo
- Neon: project `INTENTS_PG`, branch `free-rsvp` = copy of production (real tester data), expires 2026-12-03. Connection string not shared; never put the production one in a test deployment. Never run tests against it; use PGlite or a throwaway database whose name contains `test`.
- Vercel: ONE project, `intents` (production, `intents-xi.vercel.app`), with a custom environment `free-rsvp` tracking `Free_RSVP`. Production `DATABASE_URL` was restored after a brief risk; owner still to confirm Production has no `[SENSITIVE]` placeholders and Preview is intentionally unset.
- Open problem: the free-rsvp deployment shows "Preview is private" (Deployment Protection); shareable links failed. Owner fixes in Settings -> Deployment Protection (prefer Password Protection over Public).

## Constraints for the prompt
- No commit, push or PR until the owner says "go". Order: local checks, then "go", then one commit and push of `Free_RSVP`, then CI.
- Never touch production data, production Vercel variables, or deploy production.
- No secrets, connection strings, personal details or env file contents in any file or chat.
- Owner configures Vercel and Neon; the agent never needs connection strings and never asks to disable permission prompts.
- Start with a short outline and options; keep token use low.

## Rollback points (created)
- Git tag `pre-free-rsvp` on `764f2cd` (created 2026-11-27).
- Vercel: keep the last `main` production deployment (`764f2cd`); "Promote to Production" is the instant rollback. This change has no migration.
- Neon: snapshot `pre-free-rsvp-2026-11-27` of `production` (taken 2026-11-27).
- After a merge: `git revert` the merge commit. Existing free-accepted matches stay valid.

## Next steps, in order
1. Owner fixes the private preview and runs the README test on the free-rsvp environment.
2. Owner confirms Production variables are clean.
3. Owner commits and pushes this file, or pastes it into the prompt.
4. Claude Code does items a to d, runs local checks, then waits for "go".
5. Tag and Neon snapshot; CI; owner review.
