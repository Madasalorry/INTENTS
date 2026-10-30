# Stage B — Implementation plan (**approved 30 Oct 2026**)

*30 Oct 2026, branch `claude/demo-brief`. Uses the Stage A assessment and the decisions in `FIXES.md`. Nothing is built until the owner approves. Every change goes in its own PR with tests and `ROLLBACK.md` notes, and each one waits for the owner's "go".*

## Principles
- **Smallest change** that meets the brief, reusing what exists: `is_sample`, `events` / `record()`, better-auth email/password, `authMiddleware`, `copy.ts`.
- **No change to locked mechanics** (tokens, costs, scoring, ordering, match rules), except the owner-approved gender "show me" filter (F-01 / F-16).
- **New database columns** go in a new numbered migration only; each gets undo SQL in `ROLLBACK.md`.
- **All new wording** goes in `src/lib/copy.ts`.

## Stage C — profiles, seeds, sign-in (3 PRs)

### C1 · Profile fields (migration 0017)
- **`profiles.gender`**: text, nullable; `man` / `woman` / `non_binary` / `prefer_not` (F-01, F-16a).
- **`profiles.show_me`**: text, not null, default `everyone`; `everyone` / `men` / `women` / `non_binary` (F-16).
- **`profiles.interests`**: jsonb list of short strings, default `[]`, display only (F-03).
- **Onboarding and the You tab:**
  - Onboarding gets a gender select.
  - The You tab gets gender, "Show me" and interests.
  - The profile card shows interests.
  - All wording goes in `copy.ts`.
- **Discover filter, both ways (F-16b):** you see a profile only if their gender fits your "Show me" **and** your gender fits theirs. "Everyone" matches every gender. **Proposed:** `prefer_not` and unset genders only match "Everyone" (confirm, F-16).
- **Scope:** Discover only, the same as the age and distance filters today. The Inbox shows whoever sent interest (F-19, confirm).
- **Tests:** the filter in both directions, the `everyone` default, `prefer_not`, existing users unaffected, interests saved and shown.

### C2 · Seed script (`scripts/seed-demo.mjs`)
- **Settings:** `seed/demo.config.json` holds the demo centre (name), the radius (default 100 km), the counts and the random seed. Centre: **London** (owner-approved).
- **Population:**
  - 24 profiles: 12 men and 12 women, above the 10 + 10 minimum, which leaves room for 2 non-binary profiles if wanted.
  - Varied ages from 18 to 60.
  - Real towns with their distance from the centre (F-02 / F-09), each within the radius and with no duplicates.
  - About 70% `nsa`, and about half of those in casual mode across all 6 styles, including a few `dtf` (F-06). The rest are spread across the other 5 intents.
  - Varied interests, bios and prompts, and the placeholder photo `/uploads/sample.svg` (F-17).
- **Identification and reset:**
  - Seed ids are `demo-<n>` with `is_sample = true`.
  - Re-running the script upserts rather than duplicating.
  - `--reset` deletes only `demo-*` rows and their interests, matches and events. It never touches real users or the owner.
- **Tests:** the counts and the 10/10 minimum, all within the radius, about 70% `nsa`, attributes varied, re-running is idempotent, reset leaves non-demo rows alone.

### C3 · Sign-in and the dev allowlist (F-05)
- **Sign-in:** switch on `emailAndPasswordEnabled` and add a sign-up and sign-in form on `/login`. The Grok buttons show only when the broker is configured.
- **Allowlist (`DEMO_ALLOWED_EMAIL`):**
  - **Server:** enforced in `requireUserId`, so every server function and `/api/v1/interests` rejects other accounts (403 plus a clear message).
  - **Sign-up:** `/api/auth/$` refuses sign-up for any other email.
- **DEV MODE banner:** shown after sign-in (wording in `copy.ts`).
- **Unchanged:** `npm run dev` stays in dev-user mode; `npm run dev:auth` and the hosted demo use the allowlist.
- **Tests:**
  - the owner can sign in;
  - other emails can't sign up or call APIs;
  - unauthenticated requests are rejected;
  - the allowlist is checked on the server, not just hidden in the UI.
