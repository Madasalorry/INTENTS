# DISC-01: discoverability mechanics (analysis)

**Date:** 2026-10-31 · **Status:** analysis written first; the owner then decided D1, D2, D3 and D6 (built, see section 7) and pinned D4 and D5. Changes to the score or hard filters need a new Gate (`docs/14_SCORE_LOGIC.md`); the owner's decisions are recorded there.
**Method:** read `intents-score.ts`, `intents-profile.ts`, `listDiscover` and `listInbox`, and checked them against `docs/14`, `docs/13` and `docs/15`. One finding (F1) was reproduced on an in-memory database. No live data was read: there is no beta data yet, and Neon was not connected.

## 1. Current state

**Two lists, two keys** (matches `docs/14`):

| | Discover | Inbox |
|---|---|---|
| Who | people you have not acted on | people who sent you interest (pending) |
| Order | compatibility, then newest `updated_at` | compatibility + boost (+0 / +5 / +7), then newest interest |
| Gender filter | yes, both ways (owner-approved) | no |

**Compatibility (0-100), never shown:** distance 0-40 + age fit 0-30 + intent overlap 0-20 + activity 0-10. The weights and boosts in the code match the doc.

**Hard filters, in code:**
- Discover: both people have a photo and a city; age fits both ways; distance fits both ways; no pending interest from you; not blocked either way; not an unmatched pair; not passed or dismissed by you; not reported by you; deal-breakers both ways; gender both ways.
- Inbox: the same, minus passes and gender, plus "interest is still pending".

**What each input really measures:**

| Input | In the doc | In the code |
|---|---|---|
| Distance | between the two people | `profiles.distance_km`: one number per profile, measured from the demo centre (London). Not a distance between the two people. |
| Age fit | fit to the viewer's range | the other person's age against the viewer's range midpoint only. The other person's range is a filter, not scored. |
| Intent | overlap line, deal-breaker window | as documented |
| Activity | "active in the last day / 3 / 7 days" | `profiles.updated_at`, the last profile edit. There is no last-active field. |

**Behaviour:** the order is static and deterministic. The same preferences give the same list, with no rotation and no exposure control. The whole list can be browsed (Previous / Next).

## 2. Findings

**F1: opposite-direction interests (reproduced).** If B has a pending interest to A, A still sees B in Discover (the doc only removes people you have sent to). A can send B a fresh interest through the normal path. Both sends succeed (201), A spends a token, and the result is two pending interests and **no match**, although `docs/13` says a match exists when both have an active interest. Repro on a clean in-memory database: `B>A:pending, A>B:pending, matches: 0, balances A=9 B=9`. The intended path is "express interest back" from the Inbox, which creates the match.
**F2: distance is a proxy.** Two people in the same town far from London look far from each other. Fine while testers are around London; wrong beyond it.
**F3: activity is last edit.** Seeded demo profiles share one `updated_at`, so after 7 days they all lose the same 10 points. A real user gains 10 by editing their profile, not by using the app.
**F4: age fit is one-way.** Lists are not symmetric: A can rank B higher than B ranks A.
**F5: concentration risk.** A deterministic order with a small pool sends the same profiles to the top for everyone. With 10 tokens a day this could concentrate interest. It is untested: there is no beta data.
**Fine as built:** weights and boosts match the doc; the score is never shown (A8); order is not explained by money (A9).

## 3. Alternatives compared (against docs/15 and docs/14)

None of these shows a number or label, so none breaks docs/15. "Gate" means the change needs a new Gate under docs/14.

