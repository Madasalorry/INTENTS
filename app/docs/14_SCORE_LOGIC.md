# INTENTS MVP — Score Logic
**Date:** 2026-10-15  
**Status:** LOCKED — 2026-10-15  
**Depends on:** Locked Gate, locked checklist, locked match logic  
**Principle:** Compatibility still leads. Interest level can reorder the inbox inside a 7-point window. The score is never shown.

---

## What the score is

An internal sort key. Users never see a number, a rank, a percent, or a “top” label.

Two lists, two keys:

- **Discover** — people you have not acted on
- **Inbox** — people who sent you interest

Hard filters run before any score. A filtered-out person is not ranked.

---

## Hard filters (not scored)

Both ways. If either person fails, they do not see each other.

- Age outside the saved range
- Distance outside the saved range (the distance between the two people)
- Relationship intent, when a deal-breaker is set and the other person is outside that window
- Already blocked either way
- Already unmatched (MVP: no return)
- Already matched (Discover only: an active match is in Chat)
- Dismissed either way (the viewer dismissed their interest, or they dismissed the viewer's): the pair is hidden both ways
- Active outgoing interest already sent (they leave Discover)
- Already has a pending interest to the viewer (Discover only: they are in the Inbox)
- Profile missing a photo, age, or city

---

## Compatibility score (0–100)

Same function for Discover and Inbox. Never displayed.

| Input | Points | Rule |
|-------|--------|------|
| Distance | 0–40 | Full points at 0 km, falling evenly to 0 at the viewer’s max distance. The distance is between the two people (city-level coordinates); with no coordinates it falls back to the profile's distance from the demo centre |
| Age fit | 0–30 | Full points at the middle of the viewer’s range, falling to 0 at either edge |
| Intent overlap | 0–20 | Same intent = 20. One step away = 14. Two steps = 7. Either person is Working it out = 10. Three or more steps = 0 |
| Activity | 0–10 | Active in the last day = 10, last 3 days = 6, last 7 days = 3, older = 0. "Active" is the last time the person used the app (checked at most hourly); if unknown, the last profile edit |

No photo attractiveness score. No reply-rate score. No selectivity index. No payment term.

`compatibility = distance + age + intent + activity`  
Clamp to 0–100.

Profile intents sit on one line:

`relationship — dating — drinks — explore — nsa`

`not_sure` (Working it out) overlaps every intent for scoring and for a deal-breaker window.

| Stored | Shown | Neighbors |
|--------|-------|-----------|
| relationship | Serious Relationship | dating |
| dating | Dating | relationship, drinks |
| drinks | Grab a drink | dating, explore |
| explore | Exploring | drinks, nsa |
| nsa | Short-term or FWB | explore |
| not_sure | Working it out | everyone |

A deal-breaker is off by default. If set, it keeps the chosen intent and its neighbors, both ways. Serious Relationship also sees Dating. Dating also sees Serious Relationship and Grab a drink. It does not see Short-term or FWB. This is a filter, not a score. Token level does not change it.

---

## Discover order

```
discover_key = compatibility
tie_break    = profile updated time, newest first
```

Interest level is not an input. Nobody has spent on you inside Discover. Sending interest removes them from this list.

---

## Inbox order

Interest is a secondary boost on the 0–100 scale. The boost window is 5–7 points, so token level can change order among close matches and cannot overturn a clear compatibility gap.

| Badge | Level | Boost |
|-------|-------|-------|
| Interested | 1 | +0 |
| Highly interested | 3 | +5 |
| Strong interest | 5 | +7 |

```
inbox_key = compatibility + boost
tie_break = interest created time, newest first
```

A Highly interested (+5) passes an Interested person when compatibility is within 5 points. A Strong interest (+7) passes an Interested person when the gap is within 7 points, and passes Highly interested when the gap is within 2 points. Someone 8 or more points more compatible stays higher, even against Strong.

This is not an auction. Spending 5 does not buy the top of the inbox.

---

## Worked examples

Compatibility 80, Interested (+0) → 80  
Compatibility 74, Strong (+7) → 81  
Strong is above. The gap was 6, inside the 7-point window.

Compatibility 80, Interested (+0) → 80  
Compatibility 75, Highly interested (+5) → 80  
Tie on score. Newer interest wins the tie-break.

Compatibility 80, Interested (+0) → 80  
Compatibility 72, Strong (+7) → 79  
The more compatible person stays above. The gap was 8.

Compatibility 80, Highly interested (+5) → 85  
Compatibility 78, Strong (+7) → 85  
Tie on score. Newer interest wins. Strong’s extra step over High is only 2 points.

---

## What this score does not do

- Create a match
- Force a reply
- Change token cost
- Show the sender where they landed
- Change because someone paid
- Include block, report, or message rates in MVP

---

## Status
LOCKED — 2026-10-15. Inbox boost revised the same day by owner: Highly interested +5, Strong +7.  
Intent overlap revised 2026-10-18 by owner: neighbor windows for score and deal-breakers. Discover and token rules are unchanged.  
Revised 2026-10-31 by owner (DISC-01 D1–D3): distance is measured between the two people instead of from a fixed centre; activity is the last app use instead of the last profile edit; and a person who already has a pending interest to you no longer appears in Discover. Weights (40 / 30 / 20 / 10), the intent line and the Inbox boosts are unchanged. A further change to weights, boosts, or inputs requires a new Gate.  
Revised 2026-10-31 by owner (matched people in Discover): a person you have a match with, active or ended, is not in your Discover. An active match is in Chat, and one match per pair is final.  
Revised 2026-11-01 by owner: a dismissal now hides the pair from each other's Discover both ways (before, only the person who dismissed stopped seeing the sender). No weight, boost or input changed. A resend after a dismissal at a higher level, a two-round limit and a "last chance" notice were considered and are pinned for public testing (CLAUDE.md, DISMISS-01), not built.  
Fix 2026-11-01: tie-break now compares timestamps, not text; missing or invalid times rank last (2026-11-02). No rule changed.
