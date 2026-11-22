# Demo analytics events (Stage D1)

New events added for the owner-only demo (approved in `STAGE_B_PLAN.md` on branch `claude/demo-brief`, Stage D). They use the existing append-only `events` table and `record()` (`src/lib/intents-events.ts`). The MVP catalogue in `docs/09_EVENT_ANALYTICS_SCHEMA.md` is unchanged.

**Privacy:** ids, counts, reasons and field names only. No emails, passwords, session tokens, filter values or message text.

**Duplicate control:** events marked *once* use `recordOnce()`, which skips the insert when an event with the same `props.dedupe_key` exists. The key includes the Better Auth session id (`"dev"` in dev-user mode), so a page refresh doesn't double-count.

| Event | When it fires | Props | Once per |
|---|---|---|---|
| `sign_in` | Email sign-up or sign-in succeeds (`/api/auth/$`) | `user_id`, `method` (`sign_up` / `sign_in`) | each sign-in |
| `sign_in_failed` | Email sign-up or sign-in is refused | `method`, `reason` (`not_allowed` / `bad_credentials` / `status_<n>`); no user id or email | each attempt |
| `session_start` | First `getMe` in a session (app load) | `user_id`, `session_id` | session |
| `profiles_displayed` | Discover returns a list | `user_id`, `session_id`, `count` | session + same list |
| `profiles_filtered_out` | With each new `profiles_displayed` | `user_id`, `session_id`, `photo`, `age`, `distance`, `intent`, `gender`, `other` (counts) | as above |
| `search_criteria_changed` | "Who you see" is saved with a change | `user_id`, `fields` (names only, e.g. `["ageMax","showMe"]`) | each change |
| `profile_viewed` | A profile is opened (`getPerson`) | `user_id`, `profile_id`, `session_id`, optional `position` (1 is first in the list it was opened from) and `list` (`discover` / `inbox`) | session + profile |

## Calculations (for D2's dashboard)

- **Filtered out:** each other profile is counted once, under the first rule that hides it: photo (no photo or city), age (both ways), distance (both ways), intent (deal-breakers), gender ("Show me", both ways). Everything else is `other` (already sent, passed, blocked, reported, dismissed, ended match). `count` + all reasons = every other profile. This is a separate read-only count; Discover's query and order are unchanged. A viewer with no photo gets no Discover list, so no event.
- **Session end:** not an event. Calculated as the last event in a session; a session with no events for 30 minutes counts as ended.
- **Allocation cancelled** (brief): `interest_choice_opened` with no `interest_sent` from the same user to the same profile within 30 minutes.
  - *Changed with Discover browsing (Previous/Next):* `interest_choice_opened` now fires when the user taps a level, just before the send, not when a profile is shown. It no longer counts views, so this metric reads near zero. Use `profile_viewed` for views.
