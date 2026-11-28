# INTENTS MVP — Match Logic
**Date:** 2026-10-15  
**Status:** Draft for review  
**Depends on:** Locked flows, locked feature checklist, locked token rules  
**Principle:** Intent is a signal, never an entitlement. A match is mutual interest. Nothing else.

---

## Definition

A match exists only when both people have an active interest in each other.

- Either person may send first.
- Any level counts: 1, 3, or 5.
- The levels do not have to match. Strong + Interested is still a match.
- There is no one-sided match and no “they liked you, now you can chat” path.

---

## States between two people

| State | Meaning | What the viewer can do |
|-------|---------|------------------------|
| None | No interest either way | Express interest (1 / 3 / 5) or pass |
| Outgoing | You sent interest. They have not acted | See “Interest sent”. Cannot send again |
| Incoming | They sent interest. You have not acted | Express interest back, dismiss, block, report. A new interest to them is refused (409); the answer is Express interest back |
| Matched | Both interests are active | Open chat or unmatch |
| Dismissed | You passed on their interest | Nothing. They are not told |
| Expired | Your outgoing interest hit 7 days with no reply | Tokens refunded. You may send a new interest later |
| Blocked | Either person blocked the other | No profile, no interest, no chat |
| Unmatched | A match was ended | No chat. No automatic re-open |

Only one state at a time.

---

## How a match is created

1. Person A spends tokens and creates an interest in B. State for A is Outgoing. State for B is Incoming.
2. B opens the profile, sees only the badge, and chooses Express interest back.
3. B spends their own tokens (1, 3, or 5). This counts against B’s daily cap of 10.
4. System creates the match immediately.
5. Both see “It’s a match”. Each person sees **only their own level**, as Low, Medium or High (Low = Interested, Medium = Highly interested, High = Strong interest). **Nobody sees the other person’s level**, before or after the match, in Chat or anywhere else on the match screen. (The Inbox is unchanged: before a reply, the recipient sees the sender’s badge word.)
6. Chat opens. Either person may message first. Neither is prompted to hurry.

A’s original tokens stay spent. B’s tokens stay spent. A match is not a refund.

---

## What does not create a match

- Viewing a profile
- Opening an interest
- A badge of any strength, including Strong
- Messaging before mutual interest (not possible in MVP)
- Paying, boosting, or spending more tokens after the first interest

---

## Dismiss

- “Not for me” on an incoming interest sets Dismissed.
- The sender is not notified.
- The sender’s tokens are not refunded.
- The interest leaves the inbox's pending list. It then appears in a small "Dismissed" list at the foot of the recipient's own Inbox: name, age and city, struck through in dark red, with no badge, no actions and no way to answer (owner decision 2026-11-01, display only). Only the recipient sees it; the sender is never shown anything. Blocked or reported people are left out of it.
- The pair is hidden from each other's Discover for good, both ways (owner decision 2026-11-01). The sender cannot tell a dismissal from the person reappearing. No resend and no notice. The server also refuses a send in either direction between the pair (`409 pair_unavailable`, nothing spent); the caller is not told why, and the owner's dashboard records `pair_dismissed`. Answering an interest they sent (reciprocate) is not blocked.
- A later expiry does not apply. The interest is already closed.

---

## Expiry vs match

- The 7-day clock runs only while state is Outgoing / Incoming.
- If B reciprocates on day 6, the clock stops and a match is created. No refund.
- If day 7 passes with no reciprocation, no dismiss, and no block: interest expires, A is refunded, state becomes Expired.
- Expired is not a rejection message. Copy stays: “Your interest in {name} expired. {n} tokens were returned.”

---

## After expiry

- A may express interest in B again, if B still passes A’s filters and A has spend left.
- This is a new interest with a new 7-day clock.
- B does not see that a previous interest expired.

---

## Unmatch

- Either person can unmatch.
- Chat is removed for both.
- The other person is not given a reason.
- Tokens are not refunded.
- MVP does not allow a new interest or a new match between the same pair after unmatch.

---

## Block and report

- Block from an incoming interest, a profile, or a chat.
- Pending interest is closed. No refund to the sender.
- If a match exists, it ends and chat is removed.
- The blocked person is not notified.
- Report uses the same removal as block for the reporter, and adds a moderation item. It does not by itself punish the other account until review.

---

## Queue vs match

Discover and inbox order do not decide matches.

- Discover order: compatibility, then nothing owed — you have not been interested yet.
- Inbox order: compatibility, then interest level, then recency.
- Strong interest sorts higher inside the inbox. It does not force a match, a reply, or a chat.

---

## Edge cases

| Case | Result |
|------|--------|
| A sends twice | Rejected. One active outgoing interest only |
| B reciprocates with 0 daily spend left | Sheet explains the cap. No match until B can spend |
| A is blocked after sending, before B acts | Incoming interest disappears. No refund |
| Both send at the same moment, neither has seen the other | Treat as mutual. One match. Both spends stand |
| A unmatched, then A’s old interest “expires” | No second refund. The interest already closed at unmatch |
| Profile deleted or banned | Open interests close with no refund. Matches end quietly |

---

## Status
LOCKED — 2026-10-15. Match rules are part of the MVP contract.  
Changes require a new Gate.
Revised 2026-11-09 by owner (Chat match card): the match screen no longer shows both badges. Each person sees only their own level, as Low, Medium or High; the other person's level is hidden from both sides. The Inbox badge (before a reply) is unchanged. Built 2026-11-09: the server no longer selects or sends the other person's level (`intents-match-view.ts`), so it cannot reach the browser.   This revision is the Gate for this change.  

**FREE_RSVP (experimental branch only, 2026-11-26, not a locked rule).** On the `Free_RSVP` branch, the answer to an incoming interest is a free **Accept**, not Express interest back. The sender still pays to send; accepting spends nothing, sends no reply interest, and creates the match (`acceptInterest`, `intents-reciprocate.ts`). Both levels on the match are the sender's level. Known quirk: the accepter's Chat card shows `You · <the sender's level>`, a level they did not choose or pay for. Bots accept the same way. `main` is unchanged until an explicit product decision. Branch notes: `FREE_RSVP_README.md`.
