# E2E Test Failures & Diagnostics

Auto-generated knowledge base of e2e test failures, patterns, and recovery steps.
Updated after each test run via `e2e/lib/capture-failures.mjs`.

**Last updated:** 2026-11-28T14:19:55.391Z
**Total runs:** 1
**Active patterns:** 14
**Resolved:** 0

---

## Quick Reference: Known Failure Patterns

### mechanics

- **Discover order is compatibility only: spending more never changes who is shown or where** (⚠️ OPEN)
  - Occurrences: 2 | Last: 2026-11-28
  - Type: timeout
  - Error: `[31mTest timeout of 60000ms exceeded.[39m`
  - 📝 Timeout or waiting issue - check server responsiveness, page load times, or selector waits

- **a recipient keeps full control: a Strong interest guarantees no response, no match, no refund and no notice** (⚠️ OPEN)
  - Occurrences: 1 | Last: 2026-11-28
  - Type: timeout
  - Error: `Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

 `
  - 📝 Timeout or waiting issue - check server responsiveness, page load times, or selector waits

- **ties on compatibility: Discover puts the most recently updated profile first, and the Inbox the newest interest** (⚠️ OPEN)
  - Occurrences: 1 | Last: 2026-11-28
  - Type: timeout
  - Error: `Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

 `
  - 📝 Timeout or waiting issue - check server responsiveness, page load times, or selector waits

### browser

- **sign-up, notice, onboarding, sign-out and sign-in are recorded once and attributed to the right session** (⚠️ OPEN)
  - Occurrences: 2 | Last: 2026-11-28
  - Type: timeout
  - Error: `Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

 `
  - 📝 Timeout or waiting issue - check server responsiveness, page load times, or selector waits

- **profile discovery and viewing: the list, its order, view events and the filtered-out counts all match the rules** (⚠️ OPEN)
  - Occurrences: 2 | Last: 2026-11-28
  - Type: timeout
  - Error: `Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

 `
  - 📝 Timeout or waiting issue - check server responsiveness, page load times, or selector waits

- **one sender allocates at every level: costs, balance, stored rows and analytics agree** (⚠️ OPEN)
  - Occurrences: 2 | Last: 2026-11-28
  - Type: timeout
  - Error: `Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

 `
  - 📝 Timeout or waiting issue - check server responsiveness, page load times, or selector waits

- **interest received, opened, answered with interest back: a match, a conversation, an unmatch - and every record agrees** (⚠️ OPEN)
  - Occurrences: 3 | Last: 2026-11-28
  - Type: timeout
  - Error: `Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

 `
  - 📝 Timeout or waiting issue - check server responsiveness, page load times, or selector waits

- **a whole session from sign-in to sign-out: every event is in the right session, in order, and nothing is written after sign-out** (⚠️ OPEN)
  - Occurrences: 2 | Last: 2026-11-28
  - Type: timeout
  - Error: `Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

 `
  - 📝 Timeout or waiting issue - check server responsiveness, page load times, or selector waits

- **a bot opens to a real tester: real cost, once, in the Inbox as a badge, and set apart as test data** (⚠️ OPEN)
  - Occurrences: 7 | Last: 2026-11-28
  - Type: timeout
  - Error: `Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

 `
  - 📝 Timeout or waiting issue - check server responsiveness, page load times, or selector waits

- **dismissed list: a dismissal moves the person to the foot of the recipient's own Inbox, struck through, with no actions, and nobody else sees anything** (⚠️ OPEN)
  - Occurrences: 2 | Last: 2026-11-28
  - Type: timeout
  - Error: `Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

 `
  - 📝 Timeout or waiting issue - check server responsiveness, page load times, or selector waits

- **Block from the Inbox asks first: Not now changes nothing; Block blocks quietly, with no refund** (⚠️ OPEN)
  - Occurrences: 1 | Last: 2026-11-28
  - Type: timeout
  - Error: `Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

 `
  - 📝 Timeout or waiting issue - check server responsiveness, page load times, or selector waits

- **Casual wording on You: on opens the styles, a pick saves, off clears, an intent change resets it** (⚠️ OPEN)
  - Occurrences: 1 | Last: 2026-11-28
  - Type: timeout
  - Error: `Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

 `
  - 📝 Timeout or waiting issue - check server responsiveness, page load times, or selector waits

