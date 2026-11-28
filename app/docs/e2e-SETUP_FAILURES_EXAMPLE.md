# Setup Failures — Real-World Example

This document shows how the enhanced knowledge base handles **setup failures** like the one you encountered:

```
"The seed step is missing from output — the server likely crashed on startup due to missing env vars. 
Let me check how the full run was done previously...
Let me check the server log for why it died..."
```

## The Scenario

You run `npm run test:e2e` but:
1. The seed step produces no output
2. `e2e/.out/server.log` shows: `ReferenceError: Cannot read property 'DEMO_OWNER_EMAIL' of undefined`
3. No Playwright tests run because the server crashed

## Before the Enhancement

**What happened:** 
- System only captured Playwright test failures (there were none)
- You had to manually check server logs
- No record of this pattern for next time
- Same mistake could happen again

## After the Enhancement

### Run 1: The Failure

```bash
$ npm run test:e2e

[e2e] database: //postgres@localhost/e2e_test
[e2e] 📚 Known Test Failure Patterns:
    
    # E2E Test Failures & Diagnostics
    
    **Total runs:** 0
    
[e2e] migrated
[e2e] building the app...
[e2e] app is NOT up at http://127.0.0.1:8080
[e2e] could not wait for server startup
[e2e] ✗ app server startup failed or crashed: ReferenceError: Cannot read property...
[e2e] capturing test failures...
[e2e] found 1 failure(s) (1 setup)
[e2e] updated docs/e2e-failures.md
[e2e] ⚠️ new failure patterns detected - review docs/e2e-failures.md
```

**Knowledge base updated:**

```json
{
  "entries": [
    {
      "test": "app server startup failed or crashed",
      "file": "e2e/run.mjs",
      "project": "setup",
      "firstSeen": "2026-11-28T10:30:00Z",
      "lastSeen": "2026-11-28T10:30:00Z",
      "occurrences": 1,
      "errorMessages": [
        "ReferenceError: Cannot read property 'DEMO_OWNER_EMAIL' of undefined"
      ],
      "keywords": ["startup", "failed", "ReferenceError", "DEMO_OWNER_EMAIL"],
      "diagnosticFlags": {
        "envError": true,
        "setup": true
      },
      "notes": [
        "SETUP FAILURE - check server startup, database, or build. See e2e/.out/server.log, seed.log, or build.log",
        "Environment variable missing - check that all required env vars are set before running tests"
      ],
      "resolution": null
    }
  ],
  "totalRuns": 1,
  "lastUpdated": "2026-11-28T10:30:00Z"
}
```

**Markdown view:**

```
## 🚦 Status Summary
- 🔴 Open: 1
- ✅ Resolved: 0

## ⚠️ Setup Failures (Pre-Flight)
- **app server startup failed or crashed** (1x)
  - `ReferenceError: Cannot read property 'DEMO_OWNER_EMAIL'...`
  - 📝 SETUP FAILURE - check server startup, database, or build
  - 📝 Environment variable missing - check env vars are set
```

### Run 2: Same Issue (Developer Fixed It)

You add `DEMO_OWNER_EMAIL` to `.env.local` and run again:

```bash
$ npm run test:e2e

[e2e] 📚 Known Test Failure Patterns:
    
    # E2E Test Failures & Diagnostics
    
    **Total runs:** 1
    **Active patterns:** 1
    
    ## ⚠️ Setup Failures (Pre-Flight)
    - **app server startup failed or crashed** (1x)
      - ReferenceError: Cannot read property 'DEMO_OWNER_EMAIL'...
      - 📝 Environment variable missing - check env vars are set
    
[e2e] database: //postgres@localhost/e2e_test
[e2e] migrated
[e2e] building the app...
[e2e] app is up at http://127.0.0.1:8080
[e2e] running playwright tests...
[e2e] ✓ all tests passed
```

**Knowledge base compacted:**

The entry still shows 1 occurrence (from Run 1), but `lastSeen` updated. Since tests passed, no new setup failures captured. Entry stays active until 14 days pass with no occurrences.

### Run 3: Different Error (New Pattern)

Someone forgets to run migrations:

```bash
$ npm run test:e2e --reuse-db

[e2e] 📚 Known Test Failure Patterns:
    
    # E2E Test Failures & Diagnostics
    
    **Total runs:** 2
    **Active patterns:** 2
    
    ## ⚠️ Setup Failures (Pre-Flight)
    - **app server startup failed or crashed** (1x, 2026-11-28)
    - **database migration failed** (1x, 2026-11-28)
      - ERROR: relation "public.profiles" does not exist
      - 📝 Database issue - check migrations ran
```

**New pattern captured** in knowledge base:

```json
{
  "test": "database migration failed",
  "file": "e2e/run.mjs",
  "project": "setup",
  "firstSeen": "2026-11-28T10:45:00Z",
  "errorMessages": ["ERROR: relation \"public.profiles\" does not exist"],
  "keywords": ["migration", "database", "relation", "profiles"],
  "diagnosticFlags": {
    "database": true,
    "setup": true
  },
  "notes": [
    "SETUP FAILURE - check server startup, database, or build",
    "Database issue - check migrations ran, constraints, or data state"
  ]
}
```

## What Developers Now See

**Before Run 1:**
> *Nothing — no history yet*

**Before Run 2:**
> ```
> [e2e] ⚠️ SETUP FAILURES (may block tests):
>     app server startup failed or crashed - Environment variable missing...
> ```
> *Developer remembers: "Oh right, need DEMO_OWNER_EMAIL"*

**Before Run 3:**
> ```
> [e2e] ⚠️ SETUP FAILURES (may block tests):
>     app server startup failed or crashed - Environment variable...
>     database migration failed - Database issue - check migrations...
> ```
> *Developer sees both patterns, knows to run migrations*

**Before Run 4 (after fixing Run 3):**
> ```
> [e2e] ⚠️ SETUP FAILURES (may block tests):
>     app server startup failed or crashed - Environment variable...
> ```
> *Database failure resolved, only the env var one remains (archived in 14 days if not seen again)*

## Key Improvements

✅ **Captured from logs:** `migrate.log`, `seed.log`, `build.log`, `server.log`  
✅ **Detected env errors:** `ReferenceError`, `process.env.*`, `Cannot read property`  
✅ **Highlighted upfront:** Setup failures shown BEFORE tests run  
✅ **Learned patterns:** Each occurrence increments counter, deduplicates  
✅ **Self-healing:** Auto-archives if not seen for 14 days  
✅ **Developer-friendly:** Shows error snippet + diagnostic guidance  

## How It Avoids Your Original Situation

The original problem: **Developer had to manually investigate server logs**

Now:
1. **Display:** Setup failure shown at start of next run
2. **Diagnosis:** Error message + hint ("Environment variable missing")
3. **Action:** Developer knows to check env vars
4. **Prevention:** Same error won't surprise you again

---

For more details, see:
- `docs/e2e-KNOWLEDGE_BASE.md` — Full reference
- `docs/e2e-SYSTEM.md` — Quick reference
- `docs/e2e-failures.md` — The live knowledge base
