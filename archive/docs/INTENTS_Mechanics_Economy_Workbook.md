# INTENTS Mechanics & Economy Workbook

**Version:** 1.0\
**Prepared:** 16 October 2026\
**Purpose:** A practical offline decision record for the basic mechanics
and economy of INTENTS.

> **Rule:** A recommendation is not a decision until the owner
> explicitly approves it. Work through one fork at a time and stop for
> approval.

## Contents

1.  Product principles
2.  Consistency review
3.  Decision register and footnotes
4.  A --- Allowance and interest levels
5.  B --- Recipient signals and queue
6.  C --- Paid features and fairness
7.  D --- Does the mechanic work?
8.  Where another model could help
9.  Owner notes and change history

## 1. Product principles

-   Intent is a signal, never an entitlement.
-   The sender sees the cost before committing; spending does not
    guarantee a reply, match or engagement.
-   The recipient is not responsible for the sender's cost.
-   Compatibility and intent are separate things.
-   Never sell the right to be seen, answered, or to bypass recipient
    controls.
-   Stronger intent must not silently become a paid or competitive
    advantage.
-   Public conversion scores, stake-gated profile reveals, paid stake
    multipliers and complex reputation engines remain excluded unless
    the owner explicitly approves a change.

## 2. Consistency review

This workbook uses the Quick Start document and decisions made in this
chat only. It does not rely on the full ZIP bundle or external sources.

### Consistent decisions

-   **Gate 1:** several discrete interest weights, chosen through a
    simple GUI, with fixed costs from a finite personal allowance as the
    prototype starting point.
-   **Gate 2:** stronger intent may prioritise notification immediacy,
    including in-app and out-of-app notifications where permitted, but
    must not affect profile order.
-   **Gate 3:** compatibility and intent remain separate. Strong
    interest may be communicated with or without compatibility scoring.
    The sender understands the cost and that it is not a guarantee; the
    recipient must not feel responsible for it.

These decisions can coexist if four things remain separate: **allocation
weight, compatibility, notification timing and profile order**.

### Contradictions to avoid

-   Do not describe Gate 1 as undecided; the mechanic type is decided,
    but its exact numbers are not.
-   Do not call Gate 2 a stake-first queue. The original option was
    amended: intent affects notification immediacy, not profile order.
-   Do not imply that 7-day expiry/refund was approved. It was suggested
    only as a possible default.
-   Do not assume paid extra allowance is safe. It could let paying
    users send more signals and increase recipient load.
-   Do not use intent weight to hide low compatibility or imply a
    recipient owes a response.

## 3. Decision register

  -----------------------------------------------------------------------
  ID                Area              Status            Decision or open
                                                        question
  ----------------- ----------------- ----------------- -----------------
  G1                A --- Allowance   DECIDED           Several discrete
                                                        weights; simple
                                                        GUI; fixed costs
                                                        from a finite
                                                        personal
                                                        allowance as the
                                                        starting model.
                                                        Exact levels and
                                                        ratios remain
                                                        open.

  G2                B ---             DECIDED, AMENDED  Stronger intent
                    Signals/queue                       may prioritise
                                                        notification
                                                        immediacy, but
                                                        does not change
                                                        profile order.

  G3                B ---             DECIDED           Keep
                    Compatibility                       compatibility and
                                                        intent separate.
                                                        Sender cost is
                                                        not a guarantee;
                                                        recipient is not
                                                        responsible for
                                                        it.

  G4                A ---             OPEN              Choose whether
                    Expiry/refund                       and when units
                                                        return if there
                                                        is no reciprocal
                                                        engagement.

  G5                A --- Allowance   OPEN              Choose levels,
                    rules                               costs, allowance
                                                        size, refresh,
                                                        rollover, top-ups
                                                        and limits on
                                                        repeated sending.

  G6                C --- Paid        OPEN              Decide what
                    features                            payment may
                                                        provide without
                                                        buying louder
                                                        signals or
                                                        recipient access.

  G7                D --- Testing     OPEN              Define comparison
                                                        with ordinary
                                                        likes and simple
                                                        pass/stop
                                                        measures.
  -----------------------------------------------------------------------

### Decision footnotes: alternatives and provenance

**\[1\] G1 --- Several discrete weights.** Owner selected this on 15
October 2026. A simple GUI should reduce the effort of choosing.
Alternatives discussed: **A, two levels** (simpler but less expressive);
**B, several discrete weights** (selected; some extra balancing); **C,
continuous allocation** (flexible but harder to understand and more
likely to feel like bidding). Fixed costs are the prototype starting
point; percentage-based allocation was not selected.

