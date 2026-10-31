# Demo handover (Stage F)

**Date:** 2026-10-30 · **Status:** stages A–F complete. **Not deployed:** `DEPLOYMENT.md` has the steps, which wait for the owner's go.

## What was built

| Stage | PR | What |
|---|---|---|
| A | (docs) | Assessment of the repo against the brief: `STAGE_A_ASSESSMENT.md` |
| B | (docs) | Approved plan: `STAGE_B_PLAN.md`; decisions in `FIXES.md` |
| C1 | #18 | Gender, "Show me" (Discover, both ways), interests (display only). Migration 0017. |
| C2 | #19 | 24 demo profiles around London: `npm run seed:demo [-- --reset]` |
| C3 | #20 | Email sign-in limited to `DEMO_ALLOWED_EMAIL` (server-side), DEV MODE banner, photos need sign-in, new users at the centre |
| D1 | #21 | 7 analytics events with de-duplication: `EVENTS.md` |
| D2 | #22 | Owner-only `/admin/analytics` and CSV export |
| E + F | #23 | `.env.example`, `DEPLOYMENT.md`, this handover, the demo docs on main, ROLLBACK rows #15–#22, the expiry cron in the Vercel build output |

**Unchanged:** token costs and limits, badges, matching, Discover order and score, Inbox, casual mode rules. `npm run dev` is still dev-user mode with no login.

## How to run it

- **Local, no login:** `npm run dev` (in-memory database, 4 sample profiles).
- **Local owner demo:** see "Owner-only demo" in `app/README.md` (Postgres, `npm run seed:demo`, `npm run dev:auth` with the demo variables).
- **Hosted:** `DEPLOYMENT.md`.

## Final checks (2026-10-30)

- `npm run typecheck` passes. `npm test`: 229 pass, 0 fail, 9 skipped (retired Grok tests), plus 59/59.
- `npm run build` succeeds and writes `.vercel/output` with the daily expiry cron in `config.json`.
- **Signed-in click-through** on Postgres in demo mode. Devices: iPhone 15 Pro (393×852), high-end Android (412×915), mid-range Android (360×800).
  - Steps: sign up / sign in → onboarding → You → photo → Discover → send "Interested" → Inbox → Chat → `/admin/analytics`.
  - All steps passed on all 3, with no horizontal scroll, no page errors and the DEV MODE banner present.
  - Database afterwards: 3 interests at 1 token each, balance 7 of 10, photo stored, owner at 0 km.
- Security checks from C3/D2 (live):
  - another email is refused at sign-up and sign-in;
  - an existing non-owner session gets 403 on every API call;
  - photos and the dashboard return 401 when signed out and 403 for anyone else.

## Open issues and limitations

| Item | Note |
|---|---|
| Sample profiles mixed in | The 4 original `sample-*` profiles (from migration 0002) also appear in Discover, and showed first in testing. Hide them in demo mode only with a decision (it's a Discover change). |
| Distance is a fixed number | Each profile has one `distance_km` from the London centre; there are no coordinates. Two demo users in different towns are both measured from London. DISC-01. |
| Email verification and password reset | Built on branch `claude/email-verify-reset` (Resend). Not yet tried against a live Resend account; needs `RESEND_API_KEY` and `MAIL_FROM`. DB tests not yet run against a test Postgres. |
| Placeholder photos | All demo profiles use `/uploads/sample.svg` until generated photos exist (F-14, F-17). |
| `npm run dev` is not seeded | It uses an in-memory database. Demo profiles need Postgres. |
| Events keep demo ids after reset | Append-only (F-20). The dashboard counts all events. |
| Session end is calculated | 30 minutes idle; there's no logout event. |
| Casual wording | Kept for the private demo (DTF, F-07). Review before any public launch (F-08). |
| `profiles.compatibility` unused | Left alone (F-10). DISC-01. |
| Photos in Postgres | Fine for the demo. Move to object storage before launch (README "Known not-done"). |

## Decisions pinned for later

- **VIEW-01:** Should users get an indication of how often they have been viewed? Not decided and not built (see `CLAUDE.md`, Pinned).

- **DB-READONLY:** the role `intents_readonly` was dropped on 2026-10-31 (it had SELECT on 9 tables, including messages). Still to do before the final deploy: delete `NEON_READONLY_URL` from the cloud environment settings and any `nq` install line from its Setup script. Original steps, for reference: in the Neon SQL Editor run `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM intents_readonly; REVOKE USAGE ON SCHEMA public FROM intents_readonly; DROP ROLE intents_readonly;`.

## Where the demo docs live

`app/docs/demo/` on main is the master copy. The old `claude/demo-brief` branch has an earlier copy and can be deleted.

## Next: DISC-01 (pinned)

Raise at the **start of Epic 3, Sprint 2**, after signed-in click-through tests and before any beta invites. Scope is in `CLAUDE.md`. The demo's `profiles_filtered_out` counts are the first real data for it.
