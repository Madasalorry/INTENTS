# INTENTS: Measurement Specification for the Testing Phase (Prompt 2, proposed)

Status: **approved 2026-11-01** (decisions 1–5, 7 and 8 approved as recommended; decision 6, the number of real testers, is still open and does not block Prompt 3). Implementation: Prompt 3. Builds on the Prompt 1 audit and the four fixes already pushed (`ec2f43a`…`b6224db`).
Governing rules: `CLAUDE.md` ("Don't optimise on the first analytics"; locked product rules). This spec adds **no product mechanic**, changes no cost, score, order, expiry or match rule, and shows nothing new to users.

---

## 0. What testing can and cannot tell us

**Purpose:** find out whether the mechanics and UX work *as intended* (do people find profiles, understand the three signals, use them, respond, talk), not to tune them.

**Constraints that shape every metric**
1. **Small, friendly, aware sample.** A closed beta of handpicked testers. Percentages from a handful of people are anecdotes, not rates.
2. **The demo population is fictional.** *(Updated 2026-11-01: some `demo-*` profiles are now autonomous, see `AUTOPILOT.md`; read the rest of this point and area 2.5 with that in mind. Their replies are scripted, labelled test data, and say nothing about preference.)* Originally: the 24 `demo-*` profiles never respond; nothing a tester sends to them can become a match. Anything about *responses, matches and conversations* therefore only exists where **a real tester acts on another real tester**, or on the seeded `sample-sam` interest (a fictional sender, tagged synthetic).
3. **The UI has no "sheet".** On a profile card the three levels are always visible and **one tap sends** (`ProfileCardView` → `LevelChoices` → `choose()`). So "displayed / selected / completed" maps to: *profile shown with the levels visible* → *level tapped* → *server accepted (`interest_sent`) or refused*. Hesitation is the time between "shown" and the tap, not a sheet that opens and closes.
4. **The list is sorted by compatibility**, so list position and compatibility move together. They cannot be separated by observation.
5. **7-day expiry** exceeds a short test: most interests will still be *pending*. Pending is **unresolved**, never "no response".
6. **No randomisation.** Everything is observational. Correlation is reported as correlation.

**Unit of analysis:** the **tester** (a real, non-synthetic account), not the event. Rates are shown pooled *and* as a median across testers, with the number of testers behind them, so one heavy user cannot define the picture.

**Always excluded from the main figures:** synthetic events (`isSyntheticEvent`: the `seed-*` interest, `sample-*`/`demo-*` actors). Shown in a separate, labelled panel where useful (see 6).

---

## 1. Rules for reading any number (apply to every area)

| Rule | Detail |
|---|---|
| Counts first | Every figure shows the raw count and the denominator (n) beside it. |
| Minimum for a percentage | Denominator < 10: show the count only, no %. 10–29: "very small sample". 30–99: "indicative". 100+: no label. |
| Tester spread | Also show how many distinct testers contribute. Fewer than 5: label "anecdotal". |
| Censoring | Interests younger than 7 days with no outcome are "pending", reported separately. |
| No conclusions | Dashboards describe. No automatic "winner", no thresholds that trigger a change. |
| Review window | Product questions are reviewed after the 2–4 week beta window, per `CLAUDE.md`. |
| Causation | Wording rule: "tends to occur with", never "causes" or "because of". |

---

## 2. The seven areas

Key: **E** essential · **S** useful secondary · **P** premature or unnecessary. Event status: ✅ exists today · 🔧 exists but needs a fix or extension · 🆕 new.

### 2.1 Discovery: are users finding relevant profiles?

