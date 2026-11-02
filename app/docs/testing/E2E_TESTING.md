# INTENTS automated end-to-end testing (Phase 1)

A repeatable suite that drives the real app in a real browser with two or more people at a time, then checks that **what people did, what the screen showed, what the backend answered, what the database holds and what analytics recorded** all agree. It tests the existing rules; it never changes them.

```bash
cd app
npm run test:e2e
```

That one command builds the app, starts it against a throwaway database, runs everything and writes **`e2e/.out/REPORT.md`**. Exit code 0 means nothing failed.

## What you need

| Need | Notes |
|---|---|
| `npm ci` | Installs `@playwright/test` (same version as the older `playwright` dependency). |
| Chromium | `npx playwright install chromium`. On a machine with an older Chromium already installed (for example the cloud sandbox's `/opt/pw-browsers`), the suite finds and uses it; set `E2E_CHROMIUM_PATH` to force one. |
| Postgres | Either set `E2E_DATABASE_URL`, or let the suite start a throwaway local cluster from the Postgres binaries on the machine (`e2e/tools/local-pg.sh`, port 54329, data in `/tmp/intents-e2e-pg`). Stop it with `npm run test:e2e:pg -- stop`. |

## Safety: it cannot touch real data

- The database must be **local** and its name must contain **`e2e_test`**. Anything else stops the run before it connects (`assertSafeDatabaseUrl`, `e2e/lib/config.mjs`).
- It reads only `E2E_DATABASE_URL` (or `TEST_DATABASE_URL`). It never reads `DATABASE_URL`, so a production or demo URL in your shell is ignored.
- The app under test is started with an environment built from scratch (`serverEnv`), pointing only at that database.
- The database's `public` schema is wiped and rebuilt (migrations, then the demo seed) at the start of every run. Nothing else is deleted anywhere. Existing analytics history in other databases is never read or written.
- Test people use `e2e-NN@example.test`, the owner is `e2e-owner@example.test`, and `e2e-outsider@example.test` is deliberately *not* allowed. Nothing is a real person. Test data stays in the test database, apart from genuine demo activity.
- No deployment or hosting setting is touched. The production build is written to `app/.vercel/` (ignored by git) like any `npm run build`.

## Options

```bash
npm run test:e2e -- --project browser        # one of: backend, api, mechanics, browser, audit
npm run test:e2e -- --grep "allocation"       # tests whose title contains the text
npm run test:e2e -- --headed                  # watch the browser
npm run test:e2e -- --dev                     # Vite dev server instead of the production build
npm run test:e2e -- --reuse-db --project audit  # keep the last run's data (for working on the audit)
npm run test:e2e -- --keep-server             # leave the app running afterwards (port 8091)
npm run typecheck:e2e                         # type-check the test code
```

The suite runs against the **production build** by default, because that is what testers get. The dev server differs in two ways that matter to analytics: React runs effects twice (so client events such as `screen_viewed` are written twice), and sign-up and sign-in are not rate limited. Use `--dev` only to debug.

## What runs

Five Playwright projects, in this order (`audit` last, over everything the others left behind):

| Project | Stage | What it checks |
|---|---|---|
| `backend` | 2, 4 | The allocation code on the real database with the clock under the test's control: cost at each level, atomic spend and its three events, the 10-token daily cap (also after refunds), the hard UTC reset and no rollover, one pending interest per pair under parallel calls, parallel sends never overspend, 7-day expiry and exactly-once refund (also under parallel runs), refused sends, reciprocate in one transaction, and the database constraints (`matches_one_per_pair`, `interests_level_cost_check`). |
| `api` | 2, 3 | `/api/v1/interests` over HTTP: signed-out 401, strict body validation, a client-chosen sender refused, locked costs and running balance in the answer, 409s for repeat, incoming, matched and unmatched pairs, 429 at the cap, and what analytics records for REST sends. |
| `mechanics` | 4 | Discover orders by compatibility only (spending never moves anyone); Inbox order is compatibility plus the +0/+5/+7 boost, then newest; recipients see a badge only and never cost, balance or a score; a recipient's control (no response, no match, no refund, no notice); tie-breaks (docs/14); notification immediacy (skipped, see below). |
| `browser` | 2, 3 | Journeys in a real browser: sign-up, notice, onboarding, sign-out, sign-in, wrong password, a refused email; Discover list, order and view events checked against an independent oracle (`e2e/lib/oracle.ts`); "Who you see" changes and their events; allocation at every level with the five-way comparison; the cap refusal; interest received, opened, answered with interest back, match, conversation, unmatch; dismiss; the recipient's Dismissed list (struck through, no actions, kept after a reload, nothing for the sender, gone after a block); no response then expiry and refund; a whole session; two devices. |
| `browser` (autopilot) | 2, 3, 4 | `browser/06-autopilot.spec.ts`: autonomous demo profiles (`docs/demo/AUTOPILOT.md`) through the whole stack, see below. |
| `audit` | 3 | Every row and event in the database afterwards: balances and daily spend in range, one pending interest and one match per pair, one `tokens_spent` / `interest_sent` / `interest_received` per real interest with matching values and balance arithmetic, refunds exactly once and only for expired interests, one `match_created` per match, no duplicate one-off events, subject and account type on every event, session attribution against the sign-in registry, order and timestamps, nothing personal in analytics, and the owner's dashboard export equal to the same figures counted from the database. |

### Autonomous demo profiles

A bot's behaviour is data (`profiles.autopilot`), so each journey gives one demo profile exactly the behaviour it needs (initiate, level, answer match / dismiss / silence, no delay), switches every other bot off for the duration and restores them afterwards (`e2e/lib/autopilot.ts`). The trigger is the daily sweep (`/api/cron/expire`, the documented path); one journey instead waits out the 20 second throttle and lets the tester's own Inbox request trigger it. The journeys check that a bot:

- opens to a real tester at the locked cost, once (repeated and parallel sweeps change nothing), and the tester sees a badge only, pays nothing and loses nothing;
- answers a tester's interest with an interest back (a real match through the normal spend-and-match code, a silent chat that stays silent, tester events and balances unchanged), a dismissal (no refund, hidden both ways, not told, 409 `pair_unavailable`) or silence (pending, then expiry with one refund);
- has its own interest expire and refunded once, never opens to the same tester twice, and with no allowance does nothing and writes no refusal rows;
- is set apart in analytics: the owner's CSV export marks what a bot does (spend, interest sent and received from it, the match, messages in its match, the seeded sample-sam interest) as test data, and what a tester does stays real.

The audit then checks every bot interest in the database (one `tokens_spent` / `interest_sent` / `interest_received` each, cost, balance arithmetic, daily cap), the bot limits (real testers only, one opening per pair, at most 3 pending openings per tester, a bot never writes a message), the export's test-data flags across the whole run, and that bots never count in the tester-to-tester dashboard figures (default view).

### The five-way comparison

For every send (`e2e/lib/checks.ts`, `verifySend`) the suite compares: **1** what the person tapped, **2** the balance and cards on screen, **3** the answer the server function gave (read from the browser's network traffic), **4** the stored `interests` and `token_accounts` rows, and **5** the events: exactly one of each expected event, the right values, the right session and account type, the right order, and believable timestamps. Failed and repeated actions are checked the other way round: they must leave one rejection and no spend.

## Reading the report

`e2e/.out/REPORT.md` (and `results.json` for tools) has: total, passed, failed, skipped and flaky counts, per project; **Critical defects** and **Non-critical defects**, each with the test, what was expected, what actually happened, screenshot and trace paths, and a recommended correction; **Analytics accuracy issues**; **Database consistency issues**; **Observations**; **Skipped tests** with reasons; and a table of every test.

- A **failure** is an expectation that was not met. Fix it, or decide it is intended and change the test with the owner's agreement.
- An **observation** is something true and worth knowing that is not a rule being broken (for example `match_created` has no user id). It never fails the run.
- **Severity:** a failed test about tokens, costs, balances, the cap, refunds, expiry, matches, dismissals, badges, privacy, sign-in or attribution is *critical*; ordering details and similar are *non-critical*. The rules are in `e2e/report/generate.mjs`.

## Investigating a failure

1. Open the report entry. It names the test file and line.
2. Replay the browser: `npx playwright show-trace e2e/.out/artifacts/<test folder>/trace.zip` (every network call, DOM snapshot and screenshot). The `test-failed-N.png` files show the screen at the failure (one per person in a two-person test).
3. Re-run only that test: `npm run test:e2e -- --grep "part of the title"`; add `--headed` to watch.
4. Look at the server: `e2e/.out/server.log`.
5. Look at the data. With `--keep-server` and `--reuse-db` the database stays: `psql postgres://e2e@127.0.0.1:54329/intents_e2e_test`. Useful queries:
   ```sql
   select seq, name, user_id, session_id, props from events order by seq desc limit 30;
   select * from interests order by created_at desc limit 10;
   select * from token_accounts where user_id = '...';
   ```
6. Decide whether the app or the test is wrong. The expected values come from the locked rules (`e2e/lib/rules.ts`, written out by hand, not imported from the app, so a mistaken change to the app cannot change the test with it).

## Writing or changing a test

- `e2e/lib/tester.ts`: `Tester.create(browser, { label })` gives a signed-up, onboarded person with a photo in their own browser context. Use two of them for sender and recipient. `tab()` waits for that screen's data (Discover shows "No one new right now" while still loading), `choose(level)` taps a level and returns the server's answer, `calls` is every backend call with its decoded request and answer.
- Wording comes from `src/lib/copy.ts` (`t("key")`), so copy edits do not break tests. The suite adds no test ids to the app.
- Wait for React before clicking (`tester.hydrated(locator)`): the page can be visible before its handlers are attached.
- Use `observe("analytics" | "database" | "ui", "...")` for facts worth reporting that are not failures.
- Time: expiry and the day reset are tested by calling the allocation code with an explicit `now`, or by backdating rows in the **test** database. Never by waiting.

## Known limits

- **Notification immediacy** is skipped as not applicable: the application has no notification mechanism (no push, email or in-app alert when an interest arrives; the only mail is account verification and password reset). Add a test when one is built.
- Email verification is off in the test environment (no mail provider), as on a local `dev:auth` run. Grok sign-in is not tested.
- One worker, one viewport (390 x 844, phone). Real devices, other browsers and load are out of scope for Phase 1.
- Production builds rate-limit sign-up and sign-in per client address. Each test person is given its own `x-forwarded-for` address to stand for a separate connection; the rate limit itself is not tested.
- The suite cannot see events lost to a crash between a change and its best-effort event (`track()`); it checks what was written.
