# INTENTS: Autonomous demo profiles (AUTOPILOT)

Status: **built 2026-11-01 for the closed beta.** Owner decisions: a fixed pool of autonomous profiles (not one per tester session); a tick on the tester's own requests plus the daily cron; bot chat messages are a later stage; the public-deployment review is pinned (`AUTOPILOT-01`, `REVIEW-PUBLIC-01` item 7 in `CLAUDE.md`).

## What it is

Some of the fictional `demo-*` profiles can now **act**: open an interest to a real tester, and answer an interest a tester sends them (interest back = a match, a dismissal, or silence). This gives every tester an Inbox with badges at all three levels, replies, matches, dismissals and expiries to look at, even when only a handful of real people are in the beta.

It is **not a new product mechanic**. No cost, score, order, expiry or match rule changed.

## Why it follows every normal rule

An autonomous profile has no shortcut. Every action calls the same code a person uses:

| Action | Goes through | So it is bound by |
|---|---|---|
| Opens an interest | `allocateInterest` | 10 tokens a day, hard UTC reset, no rollover, daily spend cap 10 even after refunds, costs 1 / 3 / 5, one pending interest per sender→recipient (a second is `409`, nothing spent), `incoming_interest_exists`, `pair_unavailable` after a dismissal, one match per pair ever |
| Answers with an interest back | `reciprocateInterest` | The same spend and the same single transaction: spend, interest, match and events together or not at all |
| Dismisses | the same `update … where status = 'pending'` and `interest_dismissed` event as a person | No refund on dismiss; the pair is hidden both ways |
| Expiry | `expireDue` | 7 days, the sender's original cost refunded once, `daily_spend` unchanged |

Who it may act on is limited to what a person would see:

- **Opening:** the tester must be in the profile's own Discover list (`discoverRows` plus the intent window and the both-ways "Show me" check): age window and distance both ways, photo and city, not blocked, not reported, not passed, no match, no dismissal either way, no interest already pending either way.
- **Answering:** only interests the profile would see in its own Inbox (`inboxRows` plus the intent window). A blocked sender gets no answer.
- It never acts on `demo-*` or `sample-*` profiles, only on real testers.

What the autopilot itself adds is only the *decision*, and only with these limits:

- **Deterministic.** Each decision is a hash of (profile, other person, purpose). Running the tick ten times, or two at once, gives the same result and never doubles an action. Concurrent duplicates are also stopped by the database (`interests_one_pending`, the claim `update … returning`).
- **One opening per pair, ever.** It never opens again after its interest was answered, dismissed or expired.
- **At most 3** pending opening interests from autonomous profiles per tester (`MAX_OPEN_PER_TESTER`), and at most 6 actions per tick.
- **Allowance first.** It reads its own balance and daily spend before acting. If the wanted level is too dear it drops to a cheaper one it can pay for; if none fits it does nothing and writes nothing (no `interest_rejected` row on every page load).
- **Delay.** It waits a per-persona number of minutes: from when the tester joined (opening) or from when the interest arrived (answering).

## Behaviour (personas)

Defined in `seed/demo.config.json` under `personas`, assigned per profile with `"autopilot": "<persona>"`, validated by `seed-demo-lib.mjs`, and stored on `profiles.autopilot` (migration `0022_autopilot.sql`; only `is_sample` rows may carry it). To change behaviour, edit the config and re-run `npm run seed:demo`.

| Persona | Opens | Level weights (std/high/strong) | Reply: interest back / dismiss / silence | Delay |
|---|---|---|---|---|
| `keen` | 80% | 2 / 4 / 4 | 80% / 10% / 10% | 2–10 min |
| `steady` | 50% | 6 / 3 / 1 | 60% / 20% / 20% | 5–30 min |
| `selective` | 20% | 3 / 4 / 3 | 40% / 40% / 20% | 10–60 min |
| `responder` | never | 4 / 4 / 2 | 70% / 10% / 20% | 1–5 min |
| `slow` | 40% | 5 / 3 / 2 | 50% / 20% / 30% | 3–12 hours |
| `ghost` | 50% | 3 / 4 / 3 | never answers (its interest expires) | 5–20 min |
| `picky` | never | 5 / 3 / 2 | 20% / 70% / 10% | 5–40 min |
| `balanced` | 80% | 2 / 4 / 4 | 33% / 33% / 34% | 5–60 min |

