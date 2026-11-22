# 15 — No-bid design rules (LOCKED)

**Status:** Locked 2026-10-30 by the product owner. Change only by an explicit product decision. **Revised 2026-11-09 by owner:** A6 (Low / Medium / High on the Chat match card only) and A10 (a private 7-day graph of your own allocations on You). Nothing else changed.
**Builds on:** `12_COPY_RULES.md` (copy), `07_GATE_Noddy_Allowance_Levels.md` (tokens), `14_SCORE_LOGIC.md` (scoring), `13_MATCH_LOGIC.md`.
**Use:** every screen, mock-up or design-lab option must pass this checklist before it's built.

Principle: **intent is a signal, never an entitlement.** Spending tokens must never look like bidding, ranking or buying a reply.

## A. The no-bid checklist (every design must pass all of these)

1. **No numbers on the recipient's side.** No token cost, balance, percentage, count, average or "spent X of Y". The recipient sees only the badge word (copy rule 1, 4).
2. **No ranking or auction language or visuals.** No Top, Maximum, Gold, Boost, Bid, Spent, leaderboards, or "you're #1" (copy rule 3, banned words).
3. **No comparison between senders.** Never show how one person's interest compares to another's, or how many people sent interest.
4. **No debt.** Nothing implies a reply is owed. No "waiting for your reply", countdowns, timers or "last chance" (copy rule 2, 5).
5. **No reveal of reading or presence on interests.** No "Seen" or "Read", and no read receipts on interests (banned words).
6. **Badges are words, not medals.** The three locked words are *Interested · Highly interested · Strong interest*. Levels may differ in tone (weight or tint) but never as gold/silver/bronze, stars, flames, meters or fill bars that read as a score. **One exception (owner decision 2026-11-09):** on the Chat match card, each person sees only their own level as *Low / Medium / High*, and never the other person's level (`13_MATCH_LOGIC.md`, `12_COPY_RULES.md`). The tier words appear nowhere else and are shown to no one else. **Second exception (owner decision 2026-11-22):** the sender's photo ring on the recipient's Inbox card is tinted by the interest's level, one solid colour per level (the tier colours), with no arc, fill, length or number, and the cost is never sent. It is tone only, which this rule already allows.
7. **The badge doesn't outrank the person.** On a profile, photos, name and bio come first; the badge is secondary.
8. **No compatibility scores.** Never show a number, percentage or meter for compatibility (`14_SCORE_LOGIC.md`). Qualitative "in common" facts are allowed.
9. **Order isn't explained by money.** Discover is compatibility-only; Inbox has a small, hidden boost (+0, +5 or +7). Neither is ever shown or labelled.
10. **The sender's view is private and calm.** The sender sees costs (1 / 3 / 5) and their own remaining allowance before confirming, with "no one is owed a reply". There's no pressure to pick a higher level. **The You screen may show a graph of your own allocations for the last 7 days (owner decision 2026-11-09):** a plain line of tokens per day, 0 to the daily limit of 10, labelled "Recent intent allocations", visible **only to you** on your own You screen. It shows no levels, names or other people, no totals or targets, no comparison, and never the word "Spent". It is not a meter or a progress bar, it never appears on the recipient's side, and it makes no suggestion to allocate more.
11. **Safety is quiet.** Block, report and flag never notify the other person (copy rule 6).

## B. Design rules

- **Reference devices:** iPhone 15 Pro (393 × 852), Galaxy S23 Ultra (384 × 824), Galaxy A51 (412 × 914). Check every screen in `/devices.html`.
- **Short screens:** the layout must still work at a 700 px viewport height (older phones with browser bars).
- **Touch targets:** at least 44 × 44 px. Keep primary actions within thumb reach, in the lower half.
- **Safe areas:** respect the top status bar and notch, and the bottom home indicator. Fixed bars use `env(safe-area-inset-*)`.
- **Colour and type:** use the tokens in `src/styles.css` (bg, surface, ink, muted, accent, line; Fraunces display and Source Sans 3 body). Text contrast must meet WCAG AA (4.5:1, or 3:1 for large text).
- **One idea per screen** (copy rule 7). Empty states stay calm.
- **Wording:** any change goes through `12_COPY_RULES.md`. Never invent copy in code.

## C. Verdicts used in reviews and the design lab

- **Passes:** meets every rule in A.
- **Needs decision:** not banned, but it changes the product. It needs an explicit product decision and an update to this doc before it's built (for example "last active" on profiles).
- **Breaks a locked rule:** names the rule (for example showing a sender's average allocation breaks A1 and A3). It isn't built.

Revised 2026-11-09 by owner: A6 (Low / Medium / High on the Chat match card only) and A10 (a private 7-day graph of your own allocations on You). Verdicts for both: **Passes** under this revision.
Revised 2026-11-10 by owner: A8 exception for the **Discover ring** only. A ring of four segments, one per part of the score (Distance, Age, Intent, Active; docs/14), each filling its quarter by its share in tenths, is allowed on Discover. It is indicative: no number, percentage or total is ever shown (ring, labels, legend or screen-reader text), and the score, weights and order are unchanged. Everywhere else A8 stands. Verdict: **Passes** under this revision.
