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

## Dashboard and CSV (Stage D2)

- **`/admin/analytics`**: owner-only figures (brief §6): profiles available and viewed, view-to-interest conversion, interest levels, total and cancelled allocations, allowance spent and refunded, match outcomes, Discover lists and hidden-by-reason, sign-ins and sessions. Computed in `src/lib/intents-dashboard.ts` from the whole event log.
- **`/admin/analytics.csv`**: every event row (`id, created_at, name, user_id, subject_id, props`; `subject_id` is filled in for older rows too). Cells that start with `= + - @` are prefixed with `'` so spreadsheets don't run them as formulas.
- **Access:** `requireOwner()` (`verify.server.ts`), checked on the server. The caller must be the owner (`DEMO_OWNER_EMAIL`, or the single email on `DEMO_ALLOWED_EMAIL` when it is unset; `ownerAllowed` in `allowlist.ts`) and on the allowlist, even outside demo mode; otherwise 403 (401 when signed out). Allowed testers are not owners. Dev-user mode (`npm run dev`, no database) is allowed.
- **"Profiles available"** = other profiles with a photo (Discover's minimum), before age, distance, intent and gender filters.

## Daily grant and balance reads

- **`tokens_granted`** is written by `rollDay` (`intents-allocate.ts`), the hard UTC daily reset: on a new UTC day the balance becomes 10 (refund surplus above 10 is kept) and `daily_spend` returns to 0. It now runs whenever the app reads the balance (`getMe`) or records the choice (`noteChoiceOpened`), as well as before a spend, so the balance shown is the balance that can be spent. One conditional `UPDATE`: concurrent calls grant once, and only the call that changed the day writes the event. Before this, it was written only when someone sent an interest on a new day, so days with no spend had no grant and the screen could show yesterday's balance until the first send. Events before this change have that gap.
- **`interest_choice_opened`** records `balance` and `daily_spend_remaining` for today (after the reset) and is read before the spend: the app waits for it before sending.