**\[2\] G2 --- Notification immediacy, not profile order.** Owner
selected the original visibility Option C but amended its effect.
Alternatives discussed: **A, compatibility-first with an intent cue**;
**B, a bounded visibility boost**; **C, stake-first queue**, amended so
stronger intent affects notification immediacy only. Any later proposal
to change profile order needs explicit new approval.

**\[3\] G3 --- Separate compatibility and intent.** Owner selected
Option A on 16 October 2026. Alternatives discussed: **A, separate
dimensions** (selected); **B, compatibility-gated notification
urgency**; **C, disclose both compatibility and allowance share**. Exact
wording and whether to show the sender's percentage remain open.

**\[4\] G4 --- Expiry/refund.** No choice recorded. Alternatives
discussed: **A, full automatic return after a quiet period**; **B,
staged return**; **C, expiry with units returned only at normal
refresh**. Seven days was a recommendation, not an approved decision.
Any return must not reset recipient choice or enable repeated unwanted
contact.

**\[5\] G5 --- Allowance rules.** Exact values and refresh schedule
remain open. Keep the first version simple enough to explain before
sending. Avoid adding top-ups before assessing whether they create an
unfair advantage.

**\[6\] G6 --- Paid features.** No paid-feature choice recorded.
Existing boundary: never sell being seen, a reply, recipient access or a
way around controls. Paid extra allowance remains a risk to examine, not
an approved feature.

**\[7\] G7 --- Success measures.** No measures or thresholds selected.
Compare INTENTS with ordinary likes; do not invent pass/stop numbers
before agreeing the test size and period.

## 4. A --- Allowance and interest levels

**Purpose:** decide what users spend, how much they receive, and when
units return.

### Current starting point

-   Several discrete levels, selected through a simple GUI.
-   Fixed cost per level; finite personal allowance.
-   Show the cost before commitment.
-   Spending does not guarantee a response.
-   Exact levels, costs, allowance size and refresh rules remain open.

### Fork A1 --- How many choices should users face?

  -----------------------------------------------------------------------
                    Option 1: Few     Option 2: More    Option 3:
                    labelled levels   discrete levels   Flexible budget
  ----------------- ----------------- ----------------- -----------------
  What it means     A small number of More choices,     Sender chooses
                    plain-language    each with a fixed how much
                    choices with      cost.             allowance to
                    fixed costs.                        commit.

  Good              Quick to          More nuance.      Most control.
                    understand and                      
                    test.                               

  Bad               May feel less     More decisions    More mental
                    expressive.       and balancing.    effort; can feel
                                                        like bidding.

  Risk if wrong     Levels feel too   People optimise   People feel they
                    similar.          numbers instead   must spend more
                                      of expressing     to compete.
                                      interest.         
  -----------------------------------------------------------------------

**Recommended default:** Option 1 for a reversible first test.\
**Status:** OPEN.\
**Owner decision / amendments:**
\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\
**Date:** \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

### Fork A2 --- What if there is no response?

  -----------------------------------------------------------------------
                    Option 1: Full    Option 2: Staged  Option 3: Return
                    return after      return            only at normal
                    quiet period                        refresh
  ----------------- ----------------- ----------------- -----------------
  What it means     Pending intent    Some units return Intent expires,
                    expires and units earlier and the   but units return
                    return after a    rest later.       at the normal
                    set time without                    allowance
                    reciprocal                          refresh.
                    engagement.                         

  Good              Easy to explain;  Some units return Simple
                    units become      sooner.           accounting.
                    usable again.                       

  Bad               Can encourage     Harder to         May feel
                    repeat attempts   explain.          punitive.
                    without a                           
                    separate limit.                     

  Risk if wrong     Repeated unwanted Users game the    Users avoid
                    sends.            schedule.         stronger levels.
  -----------------------------------------------------------------------

**Safeguard:** silence creates no penalty, countdown or obligation for
the recipient. Returned units must not create a fresh right to contact
someone.

**Recommended default:** Option 1, with a separate repeat-contact limit.
Seven days is only a candidate duration, not a decision.\
**Status:** OPEN.\
**Owner decision / amendments:**
\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\
**Date:** \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

### Other allowance questions

-   Daily or weekly allowance?
-   Daily, weekly or other refresh?
-   Do unused units expire or roll over?
-   Are top-ups allowed at all?
-   What limits repeated low-cost sends to the same person?
-   What happens to pending units after a block, decline or report?
    Safety controls take priority.

Do not settle every sub-question at once. First choose the simplest rule
set that can be explained before one intent is sent.

## 5. B --- Recipient signals and queue

**Decided:** stronger intent may prioritise notification immediacy but
must not change profile order. Compatibility and intent stay separate.

