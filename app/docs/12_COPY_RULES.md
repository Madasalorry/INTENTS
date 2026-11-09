# INTENTS MVP — Copy Rules & Key Microcopy
**Date:** 2026-10-15  
**Status:** Draft for review  
**Depends on:** Locked feature checklist, locked flows  
**Principle:** Intent is a signal, never an entitlement.

---

## Rules

1. Never show token counts, percentages, or “spent their last tokens” to the recipient.
2. Never imply a reply is owed. Interest is information, not a debt.
3. Never use auction, rank, or pay language: no Maximum, Gold, Boost, Top, Bid, Spent.
4. Sender sees costs. Recipient sees only the three badge words. (One exception, owner decision 2026-11-09: on the Chat match card each person sees only their own level, as Low, Medium or High; see "Match" below.)
5. Empty states stay calm. No FOMO, no countdown pressure, no “they’re waiting”.
6. Safety actions are quiet. The other person is not told they were blocked or reported.
7. One idea per screen. Short sentences. No cleverness that hides the mechanic.

**Locked badge words (do not A/B until a scheduled test):**  
Interested · Highly interested · Strong interest

**Low / Medium / High (owner decision 2026-11-09):** the only other level words. They are used **only** for your own level on the Chat match card (Low = Interested, Medium = Highly interested, High = Strong interest). They never replace the badge words in the sender's level picker, the Inbox or the Dismissed list, and they are never shown to the other person.

---

## Onboarding

**Title:** How interest works  
**Body:**  
You get 10 tokens each day.  
Choose how strongly you want to express interest.  
They only see a simple badge — never the number.  
No one is owed a reply.

**Button:** Start browsing

---

## Express Interest sheet (sender only)

**Title:** Express interest  
**Remaining:** {n} tokens left today

| Choice | Cost line |
|--------|-----------|
| Interested | 1 token |
| Highly interested | 3 tokens |
| Strong interest | 5 tokens |

**Confirm:** Send interest  
**Cancel:** Not now

If this choice would pass the daily cap of 10:  
**Title:** Not enough for today  
**Body:** You can spend 10 tokens a day. This one needs {cost}. Try a smaller interest, or come back tomorrow.  
**Button:** Okay

---

## Recipient-facing badge

Shown on inbox row and on their profile. No subtitle with a number.

- Interested
- Highly interested
- Strong interest

Optional one-time helper, dismissible, not repeated per profile:  
“A badge shows how interested they are. You don’t have to reply.”

---

## Profile

**Own profile, incomplete:** Add a photo, your age, and your city to start browsing.  
**Preview label:** How others see you

**Their profile, no prior interest:** Express interest  
**Already sent:** Interest sent  
**They sent you interest:** Express interest back  
**Matched:** Open chat  
**Pass / dismiss:** Not for me  
**Block confirm title:** Block {name}?  
**Block confirm body:** They won’t be able to contact you. They won’t be told.  
**Block confirm button:** Block  
**Report title:** Report {name}  
**Report reasons:** Spam · Harassment · Fake profile · Other  
**Report note placeholder:** What happened? (optional)  
**Report submit:** Submit report  
**Report done:** Thanks. We’ll review this.

---

## Empty & limit states

**Daily spend used up**  
**Title:** That’s today’s 10  
**Body:** New tokens arrive tomorrow.  
**Button:** Got it

**Discover, no one left**  
**Title:** You’re caught up  
**Body:** Check back later for more people.

**Inbox empty**  
**Title:** No interests yet  
**Body:** When someone expresses interest, they’ll show up here.

**Inbox, Dismissed list (recipient only)**  
**Title:** Dismissed  
**Note:** People you chose "Not for me". They are not told.  
No count, no badge, no date. The sender never sees this list.

**No matches**  
**Title:** No matches yet  
**Body:** A match happens when interest goes both ways.

**Unmatch (quiet, no drama toast to the other person)**  
**Unmatch confirm title:** Unmatch {name}?  
**Unmatch confirm body:** This removes the chat. You can’t match with them again.  
**Unmatch confirm button:** Unmatch  
**Cancel:** Not now  
Your side only: Chat removed.  
(Confirm added 2026-11-03, owner decision.)

---

## Expiry (sender only)

**Title:** Interest returned  
**Body:** Your interest in {name} expired. {n} tokens were returned.  
Do not say they ignored you. Do not say they saw it.

---

## Match

**Title:** It’s a match  
**Sub:** You both expressed interest.  
Show only **your own** level, as Low, Medium or High (line: “You · {tier}”). Never show the other person’s level, and never comment on it. (Revised 2026-11-09 by owner: this replaces “Show both badges by name”.)  
**Button:** Say hello  
**Secondary:** Later

**First message placeholder:** Say something specific.

---

## Casual wording (You, own profile)

Locked by owner decision 2026-11-03. **Not built yet.** Shown on You, under "Your intent", only
when the intent is Short-term or FWB (`nsa`). Off by default. It changes wording only: rules,
tokens, scoring and matching stay the same (`CLAUDE.md`, casual mode).

**Switch label:** Casual wording  
**Switch hint:** Lighter words for badges and buttons. Rules and tokens stay the same.

**Style picker label (shown only while the switch is on):** Your casual style  
**Style picker hint:** Shown only to people who also use casual wording.  
**Choices:** the existing style names (`CASUAL_STYLE_LABEL` in `intents-mode.ts`): Short-term fun ·
Friends with benefits · Consistent · Exploring · Chat first · DTF. "DTF" is for testing only and
must be reviewed before any public launch (`CLAUDE.md`, F-07 / F-08).

**Switching off clears the style.** Off means fully off: the style is removed and is picked
again on switching back on. This matches the database rule `profiles_copy_mode_check` (standard
mode holds no style) and what already happens when the intent changes.

---

## Words we do not use

Boost, Super, Rose, Gold, Premium visibility, Maximum interest, Top 5%, Spent X of Y, They used their last tokens, Waiting for your reply, Seen, Read (on interests), You owe, Don’t miss out, Last chance.

---

## Status
Draft. Reply “lock” or name lines to change.
Revised 2026-11-09 by owner: Chat match card shows only your own level as Low / Medium / High (see "Match" and the note under the locked badge words). The 7-day graph on You (docs/15 A10) is labelled "Recent intent allocations"; "Spent" stays banned and must not appear in or near it.  