- **an old local copy of a published design does not override the server on load** (⚠️ OPEN)
  - Occurrences: 1 | Last: 2026-11-28
  - Type: timeout
  - Error: `Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

 `
  - 📝 Timeout or waiting issue - check server responsiveness, page load times, or selector waits

### audit

- **a tester who is not the owner cannot open the dashboard or either export** (⚠️ OPEN)
  - Occurrences: 1 | Last: 2026-11-28
  - Type: timeout
  - Error: `Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

 `
  - 📝 Timeout or waiting issue - check server responsiveness, page load times, or selector waits

---

## Detailed Failure Log

### mechanics/ordering-and-visibility.spec.ts › Discover order is compatibility only: spending more never changes who is shown or where

- **Project:** mechanics
- **First seen:** 2026-11-28T14:19:55.391Z
- **Last seen:** 2026-11-28T14:19:55.391Z
- **Occurrences:** 2

**Error Messages:**

```
[31mTest timeout of 60000ms exceeded.[39m
```

```text
Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

   at ../lib/tester.ts:55

  53 |     const used = new Set((await q(`select lower(email) as e from "user"`)).map((r) => r.e as string));
  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));
> 55 |   
```

**Diagnostic Flags:**
- timeout: yes

**Diagnostic Notes:**
- Timeout or waiting issue - check server responsiveness, page load times, or selector waits

**Keywords:** discover, order, compatibility, only, spending, more, never, changes, shown, where

**Status:** Open - needs investigation

### mechanics/ordering-and-visibility.spec.ts › a recipient keeps full control: a Strong interest guarantees no response, no match, no refund and no notice

- **Project:** mechanics
- **First seen:** 2026-11-28T14:19:55.391Z
- **Last seen:** 2026-11-28T14:19:55.391Z
- **Occurrences:** 1

**Error Messages:**

```text
Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

   at ../lib/tester.ts:55

  53 |     const used = new Set((await q(`select lower(email) as e from "user"`)).map((r) => r.e as string));
  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));
> 55 |   
```

**Diagnostic Flags:**
- timeout: yes

**Diagnostic Notes:**
- Timeout or waiting issue - check server responsiveness, page load times, or selector waits

**Keywords:** q, lower, map, find, has, add, recipient, keeps, full, control

**Status:** Open - needs investigation

### mechanics/tie-breaks.spec.ts › ties on compatibility: Discover puts the most recently updated profile first, and the Inbox the newest interest

- **Project:** mechanics
- **First seen:** 2026-11-28T14:19:55.391Z
- **Last seen:** 2026-11-28T14:19:55.391Z
- **Occurrences:** 1

**Error Messages:**

```text
Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

   at ../lib/tester.ts:55

  53 |     const used = new Set((await q(`select lower(email) as e from "user"`)).map((r) => r.e as string));
  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));
> 55 |   
```

**Diagnostic Flags:**
- timeout: yes

**Diagnostic Notes:**
- Timeout or waiting issue - check server responsiveness, page load times, or selector waits

**Keywords:** q, lower, map, find, has, add, ties, compatibility, discover, puts

**Status:** Open - needs investigation

### browser/01-auth.spec.ts › sign-up, notice, onboarding, sign-out and sign-in are recorded once and attributed to the right session

- **Project:** browser
- **First seen:** 2026-11-28T14:19:55.391Z
- **Last seen:** 2026-11-28T14:19:55.391Z
- **Occurrences:** 2

**Error Messages:**

```text
Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

   at ../lib/tester.ts:55

  53 |     const used = new Set((await q(`select lower(email) as e from "user"`)).map((r) => r.e as string));
  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));
> 55 |   
```

**Diagnostic Flags:**
- timeout: yes

**Diagnostic Notes:**
- Timeout or waiting issue - check server responsiveness, page load times, or selector waits

**Keywords:** q, lower, map, find, has, add, sign, notice, onboarding, recorded

**Status:** Open - needs investigation

### browser/02-discovery.spec.ts › profile discovery and viewing: the list, its order, view events and the filtered-out counts all match the rules

- **Project:** browser
- **First seen:** 2026-11-28T14:19:55.391Z
- **Last seen:** 2026-11-28T14:19:55.391Z
- **Occurrences:** 2

**Error Messages:**

