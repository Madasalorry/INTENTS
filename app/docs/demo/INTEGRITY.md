# Backend integrity (testing phase, Prompt 4)

No product rule changed: costs, badges, the daily cap, the 7-day expiry and its single refund, "one pending interest per pair" and "one match per pair, ever" are as before. This only decides **when a change becomes permanent**, so the records testers produce can be trusted.

## What is now all-or-nothing

| Operation | Before | Now |
|---|---|---|
| **Expiry** (`expireDue`, `intents-allocate.ts`) | Status flipped to `expired`, then refund, then two events, as separate statements. A failure in between left an interest that read "expired" with **no refund, and nothing retried it** (it was no longer `pending`). The balance "before" was a separate read. | One transaction per batch: the status change, every refund and both events per interest commit together or not at all. A failure rolls everything back, the interests stay `pending`, and the next call (any list/send path, or the 03:00 UTC cron) tries again. The refund is `balance + cost` in the database and the "before" value comes from that same statement. Concurrent runs are safe: a row is claimed by one caller and the others find it expired. Nothing due costs no transaction. |
| **Reciprocate** (`reciprocateInterest`, `intents-reciprocate.ts`) | Spend + new interest (one transaction), then closing the incoming interest, then creating the match, then events, each separate. A failure part-way left **tokens spent, two opposite pending interests and no match**. A double tap could charge twice and return the existing match. | One transaction: the spend, the reply interest, closing the incoming interest, the match and `interest_reciprocated` / `match_created`. If the incoming interest was dismissed, blocked, expired or answered since it was read (`409 interest_not_pending`), or the pair already has a match (`409 already_matched`), **everything is undone and nothing is charged**. |

`expireDue` now needs a database handle that can open a transaction (not a bare query function), so the old non-atomic form cannot be used by accident. The server function `reciprocate` is a thin wrapper.

**Behaviour change to know about:** a second, simultaneous Reciprocate used to return the existing match (after charging); it now returns `409` and charges nothing. The app already ignores a refused second tap.

**Defensive detail:** expiry only claims an interest whose sender has a token account, so a refund can never be skipped. Every real sender has one.

## Checking the records agree

`src/lib/intents-integrity.ts` (`integrityProblems`) is read-only and lists the ids behind any state that should be impossible if every operation is all-or-nothing:

- a balance below 0, or daily spend below 0 or above 10;
- an interest without exactly one `tokens_spent` (same cost) or one `interest_sent` event (the seeded `seed-*` interest is exempt: it cost nobody anything);
- an `expired` interest without exactly one `tokens_refunded`, or a refund for one that is not expired;
- pending interests in both directions (the half-finished reply);
- a `matched` interest with no match, a match without an interest each way, or a match without exactly one `match_created`.

The tests run it after every scenario. It is ready to feed the dashboard's data-quality warnings (Prompt 5).

## Tests (`scripts/integrity-atomicity.test.mjs`, 15)

Failure injection (a database trigger raises part-way through): expiry fails while refunding, expiry fails while writing the refund event, reciprocate fails creating the match, reciprocate fails writing the match event. Each leaves **no** spend, status change, match or event, and a retry works exactly once. Races: the incoming interest dismissed in between, a match appearing in between. Real Postgres (`TEST_DATABASE_URL`): 5 simultaneous reciprocates → one match, one charge; 8 simultaneous identical sends → one interest, one charge; 8 simultaneous expiries → each interest refunded once; six strong interests at once → only two fit in a day, balance 0, daily spend 10. Plus the ordinary refusals (unknown level, not the recipient, no balance, daily cap), the before/after chain across several refunds, and the integrity checks catching a planted example of each problem.

As a check on the tests themselves, three deliberate breaks (expiry without a transaction, no "still pending" guard, no "one match per pair" guard) were each caught by the matching test and by no other.

## Already covered elsewhere

Duplicate events (`recordOnce` is atomic, `docs/demo/EVENTS.md`); a reset keeps all events and never touches `events` (`seed-demo.test.mjs`); only the owner can open the dashboard and CSV (`allowlist.test.ts`, `ownerAllowed`); the demo/sample/real separation (`account_type`, `synthetic`).

## Deferred (separate decision)

Retention, deletion and privacy: how long messages, reports, photos, sessions and events are kept; account deletion; consent wording; access to the copies of message text kept for moderation. Pinned as RETENTION-01 in `CLAUDE.md`.
