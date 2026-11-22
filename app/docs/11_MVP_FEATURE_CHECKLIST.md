# INTENTS MVP — Feature Checklist
**Date:** 2026-10-15  
**Status:** LOCKED — 2026-10-15  
**Approach:** Noddy  
**Principle:** Intent is a signal, never an entitlement.  
**Depends on:** Locked Gate, User Flows, Event Schema, OODA doc

---

## Locked mechanics (do not reopen without a new Gate)

| Item | Value |
|------|--------|
| Daily allowance | 10 tokens, hard reset (no rollover of unused tokens) |
| Daily spend cap | 10 tokens, even if balance is higher from refunds |
| Balance ceiling | Up to 15 within the day when a Strong refund lands; the next UTC day starts at exactly 10 |
| Levels | Standard 1 · High 3 · Strong 5 |
| Badges | Interested · Highly interested · Strong interest |
| Queue | Compatibility primary → interest level secondary → recency |
| Expiry | Quiet 7-day expiry; original cost refunded |
| Recipient visibility | Qualitative badge only. Never token counts, percentages, or “spent last tokens” |

---

## Must ship (MVP)

### Account & profile
- [ ] Sign up / log in
- [ ] Own profile page (edit) and other-person profile page (view) — see Profile page below
- [ ] Compatibility preferences (deal-breakers + soft preferences)
- [ ] Short first-run explanation of tokens, badges, and “no one is owed a reply”

### Profile page

Two screens, same content. Nothing is locked behind tokens.

**Own profile (edit)**
- [ ] Photos: 1 required, up to 6
- [ ] Name, age, city (age and city required)
- [ ] Short bio (plain text, capped)
- [ ] Up to 3 prompts (question + answer)
- [ ] A few structured facts: height optional, relationship intent (relationship / dating / drinks / not_sure / explore / nsa), kids, smoking, drinking
- [ ] Edit in place. Incomplete required fields block Discover until filled
- [ ] Preview “how others see you” before going live

**Someone else’s profile (Discover and Inbox)**
- [ ] Same fields, fully visible on first open — no progressive reveal
- [ ] Photo gallery swipeable
- [ ] Badge only if they already sent you interest (“Interested” / “Highly interested” / “Strong interest”)
- [ ] Primary action: Express Interest (or Express interest back). Opens the 1 / 3 / 5 sheet
- [ ] Secondary: Not for me (Discover pass or inbox dismiss), Block, Report
- [ ] If you already sent interest: show “Interest sent” and hide the spend action
- [ ] If matched: primary action becomes Open chat
- [ ] No token counts, no “they spent X”, no view receipts

**Compatibility preferences (separate from the public profile)**
- [ ] Deal-breakers used to filter who you see and who sees you (age range, distance, intent)
- [ ] Soft preferences used only for ranking, never shown as a score on the profile
- [ ] Preferences are private. The other person never sees your filters

**Out of the profile page**
- No locked extra photos or “unlock bio with tokens”
- No public selectivity or reply-rate badge
- No prompts that require a mutual match to read

### Discover (sender)
- [ ] Browse profiles before committing tokens
- [ ] Compatibility-first ordering of Discover
- [ ] “Express Interest” opens a 3-option sheet: Interested (1) / Highly interested (3) / Strong interest (5)
- [ ] Remaining spendable tokens shown on the sheet
- [ ] Confirm → deduct tokens → remove profile from Discover
- [ ] Cannot send interest to the same person twice
- [ ] Hard stop at daily spend of 10, with clear empty state

### Inbox (recipient)
- [ ] Inbox of received interests
- [ ] Sort: compatibility → interest level → recency
- [ ] Each row shows photo, name/age, and qualitative badge only
- [ ] Open full profile
- [ ] Actions: express interest back (same 1/3/5 sheet) · Not for me · Block · Report
- [ ] Dismiss is quiet — sender is not notified
- [ ] No view receipts, no “waiting for reply”, no obligation copy

### Match & chat
- [ ] Mutual interest (any level combination) creates a match
- [ ] Match screen shows only your own level (Low, Medium or High) and never the other person's (owner decision 2026-11-09)
- [ ] Minimal text chat
- [ ] Either side can unmatch quietly
- [ ] No aggressive re-engagement prompts

### Tokens
- [ ] Daily grant of 10
- [ ] Immediate deduct on send
- [ ] Daily spend counter independent of balance
- [ ] 7-day job: expire unanswered interests and refund original cost
- [ ] Soft sender note on refund only
- [ ] Ignored, matched, and blocked interests do not refund
- [ ] No paid token packs or visibility purchases

### Safety
- [ ] Block from interest or match (no notice to the other person)
- [ ] Report with reason + optional note
- [ ] Report goes to an internal moderation queue with interest level and message context
- [ ] Basic flag path for aggressive post-match messaging

### Analytics (instrumentation contract)
- [ ] Token events: granted, spent, refunded, daily cap hit
- [ ] Interest events: choice opened, sent, received, opened, dismissed, reciprocated, expired, blocked, reported
- [ ] Match events: created, message sent, unmatch
- [ ] `level` on every interest-related event
- [ ] Feature-flag / variant field ready for later A/B (can stay unused at launch)

---

## Explicitly out of MVP

- Public conversion scores or selectivity index
- Stake-gated photo or bio reveals
- Paid stake multipliers, boosts, or “see who liked you” paywall
- Exact token numbers or percentages shown to recipients
- Pure stake-ranked inbox
- Token rollover of unused daily allowance
- Complex reputation engine
- Voice notes, video chat, or rich media messaging
- Automated statistical significance or multi-armed bandits
- Cross-platform harassment tooling beyond block + report queue

---

## Launch bar

The MVP is testable when a new user can:

1. Build a profile and set preferences
2. Spend a deliberate 1 / 3 / 5 interest from a finite daily 10
3. Receive only a qualitative badge, with no pressure language
4. Match and send a message
5. Have an unanswered interest quietly expire and refund
6. Block or report without the other person being told why
7. Produce the events needed for the weekly OODA loop

---

## Status
LOCKED — 2026-10-15. Build contract for MVP scope, including the profile page.  
Changes require a new Gate.
