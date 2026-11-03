# INTENTS — Phase 2 app (AI Handover Package)

**Project**: INTENTS — scarcity-based dating MVP  
**Repo folder**: `app/` (renamed from `INTENTS PHASE 2/` on 2026-10-29)  
**Status**: Epic 1 integrity + Epic 2 Phase 1 (A–E) implemented and behaviourally tested. Full frontend + backend rules live in this tree.  
**Audience**: Any AI agent or human continuing the work. Do **not** invent product rules. Locked docs win.

---

## What this is

INTENTS is a dating product where **intent is a signal, never an entitlement**.

- Users get a hard daily token allowance (10).
- Sending interest costs 1 / 3 / 5 tokens depending on level.
- Recipient sees only a badge (“Interested” / “Highly interested” / “Strong interest”), never the cost or remaining balance.
- Discover is sorted by compatibility only. Inbox gets a boost by level.
- Match is mutual only. No refunds on match, dismiss, block, report, or unmatch.
- Expiry (7 days) refunds the original cost once; `daily_spend` is unchanged.

This folder contains the complete source needed for another model to pick up, understand the locked rules, and continue without breaking economics or safety invariants.

---

## Older files (`../archive/`)

Sprint-1 backend files, quick-start docs and earlier handover zips now live in `archive/` at the repo root. The Mechanics & Economy Workbook and QA findings moved to Google Drive (links in `archive/docs/README.md`).

**These are historical.** Do not treat them as current product rules. The locked rules live in this folder (`docs/`, `AGENT.md`, and the `src/lib/intents-*.ts` files). The workbook and early quick-starts are useful for decision provenance, but later Gate decisions override them.

Prefer this `app/` tree for any new work or AI handover.

---

## Read order (mandatory)

1. This `README.md`
2. `AGENT.md` (next-step guidance + hard constraints)
3. `docs/07_GATE_Noddy_Allowance_Levels.md` — token economics
4. `docs/14_SCORE_LOGIC.md` — compatibility & intent overlap
5. `docs/13_MATCH_LOGIC.md`
6. `docs/12_COPY_RULES.md`
7. `docs/09_EVENT_ANALYTICS_SCHEMA.md`
8. `docs/11_MVP_FEATURE_CHECKLIST.md`
9. `docs/EPIC2_NOTES.md` — carry-forward notes from QA
10. `TOKEN_ECONOMICS.md` (short summary)

---

> **Do not optimise the product from the first set of analytics.** Early beta data is a small, noisy sample. Collect and report it, but don't change scoring, costs, ordering, copy or rules because of it. Revisit after 2-4 weeks of beta data (DISC-01, D4 and D5 in `../CLAUDE.md`); any change to a locked rule needs an explicit product decision.

## Locked rules (do not change without explicit product decision)

| Rule | Value |
|------|--------|
| Daily allowance | 10 tokens. Hard reset. No rollover. |
| Daily spend cap | 10 (even after refunds) |
| Levels / costs | Standard 1 · High 3 · Strong 5 |
| Badges | Interested · Highly interested · Strong interest |
| One interest per profile | Until expiry. Second attempt → 409, no spend |
| Discover | Compatibility only. Closed until viewer has ≥1 photo |
| Inbox | Compatibility, then boost (+0 / +5 / +7), then newest |
| Profile intents | relationship, dating, drinks, not_sure, explore, nsa |
| Intent overlap | Same +20, neighbor +14, two steps +7, Working it out +10 |
| Deal-breaker | Off by default. If set, keeps that intent + neighbors (both ways) |
| Match | Mutual only. Any level mix. Tokens stay spent. |
| Expiry | 7 days. Refund original cost once. `daily_spend` unchanged |
| Recipient payload | Badge only. Never cost, balance, or score |
| Block / report / flag | No notice to the other person. No refund. |

---

## Tech stack & dependencies

### Runtime
- **Frontend / full-stack**: TanStack Start + React 19 + Vite 8
- **Styling**: Tailwind CSS 4 + Radix UI primitives
- **Auth**: `better-auth` (~1.6.30)
- **Validation**: Zod 4
- **State**: Zustand + TanStack Query

### Database
- **Default / local**: `@electric-sql/pglite` (embedded Postgres in WASM) — zero-config
- **Production / configured**: Postgres via `DATABASE_URL` (Neon or any Postgres).  
  Code path: `src/lib/db.ts` — automatically switches on presence of `DATABASE_URL`.
- **ORM / query**: Minimal custom SQL surface + Kysely types where used. Migrations are raw SQL under `migrations/`.
- **Migration runner**: `scripts/migrate.mjs` (script-only; do not run ad-hoc SQL)

