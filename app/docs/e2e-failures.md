# E2E Test Failures & Diagnostics

Auto-generated knowledge base of e2e test failures, patterns, and recovery steps.
Updated after each test run via `e2e/lib/capture-failures.mjs`.

**Last updated:** 2026-11-28T06:21:04.426Z
**Total runs:** 1
**Active patterns:** 3
**Resolved:** 0

---

## Quick Reference: Known Failure Patterns

### api

- **REST interests: pair states refuse a send without revealing why a dismissal happened** (⚠️ OPEN)
  - Occurrences: 1 | Last: 2026-11-28
  - Type: timeout
  - Error: `[31mTest timeout of 60000ms exceeded.[39m`
  - 📝 Timeout or waiting issue - check server responsiveness, page load times, or selector waits

### browser

- **interest received, opened, answered with interest back: a match, a conversation, an unmatch - and every record agrees** (⚠️ OPEN)
  - Occurrences: 1 | Last: 2026-11-28
  - Type: timeout
  - Error: `[31mTest timeout of 60000ms exceeded.[39m`
  - 📝 Timeout or waiting issue - check server responsiveness, page load times, or selector waits

- **a tester opens to a bot that answers with interest back: a real match, a silent chat, and a match that is not a tester match** (⚠️ OPEN)
  - Occurrences: 1 | Last: 2026-11-28
  - Type: timeout, assertion
  - Error: `Error: [2mexpect([22m[31mreceived[39m[2m).[22mtoEqual[2m([22m[32mexpect`
  - 📝 Timeout or waiting issue - check server responsiveness, page load times, or selector waits

---

## Detailed Failure Log

### api/interests-api.spec.ts › REST interests: pair states refuse a send without revealing why a dismissal happened

- **Project:** api
- **First seen:** 2026-11-28T06:21:04.426Z
- **Last seen:** 2026-11-28T06:21:04.426Z
- **Occurrences:** 1

**Error Messages:**

```
[31mTest timeout of 60000ms exceeded.[39m
```

```text
Error: locator.click: Test ended.
Call log:
[2m  - waiting for getByRole('button', { name: /^Express interest/ }).first()[22m


   at ../lib/tester.ts:362

  360 |   async choose(level: Level) {
  361 |     const before = this.calls.length;
> 362 |     await this.page.getByRole("button", { name: n
```

**Diagnostic Flags:**
- timeout: yes

**Diagnostic Notes:**
- Timeout or waiting issue - check server responsiveness, page load times, or selector waits

**Keywords:** button, getByRole, first, choose, t, click, rest, interests, pair, states

**Status:** Open - needs investigation

### browser/04-recipient.spec.ts › interest received, opened, answered with interest back: a match, a conversation, an unmatch - and every record agrees

- **Project:** browser
- **First seen:** 2026-11-28T06:21:04.426Z
- **Last seen:** 2026-11-28T06:21:04.426Z
- **Occurrences:** 1

**Error Messages:**

```
[31mTest timeout of 60000ms exceeded.[39m
```

```text
Error: locator.click: Test ended.
Call log:
[2m  - waiting for getByRole('button', { name: /^Express interest/ }).first()[22m


   at ../lib/tester.ts:362

  360 |   async choose(level: Level) {
  361 |     const before = this.calls.length;
> 362 |     await this.page.getByRole("button", { name: n
```

**Diagnostic Flags:**
- timeout: yes

**Diagnostic Notes:**
- Timeout or waiting issue - check server responsiveness, page load times, or selector waits

**Keywords:** button, getByRole, first, choose, t, click, interest, received, opened, answered

**Status:** Open - needs investigation

### browser/06-autopilot.spec.ts › a tester opens to a bot that answers with interest back: a real match, a silent chat, and a match that is not a tester match

- **Project:** browser
- **First seen:** 2026-11-28T06:21:04.426Z
- **Last seen:** 2026-11-28T06:21:04.426Z
- **Occurrences:** 1

**Error Messages:**

```text
Error: [2mexpect([22m[31mreceived[39m[2m).[22mtoEqual[2m([22m[32mexpected[39m[2m) // deep equality[22m

[32m- Expected  - 1[39m
[31m+ Received  + 1[39m

[2m  Array [[22m
[2m    "high",[22m
[32m-   "standard",[39m
[31m+   "high",[39m
[2m    true,[22m
[2m  ][22m

  133 |   
```

**Diagnostic Flags:**
- timeout: yes
- assertion: yes

**Diagnostic Notes:**
- Timeout or waiting issue - check server responsiveness, page load times, or selector waits
- Assertion failed - verify expected values match actual state

**Keywords:** q, expect, toBeTruthy, toEqual, interestRow, account, toMatchObject, tester, opens, that

**Status:** Open - needs investigation