```text
Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

   at ../lib/tester.ts:55

  53 |     const used = new Set((await q(`select lower(email) as e from "user"`)).map((r) => r.e as string));
  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));
> 55 |   
```

**Diagnostic Flags:**
- timeout: yes

**Diagnostic Notes:**
- Timeout or waiting issue - check server responsiveness, page load times, or selector waits

**Keywords:** q, lower, map, find, has, add, profile, discovery, viewing, list

**Status:** Open - needs investigation

### browser/03-allocation.spec.ts › one sender allocates at every level: costs, balance, stored rows and analytics agree

- **Project:** browser
- **First seen:** 2026-11-28T14:19:55.391Z
- **Last seen:** 2026-11-28T14:19:55.391Z
- **Occurrences:** 2

**Error Messages:**

```text
Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

   at ../lib/tester.ts:55

  53 |     const used = new Set((await q(`select lower(email) as e from "user"`)).map((r) => r.e as string));
  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));
> 55 |   
```

**Diagnostic Flags:**
- timeout: yes

**Diagnostic Notes:**
- Timeout or waiting issue - check server responsiveness, page load times, or selector waits

**Keywords:** q, lower, map, find, has, add, sender, allocates, every, level

**Status:** Open - needs investigation

### browser/04-recipient.spec.ts › interest received, opened, answered with interest back: a match, a conversation, an unmatch - and every record agrees

- **Project:** browser
- **First seen:** 2026-11-28T14:19:55.391Z
- **Last seen:** 2026-11-28T14:19:55.391Z
- **Occurrences:** 3

**Error Messages:**

```text
Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

   at ../lib/tester.ts:55

  53 |     const used = new Set((await q(`select lower(email) as e from "user"`)).map((r) => r.e as string));
  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));
> 55 |   
```

**Diagnostic Flags:**
- timeout: yes

**Diagnostic Notes:**
- Timeout or waiting issue - check server responsiveness, page load times, or selector waits

**Keywords:** q, lower, map, find, has, add, interest, received, opened, answered

**Status:** Open - needs investigation

### browser/05-session.spec.ts › a whole session from sign-in to sign-out: every event is in the right session, in order, and nothing is written after sign-out

- **Project:** browser
- **First seen:** 2026-11-28T14:19:55.391Z
- **Last seen:** 2026-11-28T14:19:55.391Z
- **Occurrences:** 2

**Error Messages:**

```text
Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

   at ../lib/tester.ts:55

  53 |     const used = new Set((await q(`select lower(email) as e from "user"`)).map((r) => r.e as string));
  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));
> 55 |   
```

**Diagnostic Flags:**
- timeout: yes

**Diagnostic Notes:**
- Timeout or waiting issue - check server responsiveness, page load times, or selector waits

**Keywords:** q, lower, map, find, has, add, whole, session, from, sign

**Status:** Open - needs investigation

### browser/06-autopilot.spec.ts › a bot opens to a real tester: real cost, once, in the Inbox as a badge, and set apart as test data

- **Project:** browser
- **First seen:** 2026-11-28T14:19:55.391Z
- **Last seen:** 2026-11-28T14:19:55.391Z
- **Occurrences:** 7

**Error Messages:**

```text
Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

   at ../lib/tester.ts:55

  53 |     const used = new Set((await q(`select lower(email) as e from "user"`)).map((r) => r.e as string));
  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));
> 55 |   
```

**Diagnostic Flags:**
- timeout: yes

**Diagnostic Notes:**
- Timeout or waiting issue - check server responsiveness, page load times, or selector waits

**Keywords:** q, lower, map, find, has, add, opens, real, tester, cost

**Status:** Open - needs investigation

### browser/06-dismissed-list.spec.ts › dismissed list: a dismissal moves the person to the foot of the recipient's own Inbox, struck through, with no actions, and nobody else sees anything

- **Project:** browser
- **First seen:** 2026-11-28T14:19:55.391Z
- **Last seen:** 2026-11-28T14:19:55.391Z
- **Occurrences:** 2

**Error Messages:**

```text
Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

   at ../lib/tester.ts:55

  53 |     const used = new Set((await q(`select lower(email) as e from "user"`)).map((r) => r.e as string));
  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));
> 55 |   
```

**Diagnostic Flags:**
- timeout: yes

**Diagnostic Notes:**
- Timeout or waiting issue - check server responsiveness, page load times, or selector waits