### Key external / service dependencies
- **None required for local run**.  
  - No third-party dating APIs.  
  - No payment processors (paid packs are explicitly out of scope).  
  - Photos are stored in Postgres (`photo_files`, migration 0014) and served from `/photos/<id>.<ext>`. This is a temporary MVP setup; see "Photo storage" below.  
  - Analytics events are emit-only (schema locked in `docs/09_EVENT_ANALYTICS_SCHEMA.md`); no external analytics SaaS wired.
- **Optional**: Set `DATABASE_URL` for real Postgres. Auth can be configured further via better-auth env vars if needed.

### Notable packages (from `package.json`)
- `@tanstack/react-start`, `@tanstack/react-router`, `@tanstack/react-query`
- `better-auth`, `jose`
- `@electric-sql/pglite`, `pg`, `kysely`
- `zod`, `react-hook-form`
- Full Radix set + `lucide-react`, `tailwindcss`, `recharts`, etc.

See `package.json` for exact versions. Run `npm install` then `npm run dev`.

---

## Layout

```
app/
├── README.md                 ← this file
├── AGENT.md                  ← agent next steps + hard constraints
├── AGENTS.md                 ← longer agent notes
├── TOKEN_ECONOMICS.md
├── package.json              ← no lockfile committed yet
├── docs/                     ← locked product rules (do not edit lightly)
├── migrations/               ← SQL schema (0001–0013 + auth)
├── scripts/                  ← migrate + many verify-*.mjs rule checkers
├── src/
│   ├── lib/                  ← core business rules
│   │   ├── intents-allocate.ts   ← tokens, badges, boosts, spend, expiry
│   │   ├── intents-score.ts      ← compatibility (internal only)
│   │   ├── intents-profile.ts    ← intent labels + neighbor windows
│   │   ├── intents.functions.ts  ← server functions UI calls
│   │   └── db.ts                 ← PGLite vs Neon switch
│   └── routes/               ← Discover, Inbox, Chat, You, API routes
├── public/                   ← static + uploads (photos)
└── server/                   ← middleware (PWA etc.)
```

---

## How to run

```bash
cd app
npm install
npm run dev
```

Open `http://localhost:8080/`.

**`npm run dev` always starts in dev-user mode** (`VITE_AUTH_ENABLED=false`): there is no login, and everyone is the built-in "Dev User" on the embedded PGLite database. This is deliberate. The app's sign-in buttons (Google and X) go through Grok's sign-in service, which only works for apps hosted on Grok and refuses `localhost` ("Invalid redirect URI").

- **Safety:** dev-user mode refuses to start if `DATABASE_URL` is set (`verify.server.ts`), so it can't touch a real database. Unset `DATABASE_URL` to use it.
- **One user only:** fine for checking screens and layout. You can't test two-person flows such as matching until a real local sign-in exists (see the pinned item in `CLAUDE.md`).
- **`npm run dev:auth`** starts with sign-in on, as before. `npm run check:auth` compares the dev server with the build, so run it against `dev:auth`; with `dev`, it reports the intended difference.
- **Deploying the demo:** `docs/demo/DEPLOYMENT.md` (steps, not yet run), with the settings listed in `.env.example`. State of the demo and open issues: `docs/demo/HANDOVER.md`.
- **Owner analytics.** Signed in as the owner, open `/admin/analytics` for the dashboard (filters, sample-size labels, observed vs calculated figures), `/admin/analytics.csv` for the events and `/admin/metrics.csv` for the figures behind the screen. Layout and definitions: `docs/demo/DASHBOARD_SPEC.md`, `docs/demo/EVENTS.md`.
- **Owner-only demo (Stage C3).** Email and password sign-in is on (`src/lib/auth/email-password.ts`). On a Postgres database, run:

  ```bash
  DATABASE_URL=postgres://… DEMO_MODE=true DEMO_ALLOWED_EMAIL=you@example.com BETTER_AUTH_SECRET=<random 32+ characters> npm run dev:auth
  ```

  Then create your account at `/login`. Any other email is refused at sign-up and sign-in (403), and the server refuses any other session on every call. With `DEMO_MODE=true` and no `DEMO_ALLOWED_EMAIL`, no one can sign in. The Grok buttons show only when `GROK_AUTH_CLIENT_ID` and `GROK_AUTH_CLIENT_SECRET` are set. Keep the values in your shell or the host's settings, never in the repository.
  The dashboard and CSV are for the owner only: `DEMO_OWNER_EMAIL` (several allowed testers need it; with one allowed email it defaults to that email).
- **Deployed builds are unaffected:** `npm run build` doesn't use the dev script, and Vercel sets the sign-in flag itself.

### Device preview

With the app running, open **http://localhost:8080/devices.html**. It shows the live app side by side in three phone frames, at each phone's real screen size (CSS pixels):
- iPhone 15 Pro, 393 × 852;
- Samsung Galaxy S23 Ultra, 384 × 824 (high-end Android, 2023);
- Samsung Galaxy A51, 412 × 914 (mid-range Android, 2019).

