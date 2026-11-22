# INTENTS MVP — User Flows
**Date:** 2026-10-15  
**Status:** Updated — Token accounting locked  
**Core principle:** Intent is a signal, never an entitlement.  
**Locked mechanics:** 10 tokens/day · Standard (1) / High (3) / Strong (5) · Badges: Interested / Highly interested / Strong interest · Compatibility-first queue

---

## 1. First-Time User (Onboarding)

1. User signs up / logs in.
2. Creates profile (photos, basic bio, prompts).
3. Sets compatibility preferences (deal-breakers + soft preferences).
4. Sees short explanation of the interest system:
   - “You get 10 tokens each day.”
   - “Choose how strongly you want to express interest.”
   - “The other person only sees a simple badge — never exact numbers.”
   - “No one is owed a reply.”
5. Lands in Discover (browse).

---

## 2. Sender Flow — Browsing & Expressing Interest

**Entry:** Discover feed (compatibility-first ordering).

1. User browses profiles one at a time (or short stack).
2. On a profile they like, they tap “Express Interest”.
3. Simple choice sheet appears with three clear options:
   - **Interested** — 1 token
   - **Highly interested** — 3 tokens
   - **Strong interest** — 5 tokens
   - Remaining **spendable** tokens shown clearly (e.g. “7 tokens left today”).
4. User selects a level → confirmation → tokens deducted.
5. Profile is removed from their Discover feed (or marked as “Interest sent”).
6. If daily spend limit reached → “You’ve used today’s 10 tokens. New ones arrive tomorrow.”  
   (Even if balance is higher due to refunds, daily spend is hard-capped at 10.)

**Key rules:**
- Cannot send interest to the same person twice.
- No “boost” or visibility purchase.
- Sender never sees whether the recipient has viewed the interest.
- Daily spend is hard-capped at 10 tokens regardless of refunds.

---

## 3. Recipient Flow — Receiving Interest

**Entry:** “Interests” or “Liked You” style inbox, sorted compatibility-first, then by interest level, then recency.

1. Recipient opens inbox.
2. Sees list of people who expressed interest, each with:
   - Profile photo + name/age
   - Qualitative badge only (“Interested”, “Highly interested”, or “Strong interest”)
   - No token numbers, no “spent X of Y”, no ranking language
3. Taps a profile → full profile view + badge.
4. Three primary actions:
   - **Express interest back** (uses their own tokens, same 1/3/5 choice) → Mutual Match
   - **Not for me** (quiet dismiss, no notification to sender)
   - **Block / Report**
5. Dismissed or blocked profiles leave the inbox's list of interests. Dismissed ones then appear in a small "Dismissed" list at the foot of the recipient's own Inbox (name, age and city, struck through, no actions; owner decision 2026-11-01, see `13_MATCH_LOGIC.md`). Blocked or reported people are not shown there. The sender is never told.

**Key rules:**
- Recipient never feels pressure or obligation.
- No “this person used their last tokens on you” messaging.
- Ignoring is always free and consequence-free for the recipient.

---

## 4. Mutual Match & Conversation

1. Both sides have expressed interest (any level).
2. Match screen appears for both: “It’s a match”. Each person sees only their own level (Low, Medium or High), never the other person’s (owner decision 2026-11-09).
3. Minimal conversation surface opens (text only in MVP).
4. Either person can unmatch at any time.
5. If conversation goes quiet, no aggressive re-engagement prompts.

**Quiet expiry rule:**
- If a sent interest receives no response for 7 days → interest quietly expires.
- The original token cost is refunded to the sender’s balance.
- Sender sees a soft note: “Your interest in [Name] expired and tokens were returned.”

---

## 5. Token Lifecycle (Locked)

| Event | What happens |
|-------|--------------|
| Daily refresh | User receives 10 fresh tokens. Any unused tokens from the previous day are lost (hard reset). |
| Interest sent | Tokens deducted immediately. Counts toward the daily spend cap of 10. |
| Interest ignored / dismissed | Tokens stay spent (no refund). |
| Interest expires after 7 days | Original cost is refunded to current balance. |
| Mutual match | Tokens stay spent (they did their job). |
| User blocks someone after receiving interest | Tokens stay spent. |

### Exact Accounting Rules (Locked)
- **Daily spend hard cap:** Maximum 10 tokens can be spent in any 24-hour period.
- **Balance ceiling:** Within a day, balance may temporarily rise above 10 (up to 15) when a Strong (5) interest is refunded. That surplus does not carry over: the next UTC day starts at exactly 10 (owner decision 2026-11-20, confirmed 2026-11-22).
- **Refunds do not increase the daily spend limit.** Even with a balance of 15, the user can still only spend 10 that day.
- **Unused daily tokens do not roll over.**

**Example**
- Start of day: 10 tokens.
- User spends 10 → balance = 0, daily spend used up.
- Later that day a previous Strong interest expires → +5 refund → balance = 5.
- User still cannot spend more until the next daily refresh (daily spend already at 10).
- Next day: receives 10 new tokens (balance becomes 15 if the refund is still there, but can only spend 10).

---

## 6. Safety & Moderation Flows

**Block**
1. Recipient (or matched user) taps Block.
2. Confirmation: “Block [Name]? They won’t be able to contact you again.”
3. Profile and any conversation removed.
4. Sender is not notified.

**Report**
1. User taps Report → chooses reason (spam, harassment, fake, other).
2. Optional short note.
3. Submitted → profile hidden from reporter.
4. Internal moderation queue receives the report + context (interest level sent, messages if any).

**Anti-entitlement guardrails (always on)**
- No notification to sender when recipient views their interest.
- No “they saw it” or “waiting for reply” indicators.
- High-interest senders who message aggressively after match can be rate-limited or flagged (basic version in MVP).

---

## 7. Empty & Edge States

- **Daily spend limit reached:** “You’ve used today’s 10 tokens. New ones arrive tomorrow.”
- **No interests received:** Empty inbox with light encouragement, no FOMO pressure.
- **No matches yet:** Calm empty state after mutual interest screen.
- **Someone unmatched you:** Quiet removal, no dramatic notification.
- **Interest expired:** Soft notification to sender only — “Your interest in [Name] expired and tokens were returned.”

---

## Flow Summary (Happy Path)

**Sender**  
Browse → Choose level (1/3/5) → Tokens deducted (counts toward daily 10 cap) → Wait

**Recipient**  
See badge in inbox → Open profile → Express interest back (any level) → Match → Chat

**System**  
Compatibility-first ordering + 7-day quiet expiry with refund + daily spend hard-capped at 10 + zero obligation language

---

## Status
Token accounting rules are now locked.  
Flows are ready for visual wireframes or the next Gate.