### Fork B1 --- What should the recipient see?

  -----------------------------------------------------------------------
                    Option 1:         Option 2: Exact   Option 3: Level
                    Qualitative cue   level and         shown, sender
                                      allowance share   cost hidden
  ----------------- ----------------- ----------------- -----------------
  What it means     A label such as   Show level and    Show the level
                    "strong           proportion of     but not the
                    interest".        allowance used.   sender's
                                                        allowance cost.

  Good              Clear without     Makes commitment  Shows interest
                    making it a debt. explicit.         without exposing
                                                        detailed
                                                        behaviour.

  Bad               May be vague.     Can create guilt  Level differences
                                      or pressure.      may seem
                                                        arbitrary.

  Risk if wrong     Signal means too  Recipient feels   Mechanic feels
                    little.           responsible for   unclear.
                                      sender's          
                                      sacrifice.        
  -----------------------------------------------------------------------

**Recommended default:** Option 3 with plain labels. Test exact
allowance-share disclosure only if there is a clear user benefit.\
**Status:** OPEN.\
**Owner decision / amendments:**
\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\
**Date:** \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

### Fork B2 --- Who controls notification urgency?

  ----------------------------------------------------------------------------
                    Option 1: Same    Option 2: Bounded Option 3:
                    timing            faster alert      Recipient-controlled
                                                        urgency
  ----------------- ----------------- ----------------- ----------------------
  What it means     All intents       Stronger intent   Recipient chooses
                    follow the same   can trigger a     whether stronger
                    schedule.         faster alert      intents can trigger
                                      within limits.    faster alerts.

  Good              Predictable and   Gives a stronger  Keeps control with
                    simple.           level a practical recipient.
                                      effect.           

  Bad               Higher levels may May interrupt or  Adds a setting to
                    feel pointless.   pressure people.  explain.

  Risk if wrong     Users do not      High levels       Users miss or
                    value the         become demands    misunderstand the
                    mechanic.         for attention.    setting.
  ----------------------------------------------------------------------------

**Recommended default:** Option 3. Notifications remain subject to
recipient settings and device permissions.\
**Status:** OPEN --- the principle is decided; implementation is not.\
**Owner decision / amendments:**
\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\
**Date:** \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

## 6. C --- Paid features and fairness

### Never sell

-   Guaranteed views, replies, matches or conversations.
-   Better profile position in the recipient's queue.
-   A way around a block, decline, unmatch, privacy setting or
    notification choice.
-   A paid multiplier that makes an intent count as stronger.
-   Private information the recipient has not chosen to share.

Public conversion scores, stake-gated profile reveals and complex
reputation engines remain excluded unless the owner explicitly approves
a change.

### Fork C1 --- What may payment provide?

  ------------------------------------------------------------------------
                    Option 1:         Option 2: Extra   Option 3: Extra
                    Convenience only  non-signal        INTENTS allowance
                                      features          
  ----------------- ----------------- ----------------- ------------------
  What it means     Paid convenience  Paid features     Paying users
                    or customisation, that do not       receive more units
                    not stronger      change visibility to send.
                    reach.            or intent         
                                      strength.         

  Good              Clearest          More possible     Tangible benefit.
                    separation        reasons to pay.   
                    between money and                   
                    attention.                          

  Bad               May not be        More to build and More paid signals
                    valuable enough.  support.          can increase
                                                        recipient load.

  Risk if wrong     Weak revenue.     Product becomes   Becomes
                                      cluttered.        pay-to-be-louder
                                                        in practice.
  ------------------------------------------------------------------------

**Recommended default:** Option 1 for the first MVP. Do not sell extra
allowance without an explicit decision after considering fairness and
recipient load.\
**Status:** OPEN.\
**Owner decision / amendments:**
\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\
**Date:** \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

Before approving a paid feature, ask: Does it let someone contact more
people, send more signals, appear stronger, change notification timing,
reduce recipient control, or imply payment buys a better chance of a
reply? If yes, stop and review the trade-off.

## 7. D --- Does the mechanic work?

### Fork D1 --- What should the first test compare?

  -----------------------------------------------------------------------
                    Option 1: INTENTS Option 2: Two     Option 3: Staged
                    vs ordinary likes INTENTS designs   test
  ----------------- ----------------- ----------------- -----------------
  What it means     Compare the new   Compare different First test
                    mechanic with a   level/allowance   understanding and
                    basic like.       designs.          safety, then
                                                        compare with
                                                        likes.

  Good              Directly tests    Helps tune the    Finds confusion
                    whether INTENTS   mechanic.         and safety issues
                    adds value.                         early.

  Bad               Needs comparable  Does not show     Takes an extra
                    groups and enough whether INTENTS   step.
                    people.           beats likes.      

  Risk if wrong     Results may be    A better variant  Takes longer.
                    too small or      may still be      
                    unfair to         worse than likes. 
                    interpret.                          
  -----------------------------------------------------------------------

