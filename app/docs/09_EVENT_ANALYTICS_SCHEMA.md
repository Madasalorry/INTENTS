# INTENTS MVP — Event & Analytics Schema
**Date:** 2026-10-15  
**Status:** LOCKED — 2026-10-15  
**Purpose:** Minimal, high-signal events that enable Noddy OODA loops on the core interest mechanics.  
**Principle:** Track only what helps us understand whether the discrete signal is working as intended.

---

## 1. Core Entities

| Entity | Description |
|--------|-------------|
| `user_id` | Unique user identifier |
| `subject_id` | The person the event is about (events column, migration 0018). Same as `user_id`, except for recipient-side events (section C), where it is the recipient. Older rows have it empty and are read through `subjectOf()` in `intents-events.ts` |
| `profile_id` | The profile being viewed or targeted |
| `interest_id` | Unique ID for each interest expression |
| `match_id` | Unique ID created when mutual interest occurs |
| `session_id` | Optional session grouping |

---

## 2. Event Catalogue

### A. Token & Allowance Events

| Event Name | When it fires | Key Properties |
|------------|---------------|----------------|
| `tokens_granted` | Daily refresh | `user_id`, `amount` (always 10), `balance_after`, `timestamp` |
| `tokens_spent` | User confirms an interest level | `user_id`, `interest_id`, `profile_id`, `level` (1/3/5), `cost`, `balance_before`, `balance_after`, `daily_spend_before`, `daily_spend_after`, `timestamp` |
| `tokens_refunded` | 7-day expiry with no response | `user_id`, `interest_id`, `profile_id`, `level`, `amount_refunded`, `balance_before`, `balance_after`, `reason` ("expired"), `timestamp` |
| `daily_spend_limit_reached` | User tries to spend but daily cap of 10 is hit | `user_id`, `balance`, `daily_spend`, `timestamp` |

### B. Interest Expression Events (Sender side)

| Event Name | When it fires | Key Properties |
|------------|---------------|----------------|
| `interest_choice_opened` | User taps “Express Interest” and sees the 1/3/5 sheet | `user_id`, `profile_id`, `balance`, `daily_spend_remaining`, `timestamp` |
| `interest_sent` | User confirms a level | `user_id`, `interest_id`, `profile_id`, `level` (standard/high/strong), `cost`, optional `position` (1 is first in the list it was opened from) and `list` (`discover` / `inbox`), `timestamp` |
| `interest_expired` | System marks interest as expired after 7 days | `interest_id`, `user_id`, `profile_id`, `level`, `days_alive`, `timestamp` |

### C. Recipient Side Events

| Event Name | When it fires | Key Properties |
|------------|---------------|----------------|
| `interest_received` | Interest lands in recipient’s inbox | `recipient_id`, `sender_id`, `interest_id`, `level`, `badge_shown`, `timestamp` |
| `interest_opened` | Recipient opens the profile from the interest inbox | `recipient_id`, `interest_id`, `sender_id`, `level`, `timestamp` |
| `interest_dismissed` | Recipient taps “Not for me” | `recipient_id`, `interest_id`, `sender_id`, `level`, `timestamp` |
| `interest_reciprocated` | Recipient expresses interest back (any level) | `recipient_id`, `sender_id`, `original_interest_id`, `reciprocal_level`, `reciprocal_cost`, `timestamp` |
| `interest_blocked` | Recipient blocks the sender from an interest | `recipient_id`, `sender_id`, `interest_id`, `level`, `timestamp` |
| `interest_reported` | Recipient reports the sender | `recipient_id`, `sender_id`, `interest_id`, `level`, `reason`, `timestamp` |

### D. Match & Conversation Events

| Event Name | When it fires | Key Properties |
|------------|---------------|----------------|
| `match_created` | Both sides have expressed interest | `match_id`, `user_a_id`, `user_b_id`, `level_a`, `level_b`, `timestamp` |
| `message_sent` | First or subsequent message in a match | `match_id`, `sender_id`, `message_length`, `is_first_message`, `timestamp` |
| `unmatch` | Either user unmatches | `match_id`, `user_id`, `initiated_by`, `timestamp` |

### E. Safety & System Events

| Event Name | When it fires | Key Properties |
|------------|---------------|----------------|
| `block` | User blocks another user (any context) | `blocker_id`, `blocked_id`, `context` (interest/match/other), `timestamp` |
| `report` | User submits a report | `reporter_id`, `reported_id`, `reason`, `context`, `timestamp` |

---

## 3. Derived Metrics (Computed from events)

These are the numbers we actually look at in the OODA loop.

### Sender Behaviour
- % of interests sent at each level (1 vs 3 vs 5)
- Average tokens spent per active user per day
- % of users who hit the daily 10-token spend cap
- Strong (5) usage rate over time
- Refund rate (expired interests / total interests sent)

### Recipient Behaviour
- Open rate by badge level
- Reciprocation rate by badge level (most important signal quality metric)
- Dismiss rate by badge level
- Block / report rate by badge level
- Time-to-open and time-to-decision by badge level

### System Health
- Match rate overall and by level combination
- % of matches that produce at least one message
- 7-day expiry volume and refund volume
- Daily active users who send at least one interest

---

## 4. Key Questions These Events Answer

1. Are users treating the three levels differently, or collapsing everything to Standard?
2. Does “Strong interest” actually produce higher reciprocation without higher block rates?
3. Is the daily 10-token cap biting in a healthy way or creating frustration?
4. Are refunds being gamed or simply making the system feel fair?
5. Is compatibility-first still doing most of the ranking work, or are high badges dominating?

---

## 5. Implementation Notes

- All events should be immutable and append-only.
- Include `level` (or `cost`) on every interest-related event so we can segment cleanly.
- Never log or expose exact token balances to the recipient side.
- Keep the schema flat and boring — easy to query, hard to misinterpret.
- Start with these events only. Add more only when a real product question appears that cannot be answered with the current set.

---

## Status
Draft ready for review.  
Once approved, this becomes the instrumentation contract for the MVP build.

---

## Addendum — demo events (2026-10-30)
The owner-approved demo plan (`docs/demo/STAGE_B_PLAN.md`, Stage D) adds seven events: `sign_in`, `sign_in_failed`, `session_start`, `profiles_displayed`, `profiles_filtered_out`, `search_criteria_changed`, `profile_viewed`. Definitions and calculations are in `docs/demo/EVENTS.md`. The catalogue above is unchanged.
