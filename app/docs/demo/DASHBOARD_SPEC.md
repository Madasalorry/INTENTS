# Owner Analytics Dashboard: layout and metric specification (Prompt 5, for review)

Status: **approved 2026-11-01** (all seven recommendations: tester labels with display name, 14-day default window with seed/reset shortcuts, replaces the old dashboard, tester→demo funnel kept apart, metrics CSV, all nine sections in one delivery, pre-0020 events included and marked "no context"). Implementation follows. Builds on the approved `MEASUREMENT_SPEC.md`, the events from migration 0020 (`docs/demo/EVENTS.md`) and the integrity checks (`intents-integrity.ts`). No schema change is needed. No external service, library or tracker is added.

**Principles.** Describe, don't conclude. Every number shows what it is made of. A small sample says so. The dashboard is owner-only and nothing from it ever reaches a user. It shows compatibility only as bands (never a score), so it stays inside `15_NO_BID_DESIGN_RULES` A8.

---

## 1. How numbers are shown (applies everywhere)

| Kind | Look | Meaning |
|---|---|---|
| **Observed** | plain number, label "Observed" | A count straight from events (or, for current state, a row count). |
| **Calculated** | number with a "Calculated" tag and **n / d underneath** (e.g. `38% · 5 of 13`) | A rate, share, median or other derivation. The formula is one tap away. |
| **Not enough data** | "—" and "needs 10" | Denominator under 10: the count is shown, the percentage is not. |

Sample labels follow the approved rules: 10–29 "very small sample", 30–99 "indicative", 100+ none; every metric also shows **how many testers** contribute, and under 5 testers it says "anecdotal". No arrows, no red/green, no ranking words, no generated "insights", no comparison to a target. Every metric tile shows a one-line **equation** below the value explaining what it counts (e.g. "sign_in events in the window"). A collapsible **Reading rules** note sits at the top (counts first, pending is not non-response, correlation is not cause, the compatibility ordering confound).

---

## 2. Layout (one column on a phone, 2–3 tile columns from 640 px; 393 × 852 is the reference)

```
┌ Owner analytics ──────────────────── [Export ▾]
│ Window: 18 Oct – 1 Nov (UTC)   Newest event 03:41
│ [Filters (3)]  Tester: all · Level: all · Test data: off   ← chips; full filters in a sheet on mobile
├ 0 Data quality ───────────── 2 warnings ▾        ← always first, expanded when anything is wrong
├ 1 Activity & first run ▾          (Q: who is using it, and where do new testers stall?)
├ 2 Discovery ▾                     (Q: are testers finding relevant profiles?)
├ 3 Engagement by profile ▾         (Q: which profiles attract attention?)
├ 4 Search & filters ▾              (Q: do testers change who they see?)
├ 5 INTENTS allocation ▾            (Q: how do they choose between 1 / 3 / 5?)
├ 6 Compatibility & interest ▾      (Q: does the ordering go with interest?)
├ 7 Interests & matches ▾           (Q: what happens after interest is sent?)
├ 8 Recipients ▾                    (Q: do the three signals get different responses?)
├ 9 Friction & errors ▾             (Q: where do people hesitate or hit trouble?)
└ Export ▾  Events CSV · Metrics CSV
```

