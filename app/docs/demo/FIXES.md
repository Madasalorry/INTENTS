# INTENTS demo — fixes and open issues

Every error, gap or conflict found while working through the demo brief. Severity: **Blocker** (stops a stage), **High** (must fix before deploy), **Medium**, **Low**. Status: Open / Decided / Fixed.

| ID | Found in | Issue | Severity | Status | Resolution |
|---|---|---|---|---|---|
| F-01 | Brief check | Profiles have no **gender** field; brief needs 10 male + 10 female seeds and gender preferences. | Blocker (Stage C) | Decided | Add a **gender field and a "show me" filter** (owner-approved exception to the brief's discoverability parking lot). Default "show me: everyone" so existing behaviour is unchanged until a user chooses. Open sub-decisions in F-16. |
| F-02 | Brief check | Profiles have no **coordinates** (only `city` text + stored `distance_km`); brief needs real locations within 100 km of a configurable centre. | Blocker (Stage C) | Decided | **Distance from centre:** each seed gets a real town and its distance from a configurable demo centre (100 km or less); the owner is at the centre. No schema change for distance. True between-people distance stays in DISC-01. |
| F-03 | Brief check | Profiles have no **interests** field (only kids/smoking/drinking facts and 3 prompts). | High (Stage C) | Decided | Add a **display-only interests list** shown on profiles and set by seeds. Not used in scoring until DISC-01. |
| F-04 | Brief check | **DISC-01** duplicates the pinned **DMech** item. | Low | Decided | Use **DISC-01** everywhere. Rename the `CLAUDE.md` pin to "DISC-01 (was DMech)", keeping its timing (Epic 3, Sprint 2 start). Action: docs edit in Stage B. |
| F-05 | Brief check | Brief restores sign-in; `npm run dev` runs dev-user mode; email sign-in is pinned. Dev-user mode refuses to start with `DATABASE_URL`, so a hosted demo must use sign-in. | High (Stage C/E) | Decided | Keep `npm run dev` in dev-user mode. `npm run dev:auth` and the hosted demo use email/password sign-in with the `DEMO_ALLOWED_EMAIL` allowlist (this resolves the email sign-in pin). Action: Stage C. |
| F-06 | Brief check | "~70% FWB" vs casual mode: only intent `nsa` is FWB-related; unclear whether seeds use casual mode/styles (incl. `dtf`). | Medium (Stage C) | Decided | About 70% of seeds have intent `nsa`; about half of those use casual mode, spread across all six styles **including a few `dtf`**. Action: Stage C seed config. |
| F-07 | Brief check | DTF keep/replace is pinned for before any deployment; the brief's Stage E is a deployment. | High (Stage E) | Decided | **Keep DTF** for the hosted demo. Actions: update the casual draft's banned-words list (`claude/explore-casual`) and replace the `CLAUDE.md` DTF pin with the decision. Do this in Stage B. |
| F-08 | Step 1 decision review | Keeping DTF is decided for the **owner-only demo**. A future public launch (app stores, payment providers, UK Online Safety Act) should still get its own review of casual wording. | Low | Open | Note only; revisit before any public launch. |
| F-09 | Stage A | Distance is a **fixed number per profile** (`profiles.distance_km`), not the distance between two people. The filter and score use it in both directions. | High (Stage C, DISC-01) | Decided (demo) | For the demo, `distance_km` means "distance from the demo centre" (see F-02). A real fix goes to DISC-01. |
| F-10 | Stage A | `profiles.compatibility` (default 70) is **unused**; ordering comes from `intents-score.ts`. | Low | Open | Leave for now; clean up in DISC-01. |
| F-11 | Stage A | Analytics gaps vs the brief: no sign-in, failed sign-in, session start/end, profiles displayed/filtered or search-criteria events; no dashboard route; no CSV export. | High (Stage D) | Done | Built: 7 events (D1, PR #21), owner-only dashboard and CSV (D2, PR #22). |
| F-12 | Stage A | No `.env.example`, though the brief lists it as a deliverable. | Medium (Stage E) | Done | Added with placeholders only (PR #23). |
| F-13 | Stage A | New users get `distance_km = 12` by default, so every real user is "12 km away" from everyone. | Medium | Decided | Approved: in demo mode the owner and real users sit at the demo centre (`distance_km = 0`). Stage C2. |
| F-14 | Stage A | Discover needs a photo, and `photo_files` accepts only jpeg/png/webp. Samples use a static `/uploads/sample.svg`. | Medium (Stage C) | Decided | **Photos will be generated later.** In the meantime, see F-17. |
| F-15 | Stage A | **To verify:** `listDiscover` passes the other person's `updated_at` as the viewer's `activeAt` too. It may not affect the score; check in DISC-01. | Low | Resolved | Verified in C1: `compatibility()` in `intents-score.ts` reads only `other.activeAt`, so the viewer value is never used. No change needed. |
| F-16 | Step 1 decision review | The gender "show me" filter **changes discovery mechanics** (owner-approved exception). Sub-decisions: (a) gender options, (b) both ways, (c) wording. | High (Stage B) | Decided | (a) **Man, Woman, Non-binary**, plus "Prefer not to say". (b) **Both ways**, like age. (c) Field **"Show me"**: Everyone / Men / Women / Non-binary people; default **Everyone**. Approved: "Prefer not to say" and unset genders match only "Everyone". Wording goes in `copy.ts`. |
| F-17 | F-14 decision | Discover only shows profiles that have a photo (on both sides), so seeds without photos would not appear. | High (Stage C) | Decided | Seeds use the existing placeholder `/uploads/sample.svg` (as the 4 samples do) until generated photos replace it. No rule change. |
| F-18 | Stage B | Photo links `/photos/<id>` are public (unguessable). The brief says no demo profiles via unauthenticated requests. | High (Stage C3) | Decided | Approved: `/photos/*` requires the allowlisted sign-in when `DEMO_MODE=true`. Stage C3. |
| F-19 | Stage B | Inbox applies only the intent filter; age and distance are Discover-only, so the gender filter would be too. | Medium (Stage C1) | Decided | Approved: the gender filter applies in Discover only, like age and distance. Stage C1. |
| F-20 | Stage C2 | The plan says `--reset` deletes demo events, but `0005_events.sql` makes events append-only. | Medium (Stage C2) | Decided | Approved with PR #19 merge: reset keeps events (tagged by `demo-*` user id); Stage D analytics filters them out. Built this way in PR #19. |

## Carry into Stage B (open tickets)

Open tickets to be handled by the Stage B plan (`STAGE_B_PLAN.md`, "Open tickets carried into Stage B"):
- **F-08:** public-launch review of the casual wording. A note only; out of scope for the owner-only demo.
- **F-10:** the unused `compatibility` column. Goes to DISC-01.
- **F-11:** analytics gaps. **Done in D1 and D2 (PRs #21, #22).**
- **F-12:** `.env.example`. **Done in E (PR #23).**
- **F-13:** the `distance_km = 12` default. Approved. Missed in C2; **built in C3 (PR #20).**
- **F-15:** the `activeAt` check. **Resolved in C1:** no change needed.
- **F-18:** photo access. Approved. **Built in C3 (PR #20).**
- **F-05:** email sign-in and the allowlist. **Built in C3 (PR #20).**
- **F-19:** gender filter scope. Approved: Discover only. **Built in C1 (PR #18).**
- **F-01, F-03, F-16:** gender, "Show me" and interests. **Built in C1 (PR #18),** merged.