**Recommended default:** Option 3. Check comprehension and safety before
testing whether INTENTS improves on ordinary likes.\
**Status:** OPEN.\
**Owner decision / amendments:**
\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\
**Date:** \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

### Fork D2 --- What outcomes matter?

Proposed measures; thresholds are open:

1.  **Meaningful two-way conversations:** how often an intent leads to a
    mutual match and conversation, not just a send.
2.  **Recipient experience:** whether recipients find the signal useful
    rather than pressuring or overwhelming.
3.  **Safety:** blocks, reports and repeated unwanted contact.
4.  **Return use:** whether people come back without indiscriminate
    sending.

A test needs a **pass rule** (good enough to continue) and a **stop
rule** (bad enough to pause or redesign). Numeric thresholds should wait
until test size and duration are agreed.

**Status:** OPEN.\
**Owner decision / pass thresholds / stop thresholds:**
\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\
**Date:** \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

## 8. Where another model could help

Use other models as reviewers for a specific task, not as
decision-makers. Share only the relevant excerpt and question; do not
share the full project by default.

  --------------------------------------------------------------------------
  Area              Useful reviewer   Why it may help   Ask for
                    capability                          
  ----------------- ----------------- ----------------- --------------------
  Allowance         Structured        Can check         Example balances,
  arithmetic        reasoning and     refresh, spend,   edge cases and
                    calculations      refunds and edge  contradictions.
                                      cases             
                                      systematically.   

  Interface and     UX design or      Can spot choices  Three short
  wording           plain-language    that are          label/screen
                    writing           confusing or      alternatives and
                                      guilt-inducing.   likely
                                                        misunderstandings.

  Fairness and      Adversarial       Can try to        Plausible abuse
  abuse             review or         exploit mass      paths and simplest
                    game-mechanic     sending, repeated safeguards.
                    analysis          attempts and paid 
                                      advantages.       

  Paid features     Product pricing   Can compare payer Value, recipient
                    and business      value without     harm risk and build
                    modelling         assuming paid     effort for each
                                      allowance is      idea.
                                      harmless.         

  Testing           Experiment design Can assess        A proportionate test
                    and statistics    whether the       plan, limitations
                                      proposed          and needed
                                      comparison is     assumptions.
                                      meaningful for a  
                                      small test.       

  UK safety/legal   Current web       Can identify      Questions to check
  checklist         research and      official guidance against official
                    compliance focus  to verify; it     sources and items
                                      cannot replace    for a qualified UK
                                      professional      adviser.
                                      advice.           
  --------------------------------------------------------------------------

### Reviewer prompts

**Mechanics:** "Review only these allowance rules. Find contradictions,
confusing rules and edge cases. Return issue, example, user impact and
simplest fix. Separate facts from assumptions."

**Fairness:** "Try to exploit this mechanic to mass-send, pressure
recipients or gain an advantage by paying. List five plausible abuse
paths and the simplest safeguards. Do not redesign the product."

**UX:** "Rewrite these choices for a smart non-specialist. Make the cost
clear and state that spending does not guarantee a reply. Avoid guilt,
urgency pressure and auction language. Give three alternatives and their
trade-offs."

**Testing:** "Review this INTENTS-versus-likes test. State what it can
and cannot tell us, what should be measured, and what information is
needed before setting pass/stop numbers."

**Legal/safety:** "Identify UK official guidance and questions relevant
to a dating MVP's age checks, reporting, moderation, privacy and online
safety duties. Cite official sources and clearly mark what needs
qualified professional advice."

For all external model reviews: ask for criticism, assumptions and
alternatives; verify claims; the owner decides whether to change
anything. Legal and safety conclusions must be checked against current
authoritative guidance and, where appropriate, professional advice.

## 9. Owner notes and change history

### Owner notes

-   

    ------------------------------------------------------------------------

-   

    ------------------------------------------------------------------------

-   

    ------------------------------------------------------------------------

### Change history

  -----------------------------------------------------------------------
  Version                 Date                    Change
  ----------------------- ----------------------- -----------------------
  1.0                     16 October 2026         Compiled a standalone
                                                  workbook; reconciled
                                                  Gates 1--3; documented
                                                  alternatives and marked
                                                  unresolved choices as
                                                  open.

  -----------------------------------------------------------------------

## Quick status

**Decided:** G1 discrete weights and fixed costs from a finite
allowance; G2 notification immediacy may change but profile order does
not; G3 compatibility and intent remain separate and sender cost does
not burden recipient.

**Open:** exact levels/costs; allowance size and refresh;
rollover/top-ups; expiry/refund; recipient display and notification
details; paid features; comparison test and success thresholds.

**Next action:** decide Fork A1 --- how many interest levels users
should face in the first test. Do not move to the next fork until that
choice is explicitly approved.
