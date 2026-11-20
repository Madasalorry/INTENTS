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

- [ ] Set **`CRON_SECRET`** in the Vercel project's environment variables. Use a long random value, e.g. from `openssl rand -hex 32`. Without it, the daily expiry job (`/api/cron/expire`, 03:00 UTC) returns 503 and refunds only happen on list/send paths. **It now also runs the daily retention clean-up (messages after 30 days, report text after 90): without it nothing is purged.**
- [x] **Before allowing any tester access:** set **`DEMO_OWNER_EMAIL`** in the Vercel project's environment variables to the owner's email, then redeploy. Do this *before* adding other emails to `DEMO_ALLOWED_EMAIL`. Testers can sign in but are not owners; with several allowed emails and no owner set, nobody can open `/admin/analytics` or the CSV. It is optional only while there is a single allowed email. **Done 2026-11-01** (set in Vercel and redeployed). Keep it set when the allowlist changes.
- [x] **Privacy notice, interim:** the owner accepted the current wording for the closed beta (2026-11-01). It stays marked draft (`NOTICE_VERSION` in `app/src/lib/intents-notice.ts`).
- [ ] **Before any public deployment or inviting anyone beyond your own circle: full privacy review** (pin `REVIEW-PUBLIC-01` in `CLAUDE.md`): the notice wording with someone qualified, a named privacy contact and who is responsible, the 30 and 90 day periods, Neon's history window, whether a registration or fee applies, the "DTF" and other casual copy, and photos to object storage. Then drop "draft" from `NOTICE_VERSION`. Details: [`app/docs/demo/RETENTION.md`](app/docs/demo/RETENTION.md).
- [ ] Set **`DATABASE_URL`** to a real Postgres (e.g. Neon). Without it, the app falls back to the embedded PGLite database, which won't keep data on Vercel. Run `npm run db:migrate` against it, through migration 0019.
- [ ] The cron schedule is daily because the Vercel Hobby plan allows nothing more frequent. On Pro you can make it hourly in `app/vercel.json`.
- [ ] Know how to undo a change: see [`app/docs/ROLLBACK.md`](app/docs/ROLLBACK.md). It covers reverting each PR and the manual SQL for migrations 0013–0017.
- [ ] Review **"DTF"** in the casual copy. It's allowed for testing only (pinned in `CLAUDE.md`, and in the Google Doc v1.1_SandC); keep or replace it before any public launch (the demo is owner-only).
- [ ] Before a public launch: move photos from Postgres to object storage and restrict them to signed-in users (see `app/README.md`, "Photo storage (MVP)").
- [ ] **God-mode screen: show interest activity per profile (backlog, 2026-11-20).** On `/admin/god` (`app/src/routes/admin/god.tsx`) the table shows Name / Intent / City / Balance — there is no way to see how much interest the autonomous demo profiles have drawn. Add two columns: **Inbox pending** (count of `interests` where `recipient_id = <profile>` and `status = 'pending'`) and **INTENTS received** (count of all `interests` where `recipient_id = <profile>`, i.e. every interest sent to them, any status). `adminGetProfile` already computes `pendingInbox`; extend `adminListUsers` (`app/src/lib/intents.functions.ts`) to return both counts per row and add the columns + `god*` copy keys. Read-only, owner + `DEMO_MODE` only, same as the rest of the screen.
- [ ] **`better-auth` security advisories, deferred (2026-11-02).** `npm audit` flags `better-auth` 1.6.x as critical (GHSA-r4xp-prcw-77qf, GHSA-965c-763c-88jm, GHSA-q84f-53jg-9ppm; low: GHSA-44jh-23m7-hpcf). Each needs a plugin the app does not enable (OAuth Proxy, Magic Link, Device Authorization), or database-stored rate limits (the app uses the default), so none is exploitable today. No patched 1.6.x exists: the fix is 1.7.7 or later (1.7.15 tested). 1.7 removes `genericOAuthClient` and `signInWithOAuth2`, so `app/src/lib/auth/client.ts` and `popup.server.ts` need moving to `signIn.social` and the standard callback path (check the broker's redirect URIs in `preview.ts`). **Migrate when that sign-in code is next touched, and before enabling OAuth Proxy, Magic Link, Device Authorization or database rate limits.** The `eslint` and `typescript-eslint` audit items are dev-only; do not run `npm audit fix --force`.