- **Also:** update the `CLAUDE.md` pins. The email sign-in pin is now resolved, and the DTF pin records the decision to keep DTF (F-07, F-04 rename to DISC-01).

## Stage D — analytics (1–2 PRs, F-11)
- **New events through the existing `record()`:**
  - `sign_in` / `sign_in_failed` / `session_start` (first request in a new session) / `session_end` (best effort: idle timeout when calculating);
  - `profiles_displayed` (Discover list size) / `profiles_filtered_out` (counts by reason: age, distance, intent, gender, photo);
  - `search_criteria_changed` / `profile_viewed`.
- **The brief's "allocation cancelled"** means the sheet was opened then left; it will be calculated from the existing `interest_choice_opened` with no `interest_sent`.
- **No passwords, tokens or message text in events.** Use ids only.
- **Duplicate control:** a per-session de-duplication key for view and display events, so a page refresh doesn't double-count.
- **Owner-only `/admin/analytics`:** summary figures and simple charts for the brief's 10 metrics, reusing `intents-ooda.ts`. CSV export at `/admin/analytics.csv`. Both are allowlist-only.
- **Docs:** `docs/demo/EVENTS.md` with event definitions and calculations.
- **Tests:**
  - events fire once per action;
  - dashboard figures match the raw event rows;
  - the CSV matches the rows;
  - non-owners get 403.

## Stage E — deployment preparation (docs and config, no deploy, F-12)
- **Recommendation:** Vercel Hobby plus Neon free. This is the existing route (`vercel.json`, daily cron, `DATABASE_URL`), so there's nothing to migrate. The assessment will compare Cloudflare Pages and Supabase as asked, without moving.
- **`.env.example`** with placeholders only:
  - `DATABASE_URL`
  - `CRON_SECRET`
  - `DEMO_ALLOWED_EMAIL`
  - `BETTER_AUTH_SECRET`
  - `BETTER_AUTH_URL`
  - `APP_ENV`
  - `DEMO_MODE`
- **Deployment guide:** the existing README checklist, plus migrate through 0017, the seed instructions, auth callback URLs, HTTPS (provided by Vercel) and `ROLLBACK.md`.
- **No deploy and no billing** until the owner reviews the access control and environment (brief §7).

## Stage F — testing and handover
- Full `npm test`, the typecheck, and a signed-in click-through on the 3 device sizes (`/devices.html`).
- Handover: technical summary, open issues and limitations, and the DISC-01 backlog entry (F-04).

## Open tickets carried into Stage B
| ID | Issue | Where the plan handles it |
|---|---|---|
| F-08 | Public-launch review of casual wording | Out of scope (owner-only demo). Kept open as a note. |
| F-10 | `profiles.compatibility` unused | Not touched (it's a mechanics column). Listed in DISC-01. |
| F-11 | Analytics gaps | Stage D. |
| F-12 | No `.env.example` | Stage E. |
| F-13 | New users default to `distance_km = 12` | Fixed with F-02: the owner and real users sit at the demo centre (`distance_km = 0`) when `DEMO_MODE=true`. **Confirm.** Otherwise DISC-01. |
| F-15 | Possible `activeAt` mix-up in `listDiscover` | Verify in Stage C1 tests. Report only; fix only with approval, since it's a scoring change. |
| F-18 | Photos are public links (`/photos/<id>`), against the brief's "no public profiles via unauthenticated requests" | **Proposed:** require a signed-in allowlisted user for `/photos/*` when `DEMO_MODE=true` (Stage C3). **Confirm.** |
| F-19 | Inbox applies only the intent filter (no age, distance or gender) | **Proposed:** keep the existing pattern and apply the gender filter in Discover only. **Confirm.** |

## Needs owner approval before Stage C starts
1. The demo centre: which town or city (C2).
2. `prefer_not` and unset genders only match "Everyone" (F-16).
3. Gender filter in Discover only, not the Inbox (F-19).
4. Owner at `distance_km = 0` in demo mode (F-13).
5. Photos require sign-in in demo mode (F-18).
6. This plan overall, and the PR order: C1, then C2, then C3, then D, then E, then F.

## Rough cost
About 250–400k tokens across 7–8 PRs. C1 and D are the largest.