**Keywords:** q, lower, map, find, has, add, dismissed, list, dismissal, moves

**Status:** Open - needs investigation

### browser/07-safety-confirm.spec.ts › Block from the Inbox asks first: Not now changes nothing; Block blocks quietly, with no refund

- **Project:** browser
- **First seen:** 2026-11-28T14:19:55.391Z
- **Last seen:** 2026-11-28T14:19:55.391Z
- **Occurrences:** 1

**Error Messages:**

```text
Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

   at ../lib/tester.ts:55

  53 |     const used = new Set((await q(`select lower(email) as e from "user"`)).map((r) => r.e as string));
  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));
> 55 |   
```

**Diagnostic Flags:**
- timeout: yes

**Diagnostic Notes:**
- Timeout or waiting issue - check server responsiveness, page load times, or selector waits

**Keywords:** q, lower, map, find, has, add, block, from, inbox, asks

**Status:** Open - needs investigation

### browser/08-casual-wording.spec.ts › Casual wording on You: on opens the styles, a pick saves, off clears, an intent change resets it

- **Project:** browser
- **First seen:** 2026-11-28T14:19:55.391Z
- **Last seen:** 2026-11-28T14:19:55.391Z
- **Occurrences:** 1

**Error Messages:**

```text
Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

   at ../lib/tester.ts:55

  53 |     const used = new Set((await q(`select lower(email) as e from "user"`)).map((r) => r.e as string));
  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));
> 55 |   
```

**Diagnostic Flags:**
- timeout: yes

**Diagnostic Notes:**
- Timeout or waiting issue - check server responsiveness, page load times, or selector waits

**Keywords:** q, lower, map, find, has, add, casual, wording, opens, styles

**Status:** Open - needs investigation

### browser/09-published-design-bridge.spec.ts › an old local copy of a published design does not override the server on load

- **Project:** browser
- **First seen:** 2026-11-28T14:19:55.391Z
- **Last seen:** 2026-11-28T14:19:55.391Z
- **Occurrences:** 1

**Error Messages:**

```text
Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

   at ../lib/tester.ts:55

  53 |     const used = new Set((await q(`select lower(email) as e from "user"`)).map((r) => r.e as string));
  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));
> 55 |   
```

**Diagnostic Flags:**
- timeout: yes

**Diagnostic Notes:**
- Timeout or waiting issue - check server responsiveness, page load times, or selector waits

**Keywords:** q, lower, map, find, has, add, local, copy, published, design

**Status:** Open - needs investigation

### audit/dashboard-cross-check.spec.ts › a tester who is not the owner cannot open the dashboard or either export

- **Project:** audit
- **First seen:** 2026-11-28T14:19:55.391Z
- **Last seen:** 2026-11-28T14:19:55.391Z
- **Occurrences:** 1

**Error Messages:**

```text
Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.

   at ../lib/tester.ts:55

  53 |     const used = new Set((await q(`select lower(email) as e from "user"`)).map((r) => r.e as string));
  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));
> 55 |   
```

**Diagnostic Flags:**
- timeout: yes

**Diagnostic Notes:**
- Timeout or waiting issue - check server responsiveness, page load times, or selector waits

**Keywords:** q, lower, map, find, has, add, tester, owner, cannot, open

**Status:** Open - needs investigation