---
{
  "entries": [
    {
      "test": "REST interests: pair states refuse a send without revealing why a dismissal happened",
      "file": "api/interests-api.spec.ts",
      "project": "api",
      "firstSeen": "2026-11-28T06:21:04.426Z",
      "lastSeen": "2026-11-28T06:21:04.426Z",
      "occurrences": 1,
      "errorMessages": [
        "\u001b[31mTest timeout of 60000ms exceeded.\u001b[39m",
        "Error: locator.click: Test ended.\nCall log:\n\u001b[2m  - waiting for getByRole('button', { name: /^Express interest/ }).first()\u001b[22m\n\n\n   at ../lib/tester.ts:362\n\n  360 |   async choose(level: Level) {\n  361 |     const before = this.calls.length;\n> 362 |     await this.page.getByRole(\"button\", { name: new RegExp(`^${t(\"expressInterest\")}`) }).first().click();\n      |                                                                                                   ^\n  363 |     const sheet = this.page.getByRole(\"dialog\");\n  364 |     await sheet.getByRole(\"button\", { name: new RegExp(`^${LEVEL_LABEL[level]}`) }).click();\n  365 |     await sheet.getByRole(\"button\", { name: t(\"sendInterest\") }).click();\n    at Tester.choose (/home/user/INTENTS/app/e2e/lib/tester.ts:362:99)\n    at /home/user/INTENTS/app/e2e/specs/api/interests-api.spec.ts:114:13"
      ],
      "keywords": [
        "button",
        "getByRole",
        "first",
        "choose",
        "t",
        "click",
        "rest",
        "interests",
        "pair",
        "states"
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
      "firstSeen": "2026-11-28T06:21:04.426Z",
      "lastSeen": "2026-11-28T06:21:04.426Z",
      "occurrences": 1,
      "errorMessages": [
        "\u001b[31mTest timeout of 60000ms exceeded.\u001b[39m",
        "Error: locator.click: Test ended.\nCall log:\n\u001b[2m  - waiting for getByRole('button', { name: /^Express interest/ }).first()\u001b[22m\n\n\n   at ../lib/tester.ts:362\n\n  360 |   async choose(level: Level) {\n  361 |     const before = this.calls.length;\n> 362 |     await this.page.getByRole(\"button\", { name: new RegExp(`^${t(\"expressInterest\")}`) }).first().click();\n      |                                                                                                   ^\n  363 |     const sheet = this.page.getByRole(\"dialog\");\n  364 |     await sheet.getByRole(\"button\", { name: new RegExp(`^${LEVEL_LABEL[level]}`) }).click();\n  365 |     await sheet.getByRole(\"button\", { name: t(\"sendInterest\") }).click();\n    at Tester.choose (/home/user/INTENTS/app/e2e/lib/tester.ts:362:99)\n    at /home/user/INTENTS/app/e2e/specs/browser/04-recipient.spec.ts:75:30"
      ],
      "keywords": [
        "button",
        "getByRole",
        "first",
        "choose",
        "t",
        "click",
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
      "test": "a tester opens to a bot that answers with interest back: a real match, a silent chat, and a match that is not a tester match",
      "file": "browser/06-autopilot.spec.ts",
      "project": "browser",
      "firstSeen": "2026-11-28T06:21:04.426Z",
      "lastSeen": "2026-11-28T06:21:04.426Z",
      "occurrences": 1,
      "errorMessages": [
        "Error: \u001b[2mexpect(\u001b[22m\u001b[31mreceived\u001b[39m\u001b[2m).\u001b[22mtoEqual\u001b[2m(\u001b[22m\u001b[32mexpected\u001b[39m\u001b[2m) // deep equality\u001b[22m\n\n\u001b[32m- Expected  - 1\u001b[39m\n\u001b[31m+ Received  + 1\u001b[39m\n\n\u001b[2m  Array [\u001b[22m\n\u001b[2m    \"high\",\u001b[22m\n\u001b[32m-   \"standard\",\u001b[39m\n\u001b[31m+   \"high\",\u001b[39m\n\u001b[2m    true,\u001b[22m\n\u001b[2m  ]\u001b[22m\n\n  133 |     const match = (await q(`select * from matches where user_a_id=$1 and user_b_id=$2`, [tester.userId, bot.id]))[0]!;\n  134 |     expect(match, \"a match exists, tester first\").toBeTruthy();\n> 135 |     expect([match.level_a, match.level_b, match.active]).toEqual([\"high\", \"standard\", true]);\n      |                                                          ^\n  136 |     const reply = (await q(`select * from interests where sender_id=$1 and recipient_id=$2`, [bot.id, tester.userId]))[0]!;\n  137 |     expect([reply.level, Number(reply.cost), reply.status, (await interestRow(interestId))!.status]).toEqual([\"standard\", COST.standard, \"matched\", \"matched\"]);\n  138 |     expect(await account(tester.userId), \"the tester paid only for their own interest; no refund, nothing taken\").toMatchObject({ balance: 7, daily_spend: 3 });\n    at /home/user/INTENTS/app/e2e/specs/browser/06-autopilot.spec.ts:135:58"
      ],
      "keywords": [
        "q",
        "expect",
        "toBeTruthy",
        "toEqual",
        "interestRow",
        "account",
        "toMatchObject",
        "tester",
        "opens",
        "that"
      ],
      "diagnosticFlags": {
        "timeout": true,
        "assertion": true,
        "network": false,
        "database": false,
        "flaky": false
      },
      "notes": [
        "Timeout or waiting issue - check server responsiveness, page load times, or selector waits",
        "Assertion failed - verify expected values match actual state"
      ],
      "resolution": null
    }
  ],
  "compactedAt": null,
  "totalRuns": 1,
  "lastUpdated": "2026-11-28T06:21:04.426Z"
}
