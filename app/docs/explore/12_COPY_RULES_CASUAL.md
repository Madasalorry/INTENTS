# 12 (exploration) — Copy rules, casual variant

**Status:** EXPLORATION DRAFT on branch `claude/explore-casual`. Does **not** replace the locked `12_COPY_RULES.md`. Nothing in the app uses it.
**Idea:** a more direct, casual-dating version of INTENTS. There are three "Looking for" choices, and the tone is playful and suggestive through innuendo, never vulgar.
**Unchanged:** the token mechanic (10 a day, costs 1 / 3 / 5, `07_GATE`), the no-bid rules (`15_NO_BID_DESIGN_RULES.md`), and quiet safety.

## Principle

Intent is a signal, never an entitlement. **Flirty, never forward without consent.**

## Rules

1. Never show token counts, percentages or "spent their last tokens" to the recipient. *(unchanged)*
2. Never imply anything is owed: not a reply, a date, or anything more. Interest is an invitation, not a deal.
3. No auction, rank or pay language: no Maximum, Gold, Boost, Top, Bid or Spent. *(unchanged)*
4. The sender sees costs. The recipient sees only the badge words. *(unchanged)*
5. Empty states stay calm. No FOMO, no countdowns, no "they're waiting". *(unchanged)*
6. Safety actions are quiet. The other person isn't told. *(unchanged)*
7. One idea per screen. Short, confident sentences.
8. **New: innuendo, not vulgarity.** Suggest; don't describe. Use double meanings a broadcaster would allow before the watershed.
9. **New: consent is the cool part.** Copy that mentions boundaries, pace or "clear yes" should sound attractive, not like small print.
10. **New: no one is a body.** Talk about chemistry, fun and the moment, never body parts, ratings or appearance scores.

### Tone guardrails

| Yes (innuendo) | No (vulgar or pushy) |
|---|---|
| "Fun, no strings, no small print." | Explicit acts, body parts, slang for sex |
| "Chemistry first. Plans optional." | "DTF", "hook up tonight?", "send pics" |
| "Keep it light. Keep it honest." | Pressure: "you know you want to", "don't be shy" |
| "Same time next week?" | Anything that sounds like a transaction: "you owe me", "worth my tokens" |
| "Your pace. Your call." | Ratings: "hot or not", "10/10" |

## "Here for" (six casual styles)

| Id (proposed) | Label | One-liner shown under it |
|---|---|---|
| `fun` | **Short-term fun** | Something good while it lasts. |
| `fwb` | **Friends with benefits** | Friends first. The benefits are a bonus. |
| `consistent` | **Consistent** | The same good thing, on repeat. |
| `exploring` | **Exploring** | Let's see how it goes. |
| `chat_first` | **Chat first** | The simple "jerk-zapper" route. |
| `dtf` | **DTF** | For one night only. *Testing only; pinned for review before deployment (see `CLAUDE.md`).* |

*Merged from the Google Doc v1.1_SandC, section 1 (30 Oct 2026): the owner added Exploring, Chat first and DTF.*
*As built in PR #11, casual mode doesn't replace the six intents. It's a style that only "Short-term or FWB" (`nsa`) users can choose, so matching and scoring are unchanged. The app's database currently allows only `fun`, `fwb` and `consistent`; the three new styles need **migration 0016** before the app can store them.*

## Onboarding

**Title:** How it works
**Body:**
You get 10 tokens a day.
Show how keen you are. They only see a word, never the number.
No one owes anyone anything. That's what keeps it fun.
**Button:** Let's see who's around

## Express interest sheet (sender only)

**Title:** How keen are you?
**Remaining:** {n} tokens left today

| Choice | Cost line |
|---|---|
| Curious | 1 token |
| Keen | 3 tokens |
| Very keen | 5 tokens |

**Confirm:** Send it
**Cancel:** Not now

**Over the cap — title:** Easy, tiger
**Body:** That one needs {cost} and today's 10 are nearly gone. Try a lighter touch, or come back tomorrow.
**Button:** Fair enough

