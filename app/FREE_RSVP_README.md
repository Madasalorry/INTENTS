# Free_RSVP (experimental branch)

**Not for production.** This branch is an experiment. It changes a locked rule (a reply used to cost tokens), on this branch only. Do not merge without an explicit product decision.

## The mechanic
- The sender still spends tokens to send an interest (1 / 3 / 5). `allocateInterest` is unchanged.
- The recipient still sees the sender's tier badge in the Inbox (colour ring and the badge word).
- The Inbox card and the profile opened from the Inbox now show a free **Accept** button instead of "Express interest back".
- Accepting spends nothing, creates no reply interest, and does not touch `token_accounts`. It marks the incoming interest `matched` and creates the match in one transaction (`acceptInterest` in `src/lib/intents-reciprocate.ts`, server function `acceptFree`).
- Both people's level on the match is the level the sender chose (so the Chat card shows each person that level).
- Unchanged: Discover and Inbox ranking and filters, one pending interest per pair, one match per pair ever, block/report/dismiss rules, expiry and refund, the paid `reciprocate` function (still present, now unused by the UI and by the autopilot bots, which accept for free too).
- Events: `interest_reciprocated` (with `reciprocal_cost: 0`, `free_rsvp: true`) and `match_created` (`free_rsvp: true`).

## Test it locally
```bash
cd app
npm run typecheck
node --experimental-strip-types --test scripts/free-rsvp.test.mjs
```
The tests run in memory (PGlite): sender charged, accept free, match created, no double accept, block refuses.

## Test it on the Vercel instance
Use two allowed demo accounts (A and B) on the Vercel project built from `Free_RSVP`.
1. Sign in as A, note the balance in the header, open Discover, send B an interest (try High). A's balance drops by 3.
2. Sign in as B. Open Inbox: A's card shows the tier badge. B's balance is unchanged at 10 and stays so.
3. Press **Accept**. B's balance does not change. A match appears in Chat for both.
4. Sign in as A: balance still reduced by the send only. Open the chat and send a message.
5. Check: a second interest A to B returns 409; dismiss, block, and Discover still behave as before.

## Vercel and Neon set-up (owner does the Vercel part)
- Neon: branch `free-rsvp` of the `INTENTS_PG` project (copy of production, expires 2026-12-03). Use only its connection string here. Never put the production connection string in this Vercel project.
- Vercel: new project from the `Free_RSVP` branch. Copy production env vars, then set `DATABASE_URL` (and any other DB variable production uses) to the `free-rsvp` branch, keep `DEMO_ALLOWED_EMAIL` to testers only, and set `DEMO_AUTOPILOT=off`. Run `npm run db:migrate` at build, as production does (already in `npm run build`).
- The Neon branch is a copy of production data, including real tester accounts: keep its URL private and delete the branch when done.

## Known quirk
The accepter's Chat card shows `You · <the sender's level>` (Low/Medium/High), a level they did not choose or pay for. Accepted for the experiment; not changed.