The row shrinks to fit the window. Use **Path** to open another page in all three, for example `/login`. The frames share cookies, so signing in once signs in all three. It's a static file in `public/`, and the app code is unchanged.

### Design lab

With the app running, open **http://localhost:8080/design-lab.html**. It's a clickable mock of the main screens (Landing, Discover, Profile, Interest sheet, Inbox), using static sample data only.

- **Left panel:** turn profile modules on or off, reorder them, and edit their text.
- **Display options:** choose one of three options each for compatibility display, badge style and badge position, plus extra factors such as distance, last active or average allocation.
- **Rules panel:** checks every choice against `docs/15_NO_BID_DESIGN_RULES.md` and marks it **Passes**, **Needs decision** or **Breaks rule**.
- **Saving:** choices are kept in your browser. "Copy my choices" gives a short JSON summary you can paste to Claude.

### Photo storage (MVP)

Vercel does not keep files the app writes, so uploads are stored in Postgres:

- **Uploading:** the browser resizes each photo. `savePhotos` stores it with `storePhoto` (`src/lib/intents-photos.ts`) in `photo_files` (migration 0014) and saves the path `/photos/<id>.<ext>` in `profiles.photos`.
- **Serving:** `src/routes/photos/$id.ts` returns the image with a long cache header and `nosniff`. Unknown ids, or a wrong extension, get 404.
- **Limits:** jpeg/png/webp only, at most 135,000 bytes each (enforced by the database), up to 6 per profile. That is about 0.8 MB per full profile.
- **Who can see a photo:** anyone with the link. Ids are random UUIDs, like the old `/uploads` files. Restricting photos to signed-in users is a pre-launch item.
- **Ownership:** a profile can only keep `/photos/` paths it owns, so it cannot reuse someone else's photo. Photos removed from a profile are deleted on save.
- `/uploads/...` paths still work for static files in `public/uploads/` (the sample profiles' `sample.svg`). New uploads no longer write to disk. Photos uploaded locally before this change are not migrated; re-upload them.

### Scheduled expiry

A Vercel Cron job calls `GET /api/cron/expire` daily at 03:00 UTC (`0 3 * * *`). It is declared once, in the Nitro `vercel` options in `vite.config.ts`, because the build writes Vercel's own output (`.vercel/output/config.json`). Do not also add it to `vercel.json`: Vercel fails the build on a duplicated cron. The route runs `runExpiryJob` (`src/lib/intents-cron.ts`). That expires pending interests older than 7 days, refunds each original cost once, and leaves `daily_spend` unchanged.

- **Set `CRON_SECRET`** in the Vercel project's environment variables. Vercel sends it as `Authorization: Bearer …`. With no secret set, the route returns 503; with a wrong one, it returns 401.
- **Why daily:** the Vercel Hobby plan allows cron jobs at most once a day, and anything more frequent fails the deploy. List/send paths still expire interests in between, so a refund can land up to a day late only for users who aren't active. On Vercel Pro you can switch to hourly (`0 * * * *`).
- Overlapping or repeated runs are safe. Each interest is claimed by one `UPDATE … RETURNING`, so it is refunded once.
- To check locally: start with `CRON_SECRET=local-test npm run dev`, then run `curl -H "Authorization: Bearer local-test" http://127.0.0.1:8080/api/cron/expire`.

### Useful checks

```bash
npm run typecheck
npm test   # see note below about TEST_DATABASE_URL
node --experimental-strip-types scripts/verify-intent-overlap.mjs
# ... other scripts/verify-*.mjs check individual rules
```

**End-to-end suite (browser, backend, API and analytics audit):** `npm run test:e2e` runs real two-person journeys against a throwaway local database and writes `e2e/.out/REPORT.md`. It never touches `DATABASE_URL`. How to run it, read it and investigate failures: `docs/testing/E2E_TESTING.md`.

The token, match and migration tests (`scripts/epic2-behaviour.test.mjs`, T1–T9) need a throwaway Postgres whose database name contains `test`. Without it they fail with "TEST_DATABASE_URL is unset":

```bash
npm run db:migrate   # with DATABASE_URL pointing at the test database (T1–T3 expect the tables to exist)
TEST_DATABASE_URL=postgres://user:pass@127.0.0.1:5432/intents_test npm test
```

### Demo profiles (demo Stage C2)

`seed/demo.config.json` holds 40 demo profiles (`demo-1` to `demo-40`, `is_sample = true`) in real towns within 100 km of London. Each has a generated illustrated portrait (`public/uploads/demo-<n>.svg`, `npm run avatars:demo`, see `docs/demo/AVATARS.md`). 14 of them are autonomous: on a testing build (`DEMO_MODE=true`) they open interests to testers and answer theirs, under every normal rule (see `docs/demo/AUTOPILOT.md`; `DEMO_AUTOPILOT=off` switches it off). Load them into a Postgres database after migrating:

```bash
DATABASE_URL=postgres://… npm run seed:demo             # insert or update; safe to re-run
DATABASE_URL=postgres://… npm run seed:demo -- --reset  # delete demo-* rows only; refuses if real testers have rows pointing at them
DATABASE_URL=postgres://… DEMO_MODE=true npm run seed:demo -- --reset --force-real-users  # testing builds only: also removes those rows and gives those testers a fresh 10 tokens, 0 spent
DATABASE_URL=postgres://… npm run account:delete -- someone@example.com        # dry run; add --yes to delete one person on request
DATABASE_URL=postgres://… npm run beta:close -- anonymise-events                   # end of beta: dry run; add --yes --exported after exporting the figures
DATABASE_URL=postgres://… npm run pairs:repair                       # pairs stuck by the old simultaneous-send race: dry run lists them; add -- --yes to match them (both spends stand, nothing refunded)
```

Reset also removes interests, matches, messages, passes, blocks and reports that involve a demo profile, including a real user's interest in one. `events` are append-only and are kept. `npm run dev` uses an in-memory database and is not seeded.

Expect 0 failures and 9 skipped tests. The skipped ones are retired Grok App Builder template tests, marked `skip: "retired: …"` in brand-check, check-auth-invariant, with-app-env, write-atomic and migration-plan. Eight need the `.grok/` folder this export does not include. One expects the template's empty `migrations/` folder. The scripts they test are still used, so only those test cases are skipped. Seven older `verify-*.mjs` scripts were retired to `../archive/retired-scripts/` (see its README). Their expiry, events, OODA and unmatch checks are now in `scripts/rules-behaviour.test.mjs`, which runs on in-memory PGLite and needs no database. It also covers the scheduled expiry job.

---

## What is done (as of Phase 2 sync)

- Auth + onboarding (token-rule ack, age 18+, photo required before Discover)
- Profile (Edit / Preview), up to 6 photos (resized in the browser, stored in Postgres)
- Token allocation with one-interest-per-pair rule (409 on second)
- Discover (compatibility-first), Inbox (compatibility + boost)
- Mutual match, chat (messages only on active match), unmatch
- Hard filters (age, distance, intent deal-breaker, block, dismiss, incomplete)
- Safety: block (hides both ways, no notice, no refund), report, message flag
- Expiry refund path
- Events + OODA metrics (emit-only)
- Intent overlap scoring + deal-breaker neighbor logic
- Epic 2 Phase 1: UTC `day_key`, atomic token deduction in transaction, singleton db, Zod on POST /interests, migrations via script only
- QA follow-up (migration 0013): interest cost must match its level; one match per pair, ever (a new interest to a matched pair returns `409 already_matched`); profile ids checked by shape, not as UUIDs, in view/pass profile. Details in `docs/EPIC2_NOTES.md`.

---

## Known not-done / next tickets (from AGENT.md)

1. Photos: done for MVP, stored in Postgres. Before launch, move them to object storage (e.g. Vercel Blob); only `storePhoto` / `loadPhoto` and the route need to change.
2. ~~Run `expireDue` on a real schedule.~~ Done: daily Vercel Cron (see "Scheduled expiry" below).
3. Leave `events.variant` null until an A/B test is designed. Do not change weights inside the test.
4. Paid packs, stake-gated reveals, and public scores stay out.

---

## Migration notes for another AI

- All product numbers and behaviours are locked in the docs + the `src/lib/intents-*.ts` files. Prefer those over comments.
- Tests live in `scripts/*.test.mjs` and some `src/**/*.test.ts`. Behavioural epic2 tests expect `TEST_DATABASE_URL` containing the string “test”.
- Do not add client-supplied `senderId` on interest POST (Zod enforces this).
- Reciprocate spends tokens; there is no refund on match.
- Compatibility score is internal only — never send it to the client.
- Full source is unpacked in this folder (the old `INTENTS_PHASE_2_source.tar.gz` was removed).

---

## Failures / known issues at sync time

- Photos live in Postgres for the MVP. That is fine for testing, but too heavy for launch.
- Expiry runs daily (03:00 UTC) via Vercel Cron and also on list/send paths. It needs `CRON_SECRET` set in Vercel, or the job returns 503 and does nothing.
- Older Sprint-1 files and zips remain at the repository root (see note above). This folder is the current complete Phase 2 snapshot.
- Binary assets (sample images, icons) are present in `public/` but not critical for rule understanding.

---

**Last sync**: 2026-10-29  
**Source**: Local `INTENTS_REPO` + locked docs from project memory / artifacts.  
**Historical files**: see `../archive/`.