| | |
|---|---|
| **Question** | Do testers get a workable list, look at it, and act on what they see? |
| **Events and information** | ✅ `profiles_displayed` (count) · 🔧 add **ordered profile ids and positions** shown · ✅ `profiles_filtered_out` (counts by reason) · ✅ `search_criteria_changed` (🔧 add old→new values for age range, distance, intent, deal-breaker, show-me) · ✅ `profile_viewed` (once per session per profile) · 🆕 `profile_skipped` (Next/Previous used without acting) · 🆕 `discover_empty` (empty state shown, with the reason: no photo / filtered out) · pool size at first display |
| **E metrics** | **Pool size** per tester at first Discover (distribution, % testers with fewer than 5 profiles) · **Hidden-by-reason** shares (photo / age / distance / intent / gender / other) · **Action rate per viewed profile**: interest, pass, skip, as shares of views · **Depth**: profiles viewed per session before the first action or exit |
| **S metrics** | Criteria changes per tester and direction (widened / narrowed) and the pool-size change that follows · Time from first sign-in to first interest · Repeat views of the same profile |
| **P** | A "relevance score" (there is no ground truth; action rate is only a proxy) · ranking-quality measures such as NDCG (far too little data) |
| **Could inform** | Whether defaults (age window, distance, show-me, deal-breakers) leave testers with too few profiles; whether onboarding should say more about who they will see. *Not* a change to sort order or scoring. |
| **Limitations / misreadings** | The pool is 24 fictional profiles plus other testers: a small pool is a property of the test, not of the product. Few views can mean "nobody suited me" or "I was done for today". Position bias: top-of-list profiles get most attention regardless of relevance. |

### 2.2 Engagement: which profiles attract attention, and why?

| | |
|---|---|
| **Question** | Which profiles get interest, passes or skips, and what do they have in common? |
| **Events and information** | Per-profile **exposures** (from 2.1) · 🆕 `profile_exit` with **dwell time** and what ended the view (interest / pass / next / previous / back / tab change / close) · **candidate attributes, banded and as at the time of viewing**: intent, age band, distance band, gender, has bio, prompt count, interest count, photo count, casual style · viewer attributes (intent, age band) · profile version (profile content changes and demo ids such as `demo-3` are re-used, so a profile needs a version marker) |
| **E metrics** | **Interest rate per profile** = interests ÷ exposures (counts below 10 exposures not shown as %) · **Concentration**: share of all interests going to the top fifth of profiles (descriptive spread) |
| **S metrics** | Interest / pass / skip share by attribute band (intent, age band, distance band, gender, content completeness) · Dwell by outcome (interest vs pass vs skip) · Tester-level: do testers favour the same few profiles? |
| **P** | Regression or model of "why" a profile attracts attention · photo-quality or appearance inference · attractiveness rankings |
| **Could inform** | Which profile fields testers appear to rely on (so onboarding can prompt for them), and whether the seed population is balanced. Not scoring weights. |
| **Limitations / misreadings** | **The demo profiles are hand-written, so their attributes are correlated by construction** (about 70% are short-term/FWB, ages and towns were chosen): an "effect" of one attribute cannot be separated from another. Position and compatibility are tied (see 2.4). Behaviour shows *what* is chosen, not *why*; reasons need conversation with testers. |

### 2.3 INTENTS allocation: how do users choose between the weights?