- **Demo data:** demo profiles' events carry `demo-*` user ids. Reset keeps events (F-20), so the dashboard filters them out by user id where needed.
- **Test data (synthetic events):** every new user is given a pending Strong interest from `sample-sam` (id `seed-<user id>`, `saveProfile`). It costs nobody anything and is not a real signal, so it stays as it is but is tagged. An event is synthetic when it touches an interest whose id starts `seed-` (`interest_id` or `original_interest_id`), is by a `sample-*` or `demo-*` account, is a `match_created` with such an account (or `synthetic: true`), or is a message or unmatch in such a match. `isSyntheticEvent` / `splitSynthetic` in `intents-events.ts`. The dashboard and the OODA readout leave synthetic events out and show how many ("Test-data events left out"); the CSV keeps every row and adds a final `synthetic` column. A real tester viewing or sending to a `demo-*` profile is real behaviour and is counted. Token rules are unchanged: the seeded interest expires and refunds as before.
- **`demo_seeded` / `demo_reset`** (system events, no user id): written by `npm run seed:demo` and `-- --reset`. `demo_seeded` has `profiles` and `config_version` (a hash of `seed/demo.config.json`); `demo_reset` has `profiles_removed`, `forced`, `real_user_rows_removed` (counts by table) and `tokens_reset` (`[{ user_id, balance_before, daily_spend_before }]`, forced resets only: each affected tester's account is set to balance 10, daily spend 0; not recorded as `tokens_refunded` or `tokens_granted`). Demo ids such as `demo-3` are re-used, so use these events to tell which version of the demo population an older event belongs to.
- **`reciprocal`:** a reply sent through Reciprocate carries `reciprocal: true` and `original_interest_id` on its `tokens_spent`, `interest_sent` and `interest_received` events. The dashboard still counts non-seed replies as interests sent.

## Dashboard and CSV

**`/admin/analytics`** is the owner dashboard: ten sections (data quality, activity and first run, discovery, engagement by profile, search and filters, INTENTS allocation, compatibility and interest, interests and matches, recipients, friction and errors). The layout, every metric, the filters and the reading rules are in `DASHBOARD_SPEC.md`. In short:

- **Observed vs calculated.** A plain number is a count straight from events. An italic number in a dashed box is calculated (a rate, share or median) and shows what it is made of ("5 of 13"). A percentage appears only from 10 observations (`needs 10` below that), samples are labelled ("very small", "indicative"), every figure shows how many testers are behind it, and under 5 testers it is marked anecdotal. No arrows, colours of judgement or generated conclusions.
- **From events only.** Figures come from the append-only event log and the context snapshots on it, never from live profile rows, and interest outcomes come from events (not the `interests` table). A demo seed or forced reset therefore cannot change an earlier figure; seeds and resets appear as dated markers, and an edited or reseeded profile is a separate row. Code: `src/lib/intents-metrics.ts` (pure), `src/lib/dashboard.server.ts` (loading).
- **Filters** (in the URL, owner-only): UTC dates (default last 14 days; shortcuts "since last seed / reset"), tester (labelled "Tester n (display name)"), test data (off by default), the viewer's relationship preference, INTENTS weight, the other person's age band, distance band, gender, bio, intent match and compatibility band, where it was seen (Discover / Inbox), and demo population version. Events written before migration 0020 have no context: with a context filter on they are skipped and **counted** ("Events skipped for missing context"), never silently dropped.
- **Two funnels, never mixed:** tester → tester (the only one that can resolve) and tester → demo profile (passive, or since 2026-11-01 answered by an autonomous profile, `AUTOPILOT.md`: scripted, so plumbing not preference). Pending means no outcome yet, not ignored. The seeded `sample-sam` interest has its own panel, labelled as a fictional sender.
- **Exports** (owner-only, `no-store`, filters applied through the query string): `/admin/analytics.csv` (events: `id, created_at, name, user_id, subject_id, props, synthetic, seq, session_id, account_type`) and `/admin/metrics.csv` (one row per figure on screen: `section, metric, kind, numerator, denominator, n, value, unit, testers, sample_status, anecdotal, filters, window_from, window_to, generated_at`; a hidden percentage is an empty value). Cells that start with `= + - @` are prefixed with `'`.
- **Access:** `requireOwner()` (`verify.server.ts`) on the server function and both exports: the owner (`DEMO_OWNER_EMAIL`, or the single allowed email) gets the data, an allowed tester gets 403, a signed-out visitor 401. Dev-user mode (`npm run dev`, no database) is allowed.
- **Limits:** the window is computed on request; over 200,000 events only the most recent are loaded and the page says so. Outcomes are as of now, so a window ending in the past still shows what happened to its interests afterwards. "Events from before the new fields" uses the time migration 0020 was applied.

## Daily grant and balance reads

- **`tokens_granted`** is written by `rollDay` (`intents-allocate.ts`), the hard UTC daily reset: on a new UTC day the balance becomes exactly 10 (no rollover, even of a refund surplus above 10; owner decision 2026-11-20, confirmed 2026-11-22) and `daily_spend` returns to 0. The event always has `amount: 10` and `balance_after: 10`; a surplus that is dropped is not recorded separately. It now runs whenever the app reads the balance (`getMe`) or records the choice (`noteChoiceOpened`), as well as before a spend, so the balance shown is the balance that can be spent. One conditional `UPDATE`: concurrent calls grant once, and only the call that changed the day writes the event. Before this, it was written only when someone sent an interest on a new day, so days with no spend had no grant and the screen could show yesterday's balance until the first send. Events before this change have that gap.
- **`interest_choice_opened`** records `balance` and `daily_spend_remaining` for today (after the reset) and is read before the spend: the app waits for it before sending.

## Measurement events (testing phase, migration 0020)

Built from the approved `MEASUREMENT_SPEC.md`. No product rule, score, order or cost changed.

**Columns on every event (migration 0020):** `seq` (exact order: events written in one transaction share a `created_at`, so order by `seq`), `session_id`, `account_type` (`real` / `demo` / `sample`, of the person the event is about: `subject_id`, so the recipient for recipient-side events), `dedupe_key` (unique per event name: "once" events are now one atomic insert). `seq` has gaps (a skipped duplicate still uses a number), but never goes backwards. Old rows have `seq` only; derive the rest (`account_type` from the user id, `session_id` from `props`). Props also carry `release` (short build id) when deployed.

**Displayed, selected, completed.** The levels are always on the profile card and one tap sends. *Displayed* = `profiles_displayed` (list) and `profile_viewed`; *selected* = `interest_choice_opened` (the tap, awaited before the send so its balance is the pre-spend one); *completed* = `tokens_spent` + `interest_sent` (accepted) or `interest_rejected` (refused).

**Context (bands only, owner analytics, never shown to users).** Added to `interest_choice_opened`, `interest_sent`, `profile_passed`, `interest_dismissed`, `interest_opened`, and to each item of the two list events: `viewer_intent`, `candidate_intent`, `intent_relation` (`same` / `one_step` / `two_steps` / `not_sure` / `far`), `candidate_age_band` (18-24, 25-29, 30-34, 35-44, 45+), `distance_band` (<5, 5-15, 15-30, 30-60, 60+ km), `activity_band` (1d, 3d, 7d, older), `compat_band` (**high ≥65, mid 45–64, low <45**; the score itself is never stored), `candidate_gender`, `has_bio`, `prompt_count`, `interest_count`, `photo_count`, `casual_style`, `profile_version` (when the candidate last edited the profile; demo ids such as `demo-3` are re-used). Code: `src/lib/intents-context.ts`.

| Event | When | Props (besides the context above) |
|---|---|---|
| `profiles_displayed` (extended) | A Discover list is shown (once per session per list) | `count`, `viewer_intent`, `items` = `[{ id, position, ...context }]` in list order, capped at 100 |
| `inbox_displayed` | The Inbox list is shown (once per session per list) | `count`, `items` = `[{ interest_id, position, badge, sender_id, synthetic?, ...context }]` |
| `profile_passed` | "Not for me" on a Discover profile | `user_id`, `profile_id`, `position`, `list` |
| `profile_exit` (client) | A profile view ends inside the app | `profile_id`, `dwell_ms` (visible time, max 30 min), `exit` (`interest` / `reciprocate` / `pass` / `dismiss` / `next` / `previous` / `back` / `tab` / `other`), `position`, `list`, `interest_id`. **`next` / `previous` is a skip.** Closing or refreshing the tab is not captured |
| `interest_rejected` | A send was refused | `user_id`, `profile_id`, `level`, `reason` (`active_interest_exists`, `incoming_interest_exists`, `already_matched`, `unmatched_pair`, `pair_blocked`, `pair_dismissed`, `insufficient_balance`, `daily_spend_cap`), `balance`, `daily_spend`, `position`, `list`, `reciprocal?`. `daily_spend_limit_reached` is still written for the cap |
| `interest_closed` | A pending interest was closed with no other event | `interest_id`, `sender_id`, `recipient_id`, `level`, `reason` (`block` when the blocker had sent it, `report`) |
| `unmatch` (extended) | An unmatch, or a match ended by block / report | now also `reason` (`unmatch` / `block` / `report`) |
| `discover_empty` / `inbox_empty` | An empty list is shown (once per session) | `reason` (`no_photo` / `filtered`) for Discover |
| `onboarding_failed` | The profile form was refused | `error` |
| `profile_photos_saved` / `profile_photos_failed` | Photos saved / refused | `count` / `error` |
| `screen_viewed` (client) | A screen opens | `screen` (`onboarding` / `discover` / `inbox` / `chat` / `you`) |
| `session_context` (client) | App loads (once per session) | `device` (mobile / tablet / desktop), `viewport` (narrow / medium / wide) |
| `client_error` (client) | The error screen is shown | `category` only (`network` / `unauthorized` / `forbidden` / `render` / `other`), never the message |
| `sign_out` (client) | Sign out pressed | none |

**Changed meaning: `interest_opened`.** Before 0020 it was written for every interest when the Inbox loaded, so it meant "listed". It now means what `09_EVENT_ANALYTICS_SCHEMA` says: the recipient **opened the sender's profile** from the Inbox (once per interest). "Seen in the Inbox" is `inbox_displayed`. Rates from older `interest_opened` rows are therefore not comparable.

**Changed: `search_criteria_changed`** now also has `changes`: `{ field: [old, new] }` for age range, distance, intent, deal-breaker and show-me (numbers and fixed choices only).

**Client events** (`profile_exit`, `screen_viewed`, `session_context`, `client_error`, `sign_out`) go through one signed-in server function, `trackClient`, which accepts only these names with exactly these fields (`src/lib/intents-track.ts`; free text and unknown fields are refused), at most 600 per session per hour. First party only: no third-party tracker.

**Best effort.** Events written outside a transaction go through `track()`: a failure is logged and never undoes or blocks what the person did, so such an event can be lost. Events that must agree with a change to tokens, interests or matches (`tokens_spent`, `interest_sent`, `interest_received`, the rejections at the cap, `tokens_granted`, `interest_expired` / `tokens_refunded`, and for a reply `interest_reciprocated` / `match_created`) are written inside that change's transaction (`docs/demo/INTEGRITY.md`).

**Known limits.** Dwell is only captured when the person leaves inside the app. In development, React's double-mount can add a very short extra exit. Events before 0020 do not have the new fields and are not rewritten. `profile_viewed` is unchanged (once per session per profile); its context is on the list event, and repeat views show up as repeat `profile_exit` events.

## Retention events (`docs/demo/RETENTION.md`)

| Event | When | Props |
|---|---|---|
| `notice_accepted` | A person agrees to the privacy notice (once per version) | `user_id`, `version` |
| `account_erased` | An account is deleted (system event, no user) | `erased_token`, `counts` by table. Never the person's id |
| `retention_purge` | Each daily clean-up run (system event) | `messages_deleted`, `flags_deleted`, `report_text_purged`, `matches_deleted`, `sessions_deleted`, `login_tokens_deleted` |
| `events_anonymised` | `beta:close -- anonymise-events` (system event) | `people`, `events_changed` |
| `interest_expired` / `tokens_refunded` with `reason: "recipient_erased"` | An open interest sent to someone who was then deleted | as for ordinary expiry |

**Erased ids.** After a deletion or the end-of-beta step, a person's id in `user_id`, `subject_id` and inside `props` is an `erased-<uuid>` token, the same token for all of that person's events, so distinct-people counts, funnels and the tester count are unchanged. Nothing records which person a token was. The dashboard counts these as real testers (they are not `demo-` or `sample-`).

## New sign-ups tile

Section 1 (Activity) starts with **"New sign-ups, last N hours"**: the number of successful email sign-ups (`sign_in` events with `method: "sign_up"`) in the last N hours, counted back from now. N is the **"hours to look back"** filter (default 12, 1 to 168; `?hours=` in the URL). It ignores the date window and the tester filter, because it answers "who joined recently", and it counts sign-ups only: not existing people signing in, and not completed profiles. It is in the metrics CSV as `new_signups`. Code: `src/lib/intents-signups.ts`.