Each section is a card: the **question** (from the spec), tiles and tables, then two quiet lines, **"How it's measured"** and **"What this can't show"** (taken from the spec's limitations). Tables scroll inside their card only (no horizontal page scroll). Touch targets are 44 px. Filters open as a bottom sheet on mobile. Bars use one colour with the value printed beside them. All wording goes through `src/lib/copy.ts`.

---

## 3. Filters

| Filter | Options | Applies to | Events without the field |
|---|---|---|---|
| **Date** | UTC from–to; default last 14 days; shortcuts "since last demo seed / reset" | everything | n/a |
| **Tester** | multi-select "Tester 1 (display name)"; default all real testers | everything with a user | n/a |
| **Test data** | on (default) / off (hide) | everything | tagged `synthetic`, `demo`, `sample` (count always shown in section 0 regardless of toggle) |
| **Relationship preference** (viewer's intent) | the six intents | list, view, interest, pass events | counted as "unknown" |
| **INTENTS weight** | Standard / High / Strong | allocation, interest, response sections | n/a |
| **Profile characteristics** (the other person) | age band, distance band, gender, has bio, intent relation, **compatibility band**, list (Discover / Inbox) | list, view, interest, pass events | events from before migration 0020 have no context: put in an "unknown" bucket and counted, never silently dropped |
| **Demo population version** | each `demo_seeded` config version | exposure and profile tables | n/a |

Filters live in the URL (owner-only), so a view can be reopened. A panel a filter doesn't apply to says "filter not applicable here" and shows how many events it ignored.

---

## 4. Metrics by section

**O** = Observed, **C** = Calculated. "Min" is the smallest denominator for showing a percentage (10).

### 0 Data quality (always first)
- **O:** events in window · synthetic (test-data) events in window, shown whichever way the toggle is · events from before the new fields (no context/session) · testers in window · newest event time · demo seeds/resets in window (date, profiles, forced?).
- **O (pass/fail, with ids):** the nine integrity checks (`integrityProblems`): balance out of range, interest without exactly one spend or sent record, expired without exactly one refund, refund for a non-expired interest, pending both ways, matched without a match, match without an interest each way, match without a created event. These read the *current* tables, so they say so.
- **C warnings (text, no judgement):** window shorter than 7 days (pending ≠ non-response) · fewer than 5 testers (anecdotal) · "N events had no context for the active filter".

### 1 Activity & first run
- **O:** testers active · sign-ins · failed sign-ins · sessions · device mix (`session_context`).
- **C:** average session minutes (30-minute idle rule) · **return rate** = testers active on ≥2 UTC days ÷ testers · sessions per tester (median).
- **First-run funnel** (per tester, in order): signed in → onboarding completed → photo saved → first Discover list with ≥1 profile → first profile viewed → first interest sent. **O** count at each step; **C** step-to-step % and median time between steps.

### 2 Discovery
- **O:** lists shown · empty lists by reason (no photo / filtered) · hidden-from-Discover totals by reason (photo, age, distance, intent, gender, other).
- **C:** **pool size** at each tester's first non-empty list (median, min, max) · testers with fewer than 5 · hidden-by-reason shares · **what ended each profile view** (interest, pass, next/previous = skip, back, tab, other) as shares of views · profiles viewed per session (median) · dwell by ending (median).

### 3 Engagement by profile
- Table grouped by **profile and profile version** (an edited or reseeded `demo-3` is a separate row, labelled "earlier version"). **O:** times listed, viewed, interest, pass, skip. **C:** interest rate (shown only from 10 views) · **concentration**: share of interests going to the most-viewed fifth.
- Breakdown by attribute band (intent relation, age band, distance band, gender, has bio): same counts and rate, with the spec's warning that the demo profiles' attributes are correlated by construction.

### 4 Search & filters
- **O:** search changes by field · testers who changed anything. **C:** direction (widened / narrowed) from the recorded old→new values · pool size on the list before and after a change (counts).

### 5 INTENTS allocation
- **O:** interests by level (pooled and **per tester**, counts) · tokens spent · cap hits · **refused attempts by reason**.
- **C:** level shares · tokens per active day · days ending with allowance unspent · **level by allowance remaining** (10–7, 6–4, 3–0) cross-tab with counts · replies vs first-contact interests reported separately.

### 6 Compatibility & interest
- Grouped by **compatibility band** and by **intent relation**. **O:** viewed, interest, pass, skip. **C:** interest rate (min 10) · level by band · **position vs band check**: share of high band in positions 1–3 vs later, printed next to every band table so the ordering confound is visible. Reminder line: ordering and attention move together; this does not show cause.

### 7 Interests & matches
- Two funnels, never mixed: **tester → tester** (default) and **tester → demo profile** (passive, so expected to stay pending or expire; since 2026-11-01 some demo profiles are autonomous and answer on a script, see `AUTOPILOT.md`, so this funnel is plumbing, not preference). Outcomes come from **events**, not from the `interests` table, so they survive a demo reset.
- **O:** sent · shown in recipient's Inbox · opened · then exactly one of replied / dismissed / blocked or closed / expired / **pending (no outcome yet, shown separately)** · matches · matches where both people wrote · unmatches / blocks / reports after a match.
- **C:** shares of resolved interests (min 10) · median time to open · median time to respond · median time to first message.

### 8 Recipients
- By badge level, **tester → tester only**. **O:** delivered · seen in Inbox · opened · replied · dismissed · blocked/reported. **C:** open and response rates (min 10) · median time to open.
- **Seed-stimulus panel, labelled "fictional sender":** the `sample-sam` Strong interest every new tester receives: received, seen, opened, replied, dismissed, expired. Counts and rates are shown on their own and never added to the main figures.

### 9 Friction & errors
- **O:** onboarding refusals by error · photo failures · client errors by category · empty-state views · refused sends by reason (same data as section 5) · sign-outs · screen views by screen.
- **C:** refused-action rate per tester (median) · dwell distribution (median, quartiles) · exits by reason.

---

## 5. Keeping history when demo profiles are regenerated

- Everything is computed from `events` (append-only, never touched by reset) and the context snapshots on them, **never from live profile rows**. A reset or re-seed therefore cannot change an earlier figure.
- `demo_seeded` / `demo_reset` events appear as dated markers in the window header and in section 0, and drive the "population version" filter (events belong to the most recent seed before them).
- Interest outcomes use events, because a forced reset deletes the interest rows. Section 0's table checks are labelled "current data".
- Profile names are shown only for the current version of a profile; earlier versions show the id and "earlier version".

## 6. Export (owner-only, `no-store`, filters applied)

1. **Events CSV** (existing columns plus `seq`, `session_id`, `account_type`, `synthetic`), now honouring the date and tester filters.
2. **Metrics CSV:** one row per displayed metric: `section, metric, kind (observed|calculated), numerator, denominator, value, testers, sample_status, filters, window_from, window_to, generated_at`. The numbers in the file are exactly the ones on screen.

CSV cells starting `= + - @` stay neutralised.

## 7. Build and test plan (after approval)

1. **Pure metrics module** (`intents-metrics.ts`) with the sample-size rules built into every metric; tests from small hand-written event sets, including the "10 / 5 testers" boundaries.
2. **Server function** with validated filters; owner-only via `requireOwner`; reads the window with the existing indexes. No caching; a window over about 100,000 events asks you to narrow it.
3. **Page** rebuilt in the sections above, wording in `copy.ts`; the old tiles map into the new sections (the old "Opened, not sent" tile is dropped: since the levels became inline it reads near zero).
4. **Tests:** testers get 403 on page, data and both CSVs; filters change the right sections and report ignored events; test data is shown by default, can be hidden, and is always counted (#78); **a demo reset or re-seed leaves every figure unchanged**; funnels count pending separately; CSV rows equal on-screen numbers; the old dashboard tests updated.
5. **Browser check** at 393 × 852, 384 × 824 and 412 × 914 and at 700 px height, no horizontal page scroll, with a database seeded by a scripted tester journey.

Size: one new lib file, one server function, one page rewrite, two CSV routes, about 60 copy keys, no migration.

---