| | |
|---|---|
| **Question** | Do testers use all three levels, and what sits behind the choice? |
| **Events and information** | ✅ `interest_sent` (level, cost, position, list) · ✅ `tokens_spent` (balance and daily spend before/after) · ✅ `interest_choice_opened` = the **tap**, now with a correct balance · ✅ `daily_spend_limit_reached` · 🆕 `interest_rejected` for other refusals (insufficient balance, active interest, incoming interest, already matched), with the reason and balance · 🔧 `reciprocal` flag (already added) · **sequence in the day** (1st, 2nd… interest) and allowance remaining at the moment of choice · `tokens_granted` for every active day (fixed) · dwell from profile shown to tap (2.2) |
| **E metrics** | **Level mix** (Standard / High / Strong) overall *and per tester* (some testers will use one level only; both views matter) · **Allowance use**: tokens spent per active day, share of days that hit the cap, share of days ending with allowance unspent · **Level by allowance remaining** (e.g. 10–7, 6–4, 3–0) · **Refused attempts** by reason |
| **S metrics** | Level by the position / compatibility band / attribute band of the profile · First interest's level vs later ones · Replies (reciprocal) vs first-contact interests, reported separately · Time from view to tap by level |
| **P** | Price elasticity, "optimal" costs, revenue-style metrics, any test of different costs (costs are locked) |
| **Could inform** | Whether the 1 / 3 / 5 structure is *used* (if almost all sends are Standard, the signal is not differentiating, which is a copy or presentation question) and whether the daily cap is actually binding. |
| **Limitations / misreadings** | Allowance is scarce *by design*, so level choice is confounded with how many tokens are left. Each tester makes only a few decisions a day. A level can mean "I like them more" or "I have tokens to burn". Testers know it is a test and may try each level to see what happens (novelty, not preference). |

### 2.4 Compatibility: does it influence interest and engagement?

