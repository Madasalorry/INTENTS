# INTENTS MVP — OODA Loops & Lightweight A/B Testing
**Date:** 2026-10-15  
**Status:** Exploration / Working document  
**Depends on:** Locked Event & Analytics Schema (`09_EVENT_ANALYTICS_SCHEMA.md`)  
**Approach:** Noddy — tight variables, fast observe → orient → decide → act cycles

---

## 1. Why This Matters

The discrete interest system (1 / 3 / 5) is a hypothesis, not a finished design.  
We need a cheap, repeatable way to:

- See whether the three levels are actually being used differently
- Detect if Strong is creating pressure or entitlement
- Test small changes (costs, badge wording, expiry window) without rewriting the product
- Keep the mechanical surface small so every change is reversible

---

## 2. Core OODA Loop for INTENTS

### Observe (Weekly or bi-weekly)
Pull these metrics from the event stream:

**Sender health**
- Distribution of levels chosen (% Standard / High / Strong)
- % of active senders who hit the daily 10-token spend cap
- Average tokens spent per active sender per day
- Refund rate (expired interests ÷ total interests sent)

**Recipient response quality** (most important)
- Open rate by badge level
- Reciprocation rate by badge level
- Dismiss rate by badge level
- Block + report rate by badge level

**System**
- Overall match rate
- % of matches that produce ≥1 message
- 7-day expiry volume

### Orient
Ask only a few questions:
1. Are the three levels producing meaningfully different reciprocation rates?
2. Is Strong creating higher blocks/reports than the other levels?
3. Is the daily cap creating healthy scarcity or frustration (high “daily_spend_limit_reached” + low engagement)?
4. Are refunds high enough that the 7-day window feels fair, or so high that people treat Strong as low-risk?

### Decide
Change **only one variable** at a time:
- Cost of a level (e.g. Strong 5 → 4)
- Badge wording
- Expiry window (7 → 5 or 10 days)
- Daily allowance (only if strongly justified)

### Act
Ship the single change → measure for 7–14 days → keep or reverse.

---

## 3. Primary Success Metrics (North Stars for the signal)

These three numbers tell us whether the core mechanic is working:

| Metric | What good looks like | Warning sign |
|--------|----------------------|--------------|
| Reciprocation rate by level | Clear step-up: Strong > High > Standard | Flat or inverted (Strong performs worse) |
| Block/Report rate by level | Roughly similar across levels, or only mildly higher on Strong | Strong has significantly higher safety incidents |
| Level distribution | Users actually use all three levels (not 90%+ Standard) | Almost everyone sends only Standard or only Strong |

Secondary but useful:
- % of users hitting daily spend cap (healthy range roughly 15–40%)
- Refund rate (too low = feels punitive; too high = Strong becomes cheap)

---

## 4. Lightweight A/B Testing Approach

Because we are Noddy, we do **not** build a complex experimentation platform on day one.

### Principles
- Test one change at a time
- Keep the control group clean
- Run long enough for the 7-day expiry cycle to complete (minimum ~10–14 days)
- Prefer simple random assignment at user level

### Practical Implementation (MVP-friendly)

**Option A — Simplest (recommended first)**
- Feature flag per user: `variant = "control" | "treatment"`
- On interest_sent and all downstream events, also log `variant`
- Compare the primary metrics above between the two groups
- No need for sophisticated stats at the start — look for clear, stable differences

**Option B — Slightly more structured**
- Pre-define 2–3 candidate tests in a small backlog
- Only start a new test when the previous one has a clear keep/kill decision
- Document every test in a simple log (date, hypothesis, change, result, decision)

### First recommended tests (in order)

1. **Badge wording test**  
   Control: “Interested / Highly interested / Strong interest”  
   Treatment: softer or more direct alternatives  
   Hypothesis: wording affects how recipients weight the signal

2. **Strong cost test**  
   Control: Strong = 5  
   Treatment: Strong = 4 (or 6)  
   Hypothesis: small cost change shifts usage and reciprocation without breaking the ladder

3. **Expiry window test**  
   Control: 7 days  
   Treatment: 5 days or 10 days  
   Hypothesis: shorter window increases urgency; longer window increases perceived fairness

---

## 5. Automation Opportunities (Later, not MVP)

Once the basic loop is running manually, we can add light automation:

- Daily or weekly digest that surfaces the primary metrics + any large movements
- Automatic flag when block/report rate on Strong exceeds a threshold
- Simple “test complete” reminder after 14 days
- Guardrail alerts (e.g. if overall reciprocation drops sharply after a change)

We do **not** need automated statistical significance testing or multi-armed bandits in the first version. Manual review of clear directional results is enough and keeps the process honest.

---

## 6. Decision Log Template (for every OODA cycle or A/B)

```
Date started:
Hypothesis:
Change made:
Primary metrics watched:
Result (after X days):
Decision: Keep / Reverse / Iterate
Notes:
```

Keep this log next to the event schema so every mechanical change is traceable.

---

## 7. Summary Recommendation

- Lock the current event schema (done).
- Run the Observe → Orient → Decide → Act loop weekly using the three primary metrics.
- Start with simple user-level feature flags for A/B tests.
- Change only one thing at a time.
- First tests should focus on badge wording and Strong cost — the two highest-leverage, lowest-risk variables.

This keeps the product learnable without turning the MVP into an experimentation science project.

---

## Status
Ready for review.  
Once you are happy with the approach, we can either lock this document or move to the next build artefact (copy rules, feature checklist, etc.).
