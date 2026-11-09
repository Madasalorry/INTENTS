# Deploying the owner-only demo (Stage E)

**Status (2026-10-31): deployed on Vercel.** The Vercel project `intents` (https://intents-xi.vercel.app) is linked to this repo and builds `main`, and the owner has checked the deployment. The steps below describe how it is set up and are kept for rebuilding or moving it. Originally (brief §7): no deployment and no billing until the owner had reviewed access control and the environment.

## What is live (2026-10-31)

- Vercel builds every merge to `main`. The builds for the playground merge (#29) and the docs merges after it completed.
- `/playground` is part of the same deployment. It uses mock data only, needs no sign-in or database, and is open to anyone with the link by decision; a visitor's changes stay in their own browser. The "Save to GitHub" button in its Export / Import dialog is owner-only and checked on the server; it works only after you add `GITHUB_DESIGN_TOKEN` and `GITHUB_DESIGN_REPO` in Vercel (see `.env.example`). Everything else follows the demo access rules below (sign-in limited to `DEMO_ALLOWED_EMAIL`).
- Not recorded here: the values of the environment variables. They live in the Vercel project settings; the list to check against is in step 3 below.
- Still true before any **public** launch: review the "DTF" wording (F-07, F-08) and move photos out of Postgres (README, "Photo storage (MVP)").

## Recommendation: Vercel Hobby + Neon free

This is the route the app is already built for (`vercel.json`, daily cron in `vite.config.ts`, `DATABASE_URL`, `scripts/migrate.mjs` in `npm run build`), so nothing needs migrating.

| Option | Fit | Notes |
|---|---|---|
| **Vercel Hobby + Neon free** (recommended) | Works as is | Free, HTTPS included. Hobby is for non-commercial use, so it suits a private demo. Cron: once a day (already set). Neon free: 0.5 GB, scales to zero when idle (first request after a pause is slower). |
| Vercel + Supabase Postgres | Works as is | Supabase is only the database here; set its connection string as `DATABASE_URL`. Free projects pause after about a week without use. |
| Cloudflare Pages / Workers | Needs work | The server uses `pg` over TCP and Node APIs; it would need a different TanStack Start target and Hyperdrive or a driver change. Not worth it for the demo. |

## Before deploying: owner checklist

1. Read `docs/demo/HANDOVER.md` (open issues and limits).
2. Confirm the access control: email sign-in only for `DEMO_ALLOWED_EMAIL`, checked on the server (C3).
3. **DTF wording** (CLAUDE.md pin, F-07): kept for this private demo. Review it before any **public** launch (F-08).
4. Decide who else (if anyone) sees the URL. Only the allowed email can sign in, but the login page itself is public.
5. Give the go. Then follow the steps below.

## Steps (about 20 minutes, all free)

1. **Neon:** create a project (region near London, e.g. `eu-west-2`). Copy the pooled connection string (`…?sslmode=require`).
2. **Vercel:** "Add New Project" → import `Madasalorry/INTENTS` → **Root Directory: `app`**. Leave the Framework Preset as detected (or "Other") and the install command from `vercel.json`: the build writes Vercel's own output format (`.vercel/output`, Nitro's `vercel` preset in `vite.config.ts`), which Vercel uses directly.
3. **Environment variables** (Settings → Environment Variables, Production). Use `app/.env.example` as the list:
   - `DATABASE_URL`: the Neon string.
   - `BETTER_AUTH_SECRET`: `openssl rand -hex 32`.
   - `BETTER_AUTH_URL`: `https://<project>.vercel.app` (set after the first deploy shows the address, then redeploy).
   - `VITE_AUTH_ENABLED=true`, `DEMO_MODE=true`, `DEMO_ALLOWED_EMAIL=<your email>`.
   - `DEMO_OWNER_EMAIL=<your email>`: who may open `/admin/analytics` and the CSV. **Set this before you add testers to `DEMO_ALLOWED_EMAIL`**: testers can sign in but are not owners. With a single allowed email it is optional; with several and no owner set, nobody can open the dashboard.
   - `DEMO_AUTOPILOT=off` (optional): stops the autonomous demo profiles acting. They run by default on a testing build (`DEMO_MODE=true`) once `npm run seed:demo` has loaded them; see `docs/demo/AUTOPILOT.md`.
   - `CRON_SECRET`: `openssl rand -hex 32`.
   - `RESEND_API_KEY` and `MAIL_FROM` (optional, but set both before inviting anyone): send verification and password-reset email. `MAIL_FROM` must use a domain verified in Resend. With both set, sign-in requires a verified email; with either unset, no mail is sent and (in production) nothing is logged, so nobody can reset a password.
4. **Deploy.** `npm run build` applies every migration (everything in `migrations/`, currently 0001–0022, including the sign-in tables) to Neon, so no manual step is needed.
5. **Seed the demo profiles** from your Mac (once). First bring your copy up to date:

   ```bash
   cd ~/INTENTS && git checkout main && git pull
   ```

   ```bash
   cd ~/INTENTS/app && npm ci
   ```

   ```bash
   DATABASE_URL='<neon string>' npm run seed:demo
   ```

6. **Create your account** at `https://<project>.vercel.app/login` → "First time? Create an account", using the allowed email.
7. **Check:**
   - the DEV MODE banner shows;
   - another email is refused ("This preview is private.");
   - `/admin/analytics` opens for you only;
   - Vercel → Settings → Cron Jobs lists `/api/cron/expire` (daily, 03:00 UTC). It is declared once, in `vite.config.ts` (the build output). Declaring it in `vercel.json` as well fails the Vercel build.

**HTTPS** is automatic on `*.vercel.app`. Sign-in cookies are `Secure`, so the site must be served over HTTPS (or `localhost`).

## Callback URLs

Email sign-in needs none. Only if the Grok broker is ever used: register `https://<project>.vercel.app/api/auth/oauth2/callback/<provider>` with the broker and set `GROK_AUTH_CLIENT_ID` / `GROK_AUTH_CLIENT_SECRET`.

## Undo

- **Take it offline:** delete the Vercel project (at the bottom of its Settings). Neon: delete the project (or a branch).
- **Remove demo data only:** `DATABASE_URL='<neon string>' npm run seed:demo -- --reset`. It refuses, and changes nothing, while a real tester has interests, matches, passes, blocks or reports involving a demo profile. On a **testing build** you can override that with `DEMO_MODE=true … npm run seed:demo -- --reset --force-real-users`: those rows are removed too and every affected tester (anyone with an interest, match, pass, block or report on a demo profile) gets a fresh token account: balance 10, daily spend 0, today's day. Testers with nothing on a demo profile are left alone. Events are kept either way, and each seed and reset writes a `demo_seeded` / `demo_reset` event.
- **Code and migrations:** `docs/ROLLBACK.md`.