| Model | What it changes | Fits the rules | Notes |
|---|---|---|---|
| Real pairwise distance | fixes F2 with coordinates or geocoded city | yes | Data-model change and a privacy question (store city-level only). Gate: input definition. |
| Distance bands (steps, not a slope) | less noise from small km differences | yes | Gate: weight shape. Not needed until F2 is fixed. |
| Real activity (session or last seen) | fixes F3 | yes (doc 14 already scores activity) | Internal only. Showing "last active" on profiles stays a separate "Needs decision". |
| Reciprocal scoring (score both ways) | fixes F4, symmetric lists, better odds of mutual interest | yes | Gate: inputs. Moderate change. |
| Weighted vs gated intent | make intent a gate, not just 20 points | conflicts: "deal-breaker is off by default" is locked | Not recommended. |
| Freshness or rotation | shuffles within score bands or boosts new profiles | conflicts: "Discover sorts by compatibility only" is locked | Needs an explicit product decision. |
| Small-pool fairness (exposure caps) | limits how often one profile leads | conflicts: adds a non-compatibility input | Needs impressions tracking and a decision. |

## 4. Interaction

- **Pool size is set by filters, not by scoring.** Age both ways, distance both ways, deal-breakers, gender both ways and the casual-intent window each shrink the pool. A scoring change only reorders it. At demo scale (about 28 profiles) filters matter far more than order.
- **Casual mode (`nsa`)** sees only `explore` and `nsa` through the neighbour windows, so it is the smallest sub-pool. Any fairness change hits it first.
- **A distance change (F2)** changes who passes the filter, so it changes the pool. A reciprocal-scoring or rotation change reorders it, so it changes who is seen first and, with a long list, who is seen at all.

## 5. What data exists now

The events `profiles_displayed`, `profiles_filtered_out` (counts by reason), `profile_viewed`, `interest_choice_opened`, `interest_sent` exist; there is no beta data yet. Gap: events do not record the **list position** of a profile, so view-to-interest by rank cannot be measured. Adding `position` to those events is additive and would need an update to `docs/09` and `EVENTS.md`.

## 6. Decisions needed

| # | Decision | Recommendation |
|---|---|---|
| D1 | F1: what happens when someone already interested in you appears in Discover? (a) hide them from Discover, they are in the Inbox; (b) send becomes "express interest back"; (c) leave as is | (a): smallest change, matches "people you have not acted on". Needs a hard-filter decision. |
| D2 | Real pairwise distance before beta? | Yes, if any tester is outside London. Otherwise defer. |
| D3 | Use real last-active instead of last profile edit? | Yes, internal only. Small. |
| D4 | Reciprocal scoring? | Not now. Revisit with beta data. |
| D5 | Rotation or exposure caps? | Defer until beta data shows concentration. "Compatibility only" stays. |
| D6 | Record list position on `profile_viewed` and `interest_sent`? | Yes. Additive, needed to judge D4 and D5. |

**Not done:** no code or rule changed; no live data read.

## 7. Decisions taken (2026-10-31)

| # | Decision | What was built |
|---|---|---|
| D1 | Hide people who already sent you interest from Discover | The Discover query excludes them (they are in the Inbox). A new interest to someone who already sent you one is refused with `409 incoming_interest_exists`; `reciprocate` is the only way to answer it. |
| D2 | Real distance between two people, coordinates from a built-in UK place table | Migration 0019 adds `latitude` and `longitude`. They are filled from the city name (`uk-places.json`, `intents-geo.ts`) on sign-up and lazily for existing profiles; the seed sets them for the demo towns. SQL and TypeScript use the same great-circle formula. A profile with an unknown city falls back to `distance_km`. The four built-in `sample-*` profiles also keep `distance_km`, because their cities do not match their numbers (Sam is "Manchester" at 22 km). |
| D3 | Real last-active | Migration 0019 adds `last_active_at`, written at most hourly when the app loads (`getMe`). The score uses it, falling back to `updated_at`. |
| D6 | List position on events | `profile_viewed` and `interest_sent` carry an optional `position` (1 is first) and `list` (`discover` / `inbox`). |
| D4 | Reciprocal scoring | **Pinned** in `CLAUDE.md`: revisit with beta data. |
| D5 | Rotation or exposure caps | **Pinned** in `CLAUDE.md`: revisit with beta data; conflicts with "compatibility only". |

Unchanged: the weights (40 / 30 / 20 / 10), the intent line, the Inbox boosts, and every other hard filter. F4 (age fit scored one way) and F5 (concentration) are not addressed here; D4 and D5 cover them.

