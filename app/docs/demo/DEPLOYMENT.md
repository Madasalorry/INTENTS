# Deploying the owner-only demo (Stage E)

**Status: prepared, not deployed.** Per the brief (§7): no deployment and no billing until the owner has reviewed access control and the environment. Nothing here has been run against a live host.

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
   - `CRON_SECRET`: `openssl rand -hex 32`.
   - `RESEND_API_KEY` and `MAIL_FROM` (optional, but set both before inviting anyone): send verification and password-reset email. `MAIL_FROM` must use a domain verified in Resend. With both set, sign-in requires a verified email; with either unset, no mail is sent and (in production) nothing is logged, so nobody can reset a password.
4. **Deploy.** `npm run build` applies every migration (0001–0018, including the sign-in tables) to Neon, so no manual step is needed.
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
- **Remove demo data only:** `DATABASE_URL='<neon string>' npm run seed:demo -- --reset`.
- **Code and migrations:** `docs/ROLLBACK.md`.