| | |
|---|---|
| **Question** | Do profiles ranked as more compatible tend to get more interest and attention? |
| **Events and information** | 🆕 **Compatibility band** for each (viewer, candidate) exposure, recorded **server-side for owner analytics only, never shown to users** · the locked inputs recorded as categories: **intent relationship** (same / one step / two steps / not sure / farther), age fit, distance band, activity band · list position · outcome (interest / pass / skip) and level |
| **E metrics** | **Interest rate by compatibility band** (3 bands per viewer's own list) · **Interest rate by intent relationship** (same / one step / two steps / not sure) · **Position vs compatibility check**: report how closely list position tracks compatibility, so a reader can see they cannot be separated |
| **S metrics** | Pass and skip rate by band · Level by band · Share of interests going to the top third of each list |
| **P** | Any causal claim; weight or threshold tuning (barred by the don't-optimise rule); reciprocal scoring (D4) and rotation (D5) evaluation, until beta data exists; match-prediction (demo profiles never reciprocate) |
| **Could inform** | The DISC-01 D4 / D5 review after 2–4 weeks: whether interest follows the ordering at all. No change to the locked score from the first data. |
| **Limitations / misreadings** | **Sorting itself creates the pattern**: high compatibility is shown first, so it gets more attention even if compatibility were irrelevant. Candidates deep in the list are rarely seen (selection). Compatibility has several inputs; a band hides which one matters. Fictional profiles do not respond, so "does compatibility lead to matches" cannot be answered yet. |

### 2.5 Matching: what happens after interest is expressed?

| | |
|---|---|
| **Question** | Where do interests end up, and do matches turn into conversations? |
| **Events and information** | Lifecycle with timestamps: ✅ `interest_sent` → ✅ `interest_received` (delivered) → ✅ `interest_opened` (🔧 once per interest) → ✅ `interest_dismissed` / ✅ `interest_reciprocated` + `match_created` / ✅ `interest_expired` / ✅ block / report. 🔧 **Events for silent status changes**: a sender's interest closed by the other person's block, a report that dismisses an interest or ends a match. ✅ `message_sent` (length, first-message flag) · ✅ `unmatch` · the `interests.status` column is the **source of truth for the final state** and events supply the timing |
| **E metrics** | **Outcome funnel of real tester→tester interests**: sent, opened, then one of reciprocated / dismissed / expired / blocked / pending (mutually exclusive, with "pending" kept separate) · **Match count and match rate** (matches ÷ resolved interests) · **Time to open and time to respond** (median, with n) · **Conversation start**: matches where both people have written, and time to first message |
| **S metrics** | Unmatch, block and report rates after a match · Messages per match (count and length only, never text) · Share of interests still pending at 7 days |
| **P** | Long-term retention, relationship outcomes, "match quality", anything that needs weeks of history |
| **Could inform** | Whether the mutual-only flow produces conversation at all; whether open-to-respond gaps suggest an Inbox presentation problem. The 7-day expiry stays as is (locked); it is observed, not tuned. |
| **Limitations / misreadings** | Demo profiles never respond, so **this area has data only when real testers send to each other**: with, say, 10 testers, a handful of matches is realistic and rates will be unstable. A match is not a "good outcome"; it only shows the flow completes. Right-censoring (see 0.5) will make early response rates look too low. |

### 2.6 Recipient behaviour: do recipients understand and respond to the signals?

| | |
|---|---|
| **Question** | Do recipients treat Interested / Highly interested / Strong interest differently? |
| **Events and information** | 🆕 `inbox_displayed` (interest ids, **badge word shown**, position) so "received" is separated from "seen" · ✅ `interest_opened` · ✅ `interest_dismissed` · ✅ `interest_reciprocated` (reply level) · ✅ block / report with level · ✅ expiry · recipient attributes · sender's level and inbox position (the +0 / +5 / +7 boost affects position) |
| **E metrics** | **Open rate and response rate (reciprocate or dismiss) by badge level**, real tester→tester only, each with n · **Time to open by level** |
| **S metrics** | Reply level vs received level (descriptive cross-tab) · Dismissal and safety rate by level · **Seed-stimulus panel**: every new tester receives the same fictional Strong interest from `sample-sam` (tagged synthetic). Open / dismiss / reciprocate rates for that one controlled stimulus can be shown **separately and labelled fictional**, as a consistent look at how people react to a Strong badge |
| **P** | Whether recipients "understand" the badges (behaviour cannot show comprehension); any claim that Strong signals "work better"; scoring changes |
| **Could inform** | Whether badge wording and Inbox presentation read as intended (copy and layout, not cost or boost). |
| **Limitations / misreadings** | **Level is chosen by the sender, so it carries the sender's interest, the profile's compatibility and the inbox boost**: a higher response to Strong may just reflect who tends to send Strong. Strong interests will be few. Comprehension needs a short conversation or question outside the system. The seeded interest comes from an obviously fictional sender, so it shows reaction to the badge, not to a person. |

### 2.7 UX: where do users hesitate, abandon or make unexpected choices?

| | |
|---|---|
| **Question** | Where does the first-time and repeat experience stall or surprise us? |
| **Events and information** | ✅ `sign_in` / `sign_in_failed` / `session_start` / `onboarding_completed` · 🆕 **onboarding step events** (step shown, step completed, photo upload attempted / failed) · 🆕 **screen views** (Discover / Inbox / Chat / You) · 🆕 `profile_skipped`, `profile_exit` with dwell (2.1, 2.2) · 🆕 `discover_empty`, `inbox_empty` · 🆕 `interest_rejected` and the on-screen note shown · 🆕 client error event (message category only) · 🆕 `sign_out` · coarse device class (mobile / desktop) and app release · **session sequence number** so event order is exact (many events in one transaction share a timestamp) · session end is **derived** (30 minutes idle), not an event |
| **E metrics** | **First-run funnel**: account created → profile complete → photo added → first Discover list → first profile viewed → first interest, with count and median time per step · **First-session outcome**: share of testers who view ≥1 profile and who act ≥1 time · **Refused-action rate** per tester · **Return rate**: testers active on ≥2 distinct UTC days |
| **S metrics** | Hesitation: time from profile shown to first action · Screen-to-screen flow · Empty-state exposure · Edits to profile or search after a first interest |
| **P** | Heatmaps, scroll depth, click tracking, session replay, A/B variants (`events.variant` stays unused until a test is designed) |
| **Could inform** | Where to fix friction: onboarding wording, empty states, error notes. These are UX and copy fixes, not rule changes. |
| **Limitations / misreadings** | Inactivity cannot be separated from "finished for today". Idle-based sessions blur when the page is backgrounded on a phone. Testers who know they are observed behave differently. Unexpected choices are *leads* to ask testers about, not findings. |

---

## 3. Data requirements behind the metrics (input to Prompt 3)

| # | Requirement | Status | Used by |
|---|---|---|---|
| D1 | Ordered ids and positions of every list shown (Discover and Inbox) | 🔧 extend | 2.1, 2.2, 2.4, 2.6 |
| D2 | `profile_exit` (dwell, ending action) and `profile_skipped` | 🆕 | 2.1, 2.2, 2.3, 2.7 |
| D3 | Pass event (the `passes` row exists, no event) | 🆕 | 2.1, 2.2, 2.4 |
| D4 | Exposure / send context: viewer + candidate intent, intent relationship, banded age / distance / activity, compatibility band, list size, profile version | 🆕 | 2.2, 2.3, 2.4 |
| D5 | `interest_rejected` with reason and balance | 🆕 | 2.3, 2.7 |
| D6 | `inbox_displayed` with badge and position; `interest_opened` once per interest | 🆕 / 🔧 | 2.5, 2.6 |
| D7 | Events for silent status changes (block / report closing interests or matches) | 🔧 | 2.5 |
| D8 | Onboarding step events; screen views; empty states; client errors; sign-out | 🆕 | 2.7 |
| D9 | Account type on every event (real / demo / synthetic) and demo seed version | 🔧 (partly done: synthetic tag, `demo_seeded`) | all |
| D10 | Per-session sequence number | 🆕 | 2.3, 2.5, 2.7 |
| D11 | Old→new values on `search_criteria_changed` | 🔧 | 2.1 |
| D12 | Daily grant for every active day (`tokens_granted`) | ✅ done | 2.3 |

Already in place and relied on: `tokens_spent` before/after values, `interest_sent` position and list, `match_created`, `message_sent` (length only), `interest_expired` / `tokens_refunded`, `profile_viewed`, `profiles_filtered_out`, `session_start`.

**Privacy for all of the above:** ids, counts, bands and enums only. No emails, passwords, tokens, message text, exact ages / locations, or raw compatibility scores. Compatibility is recorded as a band for the owner dashboard and is never shown to users (consistent with "never show compatibility scores").

---

## 4. Tiering summary

**Essential (build and verify first)**
Pool size and hidden-by-reason · action rate per viewed profile (interest / pass / skip) · interest rate per profile and concentration · level mix per tester · allowance use and cap hits · level by allowance remaining · refused attempts · interest rate by compatibility band and by intent relationship · interest outcome funnel (with pending) · match rate and time to open / respond · conversation start · open and response rate by badge level · first-run funnel · first-session outcome · return rate.

**Useful secondary**
Criteria changes and pool effect · dwell by outcome · attribute-band breakdowns · first-vs-later level · reply vs first-contact split · position-vs-compatibility check · post-match safety rates · seed-stimulus panel · hesitation latency · screen flow · empty-state exposure.

**Premature or unnecessary (do not build now)**
Relevance / ranking-quality scores · "why" models · price elasticity and cost optimisation · causal claims · weight tuning · reciprocal scoring and rotation evaluation (D4 / D5) · long-term retention and match quality · heatmaps, scroll depth, session replay · A/B variants · any external analytics service.

---

## 5. Decisions (2026-11-01)

1. Compatibility **band** on events, owner-only, never shown to users, no raw score: **approved**.
2. Snapshot of banded profile attributes at the time of viewing: **approved**.
3. Record old→new values on `search_criteria_changed`: **approved**.
4. First-party client events (dwell, screen views, skips, errors), no third party: **approved**.
5. Separate, labelled seed-stimulus panel for the `sample-sam` interest: **approved**.
6. Expected number of real testers: **open** (areas 2.5 and 2.6 stay descriptive until there are enough testers acting on each other).
7. Sample-size display rules (section 1): **approved**.
8. Short qualitative question set for testers, outside the app: **approved** (not a product feature).
