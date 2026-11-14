# Open testing deployment (`OPEN_TESTING_MODE`)

A second, separate deployment where anyone with the link can sign up and sign in, no allowlist,
no email confirmation needed. It exists so the owner can test things like the swipe gesture or
playground work without fighting `DEMO_ALLOWED_EMAIL`, and so other people can be sent a link
without being added to it by hand.

**This must never point at the real demo's database.** Setting `OPEN_TESTING_MODE=true` removes
the only thing standing between "anyone with the link" and the account data in that database. The
real demo's testers (your friends on `DEMO_ALLOWED_EMAIL`) did not agree to that.

## How it works

- `OPEN_TESTING_MODE=true` makes `emailAllowed` (`src/lib/auth/allowlist.ts`) let any email sign
  up or sign in, skipping `DEMO_ALLOWED_EMAIL` entirely. Checked on the server, same two places as
  the normal allowlist (`requireUserId` and the sign-up/sign-in route), so there is no second path
  that forgets it.
- Off by default. Leaving it unset, or anything other than exactly `true`, behaves exactly as
  before — the real demo's access rules are untouched.
- Owner-only pages (`/admin/analytics`, the CSV export) are **not** affected: `requireOwner` still
  checks `DEMO_OWNER_EMAIL` as normal. Open testing means anyone can get an account, not that
  anyone is the owner.
- Email verification is already skipped automatically whenever no mail provider is configured
  (`RESEND_API_KEY` / `MAIL_FROM` unset) — true on a fresh deployment by default, so signup is
  instant with no extra flag needed for that part.

## Setting it up (owner, one-time, outside this repo)

This needs a Vercel project and a Neon database that Claude Code does not have standing access to
create on your behalf. Do this once:

1. **New Neon database.** In the Neon console, either a new project, or a new database inside the
   existing project (Neon lets you run several databases on one Postgres instance — ask for
   "Create database" in the console, or from `psql`: `CREATE DATABASE intents_open;`). Either way,
   it must start **empty**: never branch or copy from the production database, which would carry
   real testers' data into an unauthenticated environment.
2. **Migrate and seed it:**
   ```bash
   DATABASE_URL='<the new database's connection string>' npm run db:migrate
   DATABASE_URL='<the new database's connection string>' npm run seed:demo
   ```
   This loads the 40 sample profiles only — no real people.
3. **New Vercel project**, pointing at this same repository and branch (`main`, or whichever you
   deploy). In its own environment variables (separate from the real demo's project):
   - `DATABASE_URL` = the new database's connection string
   - `VITE_AUTH_ENABLED=true`
   - `DEMO_MODE=true`
   - `OPEN_TESTING_MODE=true`
   - leave `DEMO_ALLOWED_EMAIL` and `DEMO_OWNER_EMAIL` unset, or set your own email as owner if you
     want `/admin/analytics` there too
4. Deploy. Anyone with the new project's URL can sign up with any email and no confirmation step.

## Resetting it

Re-run `npm run seed:demo -- --reset` against the open-testing database whenever you want a clean
slate. It is a separate database, so this can never touch the real demo.