**All 40 demo profiles are autonomous and use `balanced`** (owner decision 2026-11-03). The other personas stay defined but unused, so you can switch back by editing the config. The numbers exist to **exercise the whole flow** (every badge, a reply, a dismissal, a long wait, an expiry refund). They are **not** evidence about what people want, and nothing here may be tuned from beta analytics (`CLAUDE.md`: "Don't optimise on the first analytics").

## When it runs

- **On the tester's own requests:** `getMe` (app load) and `listInbox`, for that tester only, at most once per 20 seconds per server. Best effort: a failure is logged and never slows or breaks the page.
- **Daily cron:** `/api/cron/expire` (03:00 UTC) runs a sweep over testers after expiry and the retention purge, so slow replies land for people who have not opened the app. The response includes `autopilot: { opened, matched, dismissed }`.
- **Only on a testing build:** `DEMO_MODE=true`, or production with `DEMO_AUTOPILOT=on` (owner decision 2026-11-26; the AI-photo `sim-*` / `sample-*` profiles can be bots too, see `docs/demo/sim-packs/autopilot-photo-profiles.sql`). `DEMO_AUTOPILOT=off` switches it off without touching data or code (profiles keep their stored behaviour and simply do nothing).

First use on an existing tester base: each tester can receive up to 3 opening interests at their next load (their joined time is long past).

## What it does to the analytics

Everything an autonomous profile does is written under its `demo-*` account, so the existing test-data separation applies unchanged:

- Events it writes (`tokens_spent`, `interest_sent`, `interest_received`, `interest_expired`, `tokens_refunded`, `match_created`) are synthetic (`isSyntheticEvent`) and sit in the labelled test-data panel and the CSV `synthetic` column.
- What a tester does in response (open, reply, dismiss) is the tester's own action. Funnels already count **real tester → real tester** separately from **tester → demo profile**, so a tester answering a bot appears in the labelled demo funnel, and matches with a bot are not counted as tester matches (`match_created` needs two real accounts).
- The tester→demo funnel is no longer "passive, expected to stay pending". Read it as plumbing, not preference: a bot's reply is a hash, not a person.
- A tester's profile views and interests sent are still real discovery behaviour. Bot opens add to the tester's Inbox lists (`inbox_displayed`); those interests are never in the real-tester funnel (their sender is not a real account).

`MEASUREMENT_SPEC.md` and `EVENTS.md` carry a short note pointing here.

## Known limits (deliberately left as they are)

- **A match with a bot is silent.** The profile never writes. The chat shows an empty conversation. Bot messages are a **later stage** (needs canned text, retention handling for messages, and a decision on how obviously fictional they are).
- **A matched bot cannot be told apart in the product.** Testers know it is a test build (DEV MODE banner); whether and how a tester is told that some profiles are scripted is a public-deployment question (`AUTOPILOT-01`).
- The dismissal rule is unchanged: a bot that dismisses hides the pair both ways and the sender is not told.
- The persona numbers are not a model of real behaviour.

## Undo

`DEMO_AUTOPILOT=off` (instant, no deploy of code). Or remove behaviour from the data: delete `"autopilot"` from profiles in the config and re-run `npm run seed:demo`. The migration is additive; its undo SQL is in `ROLLBACK.md`.

## Files

`src/lib/intents-autopilot.ts` (decisions and the tick), `migrations/0022_autopilot.sql`, `seed/demo.config.json` (personas and profiles), `scripts/seed-demo-lib.mjs` (validation and seeding), the wiring in `src/lib/intents.functions.ts` (`getMe`, `listInbox`) and `src/routes/api/cron/expire.ts`, tests `scripts/autopilot.test.mjs`.
