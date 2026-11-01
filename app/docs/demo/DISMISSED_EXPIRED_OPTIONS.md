# Dismissed and expired people in Discover: options (2026-11-01)

**Status: decided 2026-11-01 (see "Decision" at the end). Option 2 is built; the owner's two-round variant is pinned for public testing.** Written from the code and docs only; no live data was read. A change to the hard filters needs an explicit product decision (CLAUDE.md). It is independent of the pinned DISC-01 D4 and D5.

Sources: `src/lib/intents-discover.ts` (`discoverRows`, `inboxRows`), `src/lib/intents-allocate.ts` (`allocateInterest`), `docs/13_MATCH_LOGIC.md` (states, Dismiss, After expiry), `docs/14_SCORE_LOGIC.md` (hard filters), and the pair-state table in `scripts/discover-visibility.test.mjs`, which pins today's behaviour on purpose.

## What happens today

| Situation | In whose Discover? | What can happen next |
|---|---|---|
| **A's interest to B was dismissed by B** | B never sees A. **A sees B again straight away.** | A can send again immediately and pays again. B's Inbox shows the new interest. |
| **A's interest to B expired** | Both still see each other | A can send again with a new 7-day clock. A was refunded, so this follows `docs/13` ("After expiry"). |
| **B's interest to A expired (A never answered)** | Both still see each other | Ordinary: A ignored B, and B may try again. |

The expired cases already match `docs/13` and need no change. The two issues come from the dismissed case.

1. **The dismissal is quietly visible to the sender.** `docs/13` and the checklist say dismiss is quiet and the sender is not told. While the interest is pending, B is hidden from A's Discover. When B dismisses, B reappears for A within moments, not at day 7 as with an expiry. A can work out "dismissed" from that timing.
2. **There is a repeat-send loop.** After a dismissal A can send again, and B sees it in the Inbox with no sign that it is a repeat. B can dismiss again, and so on. It is limited only by A's 10 tokens a day, with no refund on dismiss (locked). Block ends it, but B has to act each time.

## Options

1. **Leave it.** Nothing changes. The timing hint and the repeat loop stay; Block is the escape hatch.
2. **Hide the pair both ways after a dismissal (recommended).** One extra "not dismissed by them" check in `discoverRows`, mirroring the existing one. B never returns to A's Discover, so A cannot reach B to re-send.
   - Fixes the loop and, mostly, the timing hint. A still sees B return after an expiry but not after a dismissal, which is a much weaker signal.
   - Cost: the pair is permanently out of Discover for both people, like "one match per pair, ever". In a tiny beta pool that loses a few possible pairs.
   - Touches: `docs/14` (hard-filter list), `docs/13` (Dismiss section) and one flipped row in `scripts/discover-visibility.test.mjs` ("Sam dismissed my interest").
3. **Hide for a cooling-off period (for example 30 days), then let B return.** Kinder in a small pool, but it adds a new time rule and a number to choose, and needs a stored dismissal date (today `updated_at` changes with the status).
4. **Option 2 plus a server guard.** The server refuses a send to someone who dismissed you, with a new error such as `409 dismissed_by_recipient`. This also protects direct API calls. It is one more error code to document, and the UI should not normally reach it.

## Related but separate

- **Pass in Discover:** the same one-sided pattern (A passes B; B still sees A and can send A an interest). A pass is not visible to anyone, so leaving it as it is looks right.
- **Expired:** no change needed. `docs/13` lets the sender re-send and says B is not shown that a previous interest expired.

## Recommendation

Option 2, with option 4 added later if real beta data shows people re-sending after a dismissal.

## Deciding with data instead

After a few weeks of beta, count how often a sender re-sends to the same person after a dismissal (events `interest_dismissed` and `interest_sent`). That needs a read of the live events: ask the owner first, and only after the Neon connector is reconnected.

## Decision (owner, 2026-11-01)

- **Built: option 2.** After any dismissal the pair is hidden from each other's Discover, both ways. No resend, no notice. One `not exists` check in `discoverRows`; the pinned test row "Sam dismissed my interest" flipped to hidden; `docs/13` (Dismiss), `docs/14` (hard filters and revision note) and the CLAUDE.md fixed rules updated. The server guard (option 4) followed the same day: see below. Dismissals already in the database are covered too, because the check reads existing rows.
- **Pinned for public-testing review: the two-round variant** (CLAUDE.md, DISMISS-01). The owner proposed: after a dismissal the sender may resend only at a higher level; at most two rounds per pair; if the first round was already Strong, or the second is dismissed, the pair is hidden both ways; the sender is told before the second round that it is the last. It conflicts with the locked no-bid rules (`docs/15` section A: spending must never look like bidding, no "last chance"; `docs/13`: dismiss is quiet), so it needs an explicit exception and review with real tester data before any build. The calm-wording form (one plain line in the sender's confirm sheet, no push) was the recommended way to build it.
- **Built: option 4 (server guard), 2026-11-01.** `allocateInterest` refuses a send between a pair with any dismissed interest, in either direction: `409 pair_unavailable`, nothing spent. The caller is not told a dismissal happened (dismiss stays quiet); the `interest_rejected` event and the owner dashboard record the real reason, `pair_dismissed`. Not applied to reciprocate (`allowIncoming`): an interest they sent that is open in the Inbox can still be answered. Expiry does not block a resend (unchanged). Tests: `scripts/dismissed-send.test.mjs`.
- **Built: recipient's Dismissed list (owner, 2026-11-01).** The recipient sees the people they dismissed at the foot of their own Inbox, struck through in dark red (`inboxRows`' sibling `dismissedRows`, `listDismissed`, `DismissedList`). Display only: no badge, no actions, no events, no change to who is hidden where. The sender sees nothing new. Colour is `--color-dismissed` (`#e0606a`), the deepest red that meets WCAG AA (4.5:1) on the midnight surface; a truly dark red such as `#8b0000` would be about 1.5:1 and unreadable. Tests: `scripts/dismissed-list.test.mjs`.
