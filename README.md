# INTENTS

Scarcity-based dating MVP. Intent is a signal, never an entitlement.

- **Current app:** [`app/`](app/README.md) — start with its `README.md`, then `AGENT.md`.
- **History:** [`archive/`](archive/) — the Sprint-1 backend, quick-starts and old handover zips. The Mechanics & Economy Workbook and QA findings are in Google Drive (links in `archive/docs/README.md`). These are kept for reference only; locked docs in Phase 2 override them.

```bash
cd app
npm install
npm run dev
```

Then open http://localhost:8080. **No login needed:** `npm run dev` always starts in dev-user mode (details in `app/README.md`).

## Deployment (Vercel)

Deployed on Vercel: the project `intents` (https://intents-xi.vercel.app) is linked to this repo and builds `main`. Setup steps and what is live: [`app/docs/demo/DEPLOYMENT.md`](app/docs/demo/DEPLOYMENT.md). Keep these true in the Vercel and Neon settings, and finish the last two before any public launch:

- [x] (done, owner-confirmed 2026-11-04) Set **`CRON_SECRET`** in the Vercel project's environment variables. Use a long random value, e.g. from `openssl rand -hex 32`. Without it, the daily expiry job (`/api/cron/expire`, 03:00 UTC) returns 503 and refunds only happen on list/send paths. **It now also runs the daily retention clean-up (messages after 30 days, report text after 90): without it nothing is purged.**
- [x] **Before allowing any tester access:** set **`DEMO_OWNER_EMAIL`** in the Vercel project's environment variables to the owner's email, then redeploy. Do this *before* adding other emails to `DEMO_ALLOWED_EMAIL`. Testers can sign in but are not owners; with several allowed emails and no owner set, nobody can open `/admin/analytics` or the CSV. It is optional only while there is a single allowed email. **Done 2026-11-01** (set in Vercel and redeployed). Keep it set when the allowlist changes.
- [ ] **Final privacy notice and T&C (pin `FINAL-LEGAL-01` in `CLAUDE.md`):** the notice screen shows a 100-word Lorem ipsum placeholder until you supply the final text. Required before any public deployment or inviting anyone beyond your own circle; then change `NOTICE_VERSION` so everyone agrees again.
- [ ] **Before any public deployment: review** (pin `REVIEW-PUBLIC-01`): a named privacy contact, the 30 and 90 day periods, Neon's history window, whether a registration or fee applies to you, the "DTF" and other casual copy, the casual style (who sees it), the autonomous demo profiles, and photos to object storage. Details: [`app/docs/demo/RETENTION.md`](app/docs/demo/RETENTION.md).
- [ ] Set **`DATABASE_URL`** to a real Postgres (e.g. Neon). Without it, the app falls back to the embedded PGLite database, which won't keep data on Vercel. Run `npm run db:migrate` against it, through the latest migration in `app/migrations/` (currently 0022).
- [ ] The cron schedule is daily because the Vercel Hobby plan allows nothing more frequent. On Pro you can make it hourly in `app/vercel.json`.
- [ ] Know how to undo a change: see [`app/docs/ROLLBACK.md`](app/docs/ROLLBACK.md). It covers reverting each PR and the manual SQL for migrations 0013–0017.
- [ ] Review **"DTF"** in the casual copy. It's allowed for testing only (pinned in `CLAUDE.md`, and in the Google Doc v1.1_SandC); keep or replace it before any public launch (the demo is owner-only).
- [ ] Before a public launch: move photos from Postgres to object storage and restrict them to signed-in users (see `app/README.md`, "Photo storage (MVP)").
- [ ] **God-mode screen: show interest activity per profile (backlog, 2026-11-20).** On `/admin/god` (`app/src/routes/admin/god.tsx`) the table shows Name / Intent / City / Balance — there is no way to see how much interest the autonomous demo profiles have drawn. Add two columns: **Inbox pending** (count of `interests` where `recipient_id = <profile>` and `status = 'pending'`) and **INTENTS received** (count of all `interests` where `recipient_id = <profile>`, i.e. every interest sent to them, any status). `adminGetProfile` already computes `pendingInbox`; extend `adminListUsers` (`app/src/lib/intents.functions.ts`) to return both counts per row and add the columns + `god*` copy keys. Read-only, owner + `DEMO_MODE` only, same as the rest of the screen.
- [x] **`better-auth` security advisories: fixed 2026-11-09** by upgrading to 1.7.15 (`npm audit` no longer lists `better-auth`; the remaining items are dev-only `typescript-eslint`/`minimatch`, do not run `npm audit fix --force`). The Grok broker still gets the old callback address via `app/src/lib/auth/legacy-callback.ts`. **Still to do by hand:** in a Grok live preview, sign in through the popup with each provider and sign out; on the hosted demo, sign in with an allowed email and confirm an outsider is refused. Details: [`app/docs/demo/AUTH_1_7_MIGRATION.md`](app/docs/demo/AUTH_1_7_MIGRATION.md).