## Recipient-facing badge

- Curious
- Keen
- Very keen

**One-time helper:** "A badge shows how keen they are. You don't owe them a thing."

*These replace the locked words (Interested / Highly interested / Strong interest). They're still words, not medals, so they pass rule A6 of doc 15. Changing them is a product decision and needs a scheduled test.*

## Profile prompts (two anchors per choice)

**Short-term fun**
1. *My idea of a good time…*, e.g. "Late dinner, later drinks, no alarm."
2. *Why short-term suits me right now…*, e.g. "Busy year. I'd rather have great moments than a big plan."

**Friends with benefits**
1. *What makes a good friend, with benefits…*, e.g. "Laughs first, honesty always, no awkward Mondays."
2. *How I keep it simple…*, e.g. "Clear chats, no mind games, still friends after."

**Consistent**
1. *My kind of regular…*, e.g. "A standing date, a familiar face, no fuss."
2. *What keeps it good, week after week…*, e.g. "Respect, discretion and a good sense of humour."

*The anchors below are proposed and not yet reviewed in the Google Doc.*

**Exploring**
1. *What I'm curious about…*, e.g. "Meeting people I wouldn't usually cross paths with."
2. *How I like to take it…*, e.g. "One step at a time, with plenty of laughing."

**Chat first**
1. *Good conversation looks like…*, e.g. "Quick wit, real questions, no copy-paste openers."
2. *What I'd want to know before meeting…*, e.g. "That you're kind, curious and who you say you are."

**DTF** *(testing only)*
1. *My idea of a great night…*, e.g. "Good chemistry, a nice drink and no plans for the morning."
2. *How I keep it clear and respectful…*, e.g. "Upfront about what I want, and I'll always ask."

**Pool for everyone:** *Green light for me is…* · *Ask me about…* · *My boundaries, briefly…* · *The first drink's on…* · *I'm surprisingly good at…*

## Profile

**Incomplete:** Add a photo, your age and your city to start looking around.
**Preview label:** How you come across
**No prior interest:** Show interest
**Already sent:** Sent. Ball's in their court.
**They sent you interest:** Return the favour
**Matched:** Open chat
**Pass:** Not my type
**Block:** *(unchanged; quiet)* Block {name}? They won't be able to contact you. They won't be told.
**Report reasons:** Spam · Harassment · Fake profile · **Pressure or no consent** · Other
**Report done:** Thanks. We'll review this.

## Empty & limit states

**Daily spend used up:** *That's today's 10.* Save some energy for tomorrow.
**Discover empty:** *You've seen everyone nearby.* Check back later. New faces turn up.
**Inbox empty:** *Nothing yet.* Good things take a little time.
**No matches:** *No matches yet.* It takes two to tango.
**Unmatch (your side only):** Chat closed.

## Expiry (sender only)

**Title:** Interest returned
**Body:** Your interest in {name} timed out. {n} tokens are back in your pocket.
Don't say they ignored you or saw it. *(unchanged)*

## Match

**Title:** It's mutual
**Sub:** You're both keen. Now the fun part.
**Button:** Say hello
**Secondary:** Later
**First message placeholder:** Start with something better than "hey".
**One-time safety line in a new chat:** "Meet somewhere public first, and take it at your own pace."

## Words we don't use

*(Everything from the locked list, plus:)* DTF *(except the DTF style label, allowed for testing only and pinned for review before deployment)*, hook up, NSA, smash, pics, send nudes, body ratings, "you owe me", "worth it", "easy", "tonight only".

## Open product decisions before any build

1. ~~Replace six intents with three.~~ Decided in PR #11: casual is a style within "Short-term or FWB", and the intents are unchanged. Open: **migration 0016** to allow the styles `exploring`, `chat_first` and `dtf`, plus keeping or replacing the DTF label before deployment.
2. New badge words (needs a scheduled test; currently locked).
3. Age and safety: 18+ is already required. Add a short consent and conduct note at sign-up.
4. App store and payment-provider rules for casual-dating apps, and UK Online Safety Act duties: check before launch.