---
{
  "entries": [
    {
      "test": "Discover order is compatibility only: spending more never changes who is shown or where",
      "file": "mechanics/ordering-and-visibility.spec.ts",
      "project": "mechanics",
      "firstSeen": "2026-11-28T14:19:55.391Z",
      "lastSeen": "2026-11-28T14:19:55.391Z",
      "occurrences": 2,
      "errorMessages": [
        "\u001b[31mTest timeout of 60000ms exceeded.\u001b[39m",
        "Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\n\n   at ../lib/tester.ts:55\n\n  53 |     const used = new Set((await q(`select lower(email) as e from \"user\"`)).map((r) => r.e as string));\n  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));\n> 55 |     if (!free) throw new Error(\"The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\");\n     |                      ^\n  56 |     claimed.add(free);\n  57 |     return free;\n  58 |   });\n    at /home/user/INTENTS/app/e2e/lib/tester.ts:55:22"
      ],
      "keywords": [
        "discover",
        "order",
        "compatibility",
        "only",
        "spending",
        "more",
        "never",
        "changes",
        "shown",
        "where"
      ],
      "diagnosticFlags": {
        "timeout": true,
        "assertion": false,
        "network": false,
        "database": false,
        "flaky": false
      },
      "notes": [
        "Timeout or waiting issue - check server responsiveness, page load times, or selector waits"
      ],
      "resolution": null
    },
    {
      "test": "a recipient keeps full control: a Strong interest guarantees no response, no match, no refund and no notice",
      "file": "mechanics/ordering-and-visibility.spec.ts",
      "project": "mechanics",
      "firstSeen": "2026-11-28T14:19:55.391Z",
      "lastSeen": "2026-11-28T14:19:55.391Z",
      "occurrences": 1,
      "errorMessages": [
        "Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\n\n   at ../lib/tester.ts:55\n\n  53 |     const used = new Set((await q(`select lower(email) as e from \"user\"`)).map((r) => r.e as string));\n  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));\n> 55 |     if (!free) throw new Error(\"The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\");\n     |                      ^\n  56 |     claimed.add(free);\n  57 |     return free;\n  58 |   });\n    at /home/user/INTENTS/app/e2e/lib/tester.ts:55:22"
      ],
      "keywords": [
        "q",
        "lower",
        "map",
        "find",
        "has",
        "add",
        "recipient",
        "keeps",
        "full",
        "control"
      ],
      "diagnosticFlags": {
        "timeout": true,
        "assertion": false,
        "network": false,
        "database": false,
        "flaky": false
      },
      "notes": [
        "Timeout or waiting issue - check server responsiveness, page load times, or selector waits"
      ],
      "resolution": null
    },
    {
      "test": "ties on compatibility: Discover puts the most recently updated profile first, and the Inbox the newest interest",
      "file": "mechanics/tie-breaks.spec.ts",
      "project": "mechanics",
      "firstSeen": "2026-11-28T14:19:55.391Z",
      "lastSeen": "2026-11-28T14:19:55.391Z",
      "occurrences": 1,
      "errorMessages": [
        "Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\n\n   at ../lib/tester.ts:55\n\n  53 |     const used = new Set((await q(`select lower(email) as e from \"user\"`)).map((r) => r.e as string));\n  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));\n> 55 |     if (!free) throw new Error(\"The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\");\n     |                      ^\n  56 |     claimed.add(free);\n  57 |     return free;\n  58 |   });\n    at /home/user/INTENTS/app/e2e/lib/tester.ts:55:22"
      ],
      "keywords": [
        "q",
        "lower",
        "map",
        "find",
        "has",
        "add",
        "ties",
        "compatibility",
        "discover",
        "puts"
      ],
      "diagnosticFlags": {
        "timeout": true,
        "assertion": false,
        "network": false,
        "database": false,
        "flaky": false
      },
      "notes": [
        "Timeout or waiting issue - check server responsiveness, page load times, or selector waits"
      ],
      "resolution": null
    },
    {
      "test": "sign-up, notice, onboarding, sign-out and sign-in are recorded once and attributed to the right session",
      "file": "browser/01-auth.spec.ts",
      "project": "browser",
      "firstSeen": "2026-11-28T14:19:55.391Z",
      "lastSeen": "2026-11-28T14:19:55.391Z",
      "occurrences": 2,
      "errorMessages": [
        "Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\n\n   at ../lib/tester.ts:55\n\n  53 |     const used = new Set((await q(`select lower(email) as e from \"user\"`)).map((r) => r.e as string));\n  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));\n> 55 |     if (!free) throw new Error(\"The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\");\n     |                      ^\n  56 |     claimed.add(free);\n  57 |     return free;\n  58 |   });\n    at /home/user/INTENTS/app/e2e/lib/tester.ts:55:22"
      ],
      "keywords": [
        "q",
        "lower",
        "map",
        "find",
        "has",
        "add",
        "sign",
        "notice",
        "onboarding",
        "recorded"
      ],
      "diagnosticFlags": {
        "timeout": true,
        "assertion": false,
        "network": false,
        "database": false,
        "flaky": false
      },
      "notes": [
        "Timeout or waiting issue - check server responsiveness, page load times, or selector waits"
      ],
      "resolution": null
    },
    {
      "test": "profile discovery and viewing: the list, its order, view events and the filtered-out counts all match the rules",
      "file": "browser/02-discovery.spec.ts",
      "project": "browser",
      "firstSeen": "2026-11-28T14:19:55.391Z",
      "lastSeen": "2026-11-28T14:19:55.391Z",
      "occurrences": 2,
      "errorMessages": [
        "Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\n\n   at ../lib/tester.ts:55\n\n  53 |     const used = new Set((await q(`select lower(email) as e from \"user\"`)).map((r) => r.e as string));\n  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));\n> 55 |     if (!free) throw new Error(\"The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\");\n     |                      ^\n  56 |     claimed.add(free);\n  57 |     return free;\n  58 |   });\n    at /home/user/INTENTS/app/e2e/lib/tester.ts:55:22"
      ],
      "keywords": [
        "q",
        "lower",
        "map",
        "find",
        "has",
        "add",
        "profile",
        "discovery",
        "viewing",
        "list"
      ],
      "diagnosticFlags": {
        "timeout": true,
        "assertion": false,
        "network": false,
        "database": false,
        "flaky": false
      },
      "notes": [
        "Timeout or waiting issue - check server responsiveness, page load times, or selector waits"
      ],
      "resolution": null
    },
    {
      "test": "one sender allocates at every level: costs, balance, stored rows and analytics agree",
      "file": "browser/03-allocation.spec.ts",
      "project": "browser",
      "firstSeen": "2026-11-28T14:19:55.391Z",
      "lastSeen": "2026-11-28T14:19:55.391Z",
      "occurrences": 2,
      "errorMessages": [
        "Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\n\n   at ../lib/tester.ts:55\n\n  53 |     const used = new Set((await q(`select lower(email) as e from \"user\"`)).map((r) => r.e as string));\n  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));\n> 55 |     if (!free) throw new Error(\"The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\");\n     |                      ^\n  56 |     claimed.add(free);\n  57 |     return free;\n  58 |   });\n    at /home/user/INTENTS/app/e2e/lib/tester.ts:55:22"
      ],
      "keywords": [
        "q",
        "lower",
        "map",
        "find",
        "has",
        "add",
        "sender",
        "allocates",
        "every",
        "level"
      ],
      "diagnosticFlags": {
        "timeout": true,
        "assertion": false,
        "network": false,
        "database": false,
        "flaky": false
      },
      "notes": [
        "Timeout or waiting issue - check server responsiveness, page load times, or selector waits"
      ],
      "resolution": null
    },
    {
      "test": "interest received, opened, answered with interest back: a match, a conversation, an unmatch - and every record agrees",
      "file": "browser/04-recipient.spec.ts",
      "project": "browser",
      "firstSeen": "2026-11-28T14:19:55.391Z",
      "lastSeen": "2026-11-28T14:19:55.391Z",
      "occurrences": 3,
      "errorMessages": [
        "Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\n\n   at ../lib/tester.ts:55\n\n  53 |     const used = new Set((await q(`select lower(email) as e from \"user\"`)).map((r) => r.e as string));\n  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));\n> 55 |     if (!free) throw new Error(\"The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\");\n     |                      ^\n  56 |     claimed.add(free);\n  57 |     return free;\n  58 |   });\n    at /home/user/INTENTS/app/e2e/lib/tester.ts:55:22"
      ],
      "keywords": [
        "q",
        "lower",
        "map",
        "find",
        "has",
        "add",
        "interest",
        "received",
        "opened",
        "answered"
      ],
      "diagnosticFlags": {
        "timeout": true,
        "assertion": false,
        "network": false,
        "database": false,
        "flaky": false
      },
      "notes": [
        "Timeout or waiting issue - check server responsiveness, page load times, or selector waits"
      ],
      "resolution": null
    },
    {
      "test": "a whole session from sign-in to sign-out: every event is in the right session, in order, and nothing is written after sign-out",
      "file": "browser/05-session.spec.ts",
      "project": "browser",
      "firstSeen": "2026-11-28T14:19:55.391Z",
      "lastSeen": "2026-11-28T14:19:55.391Z",
      "occurrences": 2,
      "errorMessages": [
        "Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\n\n   at ../lib/tester.ts:55\n\n  53 |     const used = new Set((await q(`select lower(email) as e from \"user\"`)).map((r) => r.e as string));\n  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));\n> 55 |     if (!free) throw new Error(\"The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\");\n     |                      ^\n  56 |     claimed.add(free);\n  57 |     return free;\n  58 |   });\n    at /home/user/INTENTS/app/e2e/lib/tester.ts:55:22"
      ],
      "keywords": [
        "q",
        "lower",
        "map",
        "find",
        "has",
        "add",
        "whole",
        "session",
        "from",
        "sign"
      ],
      "diagnosticFlags": {
        "timeout": true,
        "assertion": false,
        "network": false,
        "database": false,
        "flaky": false
      },
      "notes": [
        "Timeout or waiting issue - check server responsiveness, page load times, or selector waits"
      ],
      "resolution": null
    },
    {
      "test": "a bot opens to a real tester: real cost, once, in the Inbox as a badge, and set apart as test data",
      "file": "browser/06-autopilot.spec.ts",
      "project": "browser",
      "firstSeen": "2026-11-28T14:19:55.391Z",
      "lastSeen": "2026-11-28T14:19:55.391Z",
      "occurrences": 7,
      "errorMessages": [
        "Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\n\n   at ../lib/tester.ts:55\n\n  53 |     const used = new Set((await q(`select lower(email) as e from \"user\"`)).map((r) => r.e as string));\n  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));\n> 55 |     if (!free) throw new Error(\"The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\");\n     |                      ^\n  56 |     claimed.add(free);\n  57 |     return free;\n  58 |   });\n    at /home/user/INTENTS/app/e2e/lib/tester.ts:55:22"
      ],
      "keywords": [
        "q",
        "lower",
        "map",
        "find",
        "has",
        "add",
        "opens",
        "real",
        "tester",
        "cost"
      ],
      "diagnosticFlags": {
        "timeout": true,
        "assertion": false,
        "network": false,
        "database": false,
        "flaky": false
      },
      "notes": [
        "Timeout or waiting issue - check server responsiveness, page load times, or selector waits"
      ],
      "resolution": null
    },
    {
      "test": "dismissed list: a dismissal moves the person to the foot of the recipient's own Inbox, struck through, with no actions, and nobody else sees anything",
      "file": "browser/06-dismissed-list.spec.ts",
      "project": "browser",
      "firstSeen": "2026-11-28T14:19:55.391Z",
      "lastSeen": "2026-11-28T14:19:55.391Z",
      "occurrences": 2,
      "errorMessages": [
        "Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\n\n   at ../lib/tester.ts:55\n\n  53 |     const used = new Set((await q(`select lower(email) as e from \"user\"`)).map((r) => r.e as string));\n  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));\n> 55 |     if (!free) throw new Error(\"The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\");\n     |                      ^\n  56 |     claimed.add(free);\n  57 |     return free;\n  58 |   });\n    at /home/user/INTENTS/app/e2e/lib/tester.ts:55:22"
      ],
      "keywords": [
        "q",
        "lower",
        "map",
        "find",
        "has",
        "add",
        "dismissed",
        "list",
        "dismissal",
        "moves"
      ],
      "diagnosticFlags": {
        "timeout": true,
        "assertion": false,
        "network": false,
        "database": false,
        "flaky": false
      },
      "notes": [
        "Timeout or waiting issue - check server responsiveness, page load times, or selector waits"
      ],
      "resolution": null
    },
    {
      "test": "Block from the Inbox asks first: Not now changes nothing; Block blocks quietly, with no refund",
      "file": "browser/07-safety-confirm.spec.ts",
      "project": "browser",
      "firstSeen": "2026-11-28T14:19:55.391Z",
      "lastSeen": "2026-11-28T14:19:55.391Z",
      "occurrences": 1,
      "errorMessages": [
        "Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\n\n   at ../lib/tester.ts:55\n\n  53 |     const used = new Set((await q(`select lower(email) as e from \"user\"`)).map((r) => r.e as string));\n  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));\n> 55 |     if (!free) throw new Error(\"The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\");\n     |                      ^\n  56 |     claimed.add(free);\n  57 |     return free;\n  58 |   });\n    at /home/user/INTENTS/app/e2e/lib/tester.ts:55:22"
      ],
      "keywords": [
        "q",
        "lower",
        "map",
        "find",
        "has",
        "add",
        "block",
        "from",
        "inbox",
        "asks"
      ],
      "diagnosticFlags": {
        "timeout": true,
        "assertion": false,
        "network": false,
        "database": false,
        "flaky": false
      },
      "notes": [
        "Timeout or waiting issue - check server responsiveness, page load times, or selector waits"
      ],
      "resolution": null
    },
    {
      "test": "Casual wording on You: on opens the styles, a pick saves, off clears, an intent change resets it",
      "file": "browser/08-casual-wording.spec.ts",
      "project": "browser",
      "firstSeen": "2026-11-28T14:19:55.391Z",
      "lastSeen": "2026-11-28T14:19:55.391Z",
      "occurrences": 1,
      "errorMessages": [
        "Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\n\n   at ../lib/tester.ts:55\n\n  53 |     const used = new Set((await q(`select lower(email) as e from \"user\"`)).map((r) => r.e as string));\n  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));\n> 55 |     if (!free) throw new Error(\"The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\");\n     |                      ^\n  56 |     claimed.add(free);\n  57 |     return free;\n  58 |   });\n    at /home/user/INTENTS/app/e2e/lib/tester.ts:55:22"
      ],
      "keywords": [
        "q",
        "lower",
        "map",
        "find",
        "has",
        "add",
        "casual",
        "wording",
        "opens",
        "styles"
      ],
      "diagnosticFlags": {
        "timeout": true,
        "assertion": false,
        "network": false,
        "database": false,
        "flaky": false
      },
      "notes": [
        "Timeout or waiting issue - check server responsiveness, page load times, or selector waits"
      ],
      "resolution": null
    },
    {
      "test": "an old local copy of a published design does not override the server on load",
      "file": "browser/09-published-design-bridge.spec.ts",
      "project": "browser",
      "firstSeen": "2026-11-28T14:19:55.391Z",
      "lastSeen": "2026-11-28T14:19:55.391Z",
      "occurrences": 1,
      "errorMessages": [
        "Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\n\n   at ../lib/tester.ts:55\n\n  53 |     const used = new Set((await q(`select lower(email) as e from \"user\"`)).map((r) => r.e as string));\n  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));\n> 55 |     if (!free) throw new Error(\"The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\");\n     |                      ^\n  56 |     claimed.add(free);\n  57 |     return free;\n  58 |   });\n    at /home/user/INTENTS/app/e2e/lib/tester.ts:55:22"
      ],
      "keywords": [
        "q",
        "lower",
        "map",
        "find",
        "has",
        "add",
        "local",
        "copy",
        "published",
        "design"
      ],
      "diagnosticFlags": {
        "timeout": true,
        "assertion": false,
        "network": false,
        "database": false,
        "flaky": false
      },
      "notes": [
        "Timeout or waiting issue - check server responsiveness, page load times, or selector waits"
      ],
      "resolution": null
    },
    {
      "test": "a tester who is not the owner cannot open the dashboard or either export",
      "file": "audit/dashboard-cross-check.spec.ts",
      "project": "audit",
      "firstSeen": "2026-11-28T14:19:55.391Z",
      "lastSeen": "2026-11-28T14:19:55.391Z",
      "occurrences": 1,
      "errorMessages": [
        "Error: The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\n\n   at ../lib/tester.ts:55\n\n  53 |     const used = new Set((await q(`select lower(email) as e from \"user\"`)).map((r) => r.e as string));\n  54 |     const free = POOL.find((e) => !used.has(e) && !claimed.has(e));\n> 55 |     if (!free) throw new Error(\"The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.\");\n     |                      ^\n  56 |     claimed.add(free);\n  57 |     return free;\n  58 |   });\n    at /home/user/INTENTS/app/e2e/lib/tester.ts:55:22"
      ],
      "keywords": [
        "q",
        "lower",
        "map",
        "find",
        "has",
        "add",
        "tester",
        "owner",
        "cannot",
        "open"
      ],
      "diagnosticFlags": {
        "timeout": true,
        "assertion": false,
        "network": false,
        "database": false,
        "flaky": false
      },
      "notes": [
        "Timeout or waiting issue - check server responsiveness, page load times, or selector waits"
      ],
      "resolution": null
    }
  ],
  "compactedAt": null,
  "totalRuns": 1,
  "lastUpdated": "2026-11-28T14:19:55.391Z"
}
