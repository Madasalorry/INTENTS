# Stage A — Repository assessment (read-only)

*30 Oct 2026, branch `claude/demo-brief`, based on `main` at `5c02a17`. Checked by reading the code and migrations; nothing was changed. Issues are tracked in `FIXES.md`.*

## Stack
- TanStack Start (React 19, Vite 8), Tailwind 4, Zod 4. Server functions in `src/lib/intents.functions.ts`.
- **Database:** Postgres via `DATABASE_URL` (`pg`), or embedded PGLite (in memory) when it isn't set. Raw SQL migrations 0001–0016 run by `scripts/migrate.mjs`.
- **Auth:** better-auth. Sign-in buttons are Google and X through Grok's broker, which fails off Grok. Email/password exists but `emailAndPasswordEnabled = false`. `npm run dev` runs with auth off as one built-in "Dev User"; `npm run dev:auth` turns it on.
- **Routes:** `/` (whole app), `/login`, `/api/auth/$`, `/api/v1/interests`, `/api/cron/expire`, `/photos/$id`. Static pages: `/devices.html`, `/design-lab.html`.

## What already works
- **Onboarding:** name, age, city, intent. Discover needs at least 1 photo, on both the viewer and the other profile.
- **Discover, Inbox, profile view, the 1/3/5 allocation, reciprocate:** a match, then chat. Unmatch, block, report and flag are quiet.
- **Allowance:** 10 a day, cap, UTC reset; 7-day expiry refund (daily cron plus on list/send paths).
- **Casual mode back end:** `copy_mode` and six styles, with badge words in the viewer's mode. **There is no casual UI yet.**
- **Photos** stored in Postgres; all wording in `src/lib/copy.ts`.
- **Tests:** 12 test files; `npm test` gives 207 pass, 0 fail, 9 skipped (retired), plus 59/59.
- **Deploy prep:** `vercel.json` with an install command and a daily cron; the README has a "Before deployment" checklist; `app/docs/ROLLBACK.md`.

## What can be reused
- **Seeds:** `profiles.is_sample` already marks demo data. There are 4 sample profiles (`sample-*`) from migrations 0002/0011. `profiles.user_id` doesn't need an auth account, so seeds can be plain rows.
- **Events:** the `events` table (`id`, `name`, `user_id`, `props` jsonb, `created_at`) and `record()` in `intents-events.ts`. 20 event types exist today, including `interest_sent`, `interest_received`, `tokens_spent`, `tokens_refunded`, `interest_expired`, `interest_reciprocated`, `match_created`, `interest_dismissed`, `message_sent` and `unmatch`. `intents-ooda.ts` already computes level mix and reciprocation, dismiss and open rates from events.
- **Auth:** better-auth email/password, built in and just switched off. `authMiddleware` and `requireUserId` are the server-side choke point where an allowlist would go.

## What needs restoring
- **Sign-up and sign-in:** switch on email/password, add the `/login` form, hide the Grok buttons unless the broker is configured, add the `DEMO_ALLOWED_EMAIL` allowlist on the server, and show a DEV MODE indicator. Decided as F-05.

## What needs adding (from the brief)
- **Profile fields:** gender (F-01), location coordinates (F-02), interests (F-03).
- **Seed script:** 20+ profiles, 10 male + 10 female, all within 100 km of a configurable centre, about 70% `nsa` with about half of those casual (F-06), repeatable and resettable without touching real users.
- **Missing events:** sign-in, failed sign-in, session start/end, profiles displayed and filtered out, search criteria changed (F-11).
- **Owner-only dashboard and CSV export** (F-11); **`.env.example`** (F-12); the DISC-01 backlog entry (F-04).

## Limitations found
- **Distance is a fixed number per profile, not between two people.** `profiles.distance_km` (default 12) is compared with the viewer's `max_distance_km` in both directions, and feeds the distance part of the score (F-09, F-13).
- **The `profiles.compatibility` column (default 70) is unused.** Discover order is computed by `intents-score.ts`: distance up to 40, age fit up to 30, intent overlap up to 20, plus recent activity up to 10 (F-10).
- **No gender or gender preference,** so Discover can't filter by gender today (F-01).
- **Seed photos:** `photo_files` accepts only jpeg/png/webp, while the sample profiles use a static `/uploads/sample.svg`. Seeds need a valid photo or a static avatar path, because Discover requires a photo (F-14).
- **Dev-user mode refuses to start when `DATABASE_URL` is set,** so any hosted demo must run with sign-in on (F-05).
