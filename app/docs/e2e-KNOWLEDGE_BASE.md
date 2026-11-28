# E2E Test Failure Knowledge Base

## Overview

The e2e test suite automatically maintains a **living knowledge base** of test failures and diagnostics. This system:

1. **Captures** failures and diagnostic info from each test run
2. **Deduplicates** similar failure patterns to find root causes
3. **Displays** known issues before you run tests
4. **Compacts** the knowledge base to stay lean and actionable
5. **Tracks** which failures are recurring, resolved, or stale

The goal: **reduce repeated debugging** by learning from past failures and surfacing known patterns upfront.

## How It Works

### Before Each Test Run

When you run `npm run test:e2e`, the system:

1. Loads `docs/e2e-failures.md` and displays a summary of **known failure patterns**
2. Shows the most frequent failures and diagnostic guidance
3. Helps you recognize if your failure is a known issue

### After Each Test Run

After Playwright tests complete:

1. **Capture** (`e2e/lib/capture-failures.mjs`):
   - Parses Playwright JSON results
   - Extracts error messages, stack traces, and test context
   - Identifies failure types: timeout, assertion, database, flaky, etc.
   - Finds matching patterns in existing knowledge base
   - Adds new failures or increments occurrence count

2. **Compact** (`e2e/lib/compact-failures.mjs`):
   - Deduplicates similar failures (same test, keywords, error patterns)
   - Removes stale entries (not seen in 14+ days)
   - Prioritizes by frequency and recency
   - Regenerates the markdown for easy reading

3. **Update** (`docs/e2e-failures.md`):
   - Maintains a readable summary at the top
   - Shows status dashboard (open, resolved, by type)
   - Lists most frequent failures
   - Includes diagnostic guidance for each issue
   - Preserves JSON data for structured queries

## Reading the Knowledge Base

**File:** `app/docs/e2e-failures.md`

### Top Section (Human-Readable)

```
# E2E Test Failures & Diagnostics

**Last compacted:** 2026-11-28
**Total runs:** 42
**Active patterns:** 7
**Archived:** 23

## 🚦 Status Summary
- 🔴 Open: 5
- ✅ Resolved: 2

## 🔝 Most Frequent Failures
### auth flow › login with invalid email (3x, last 2026-11-28)
- **File:** `browser/01-auth.spec.ts`
- **Error:** `assertion: expected "true" to equal "false"`
- **Guidance:** Assertion failed - verify expected values match actual state

## 📋 All Active Patterns
### browser
- ⚠️ **login with invalid email** (3x, 2026-11-28)
- ✅ **recipient discovers sender** (2x, 2026-11-25) [resolved]
```

### Bottom Section (JSON Data)

The JSON contains:

```json
{
  "entries": [
    {
      "test": "login with invalid email",
      "file": "browser/01-auth.spec.ts",
      "project": "browser",
      "firstSeen": "2026-11-26T10:30:00Z",
      "lastSeen": "2026-11-28T14:15:00Z",
      "occurrences": 3,
      "errorMessages": ["assertion: expected 'true' to equal 'false'"],
      "keywords": ["login", "email", "assert"],
      "diagnosticFlags": {
        "timeout": false,
        "assertion": true,
        "network": false,
        "database": false,
        "flaky": false
      },
      "notes": ["Assertion failed - verify expected values match actual state"],
      "resolution": null
    }
  ],
  "totalRuns": 42,
  "lastUpdated": "2026-11-28T14:15:00Z",
  "compactedAt": "2026-11-28T14:16:00Z"
}
```

## Resolving a Known Issue

When you fix a failure that appears in the knowledge base:

### Option 1: Mark as Resolved (In the File)

Add a `resolution` field to the entry in the JSON data at the bottom of `e2e-failures.md`:

```json
{
  "test": "login with invalid email",
  ...
  "resolution": "Fixed in PR #123: Updated email validation regex to match spec",
  ...
}
```

The next time the knowledge base compacts, resolved entries move to a summary section.

### Option 2: Delete from Knowledge Base

If a failure is no longer relevant (e.g., test was deleted), you can safely remove the entry. The JSON is manually editable.

## Setup & Pre-Flight Failures

The system now captures failures that happen **before tests even run**:

### Missing Environment Variables
- **Problem:** App server crashes on startup (e.g., `DEMO_OWNER_EMAIL` not set)
- **Where:** `e2e/.out/server.log` shows `process.env.XXX` or `ReferenceError`
- **Fix:**
  - Check all required env vars in `e2e/lib/config.mjs`
  - Ensure `.env.local` or Vercel secrets include them
  - See: `src/routes/api/playground/...` or `src/lib/auth/...` for which vars are needed

### Database Migration Failure
- **Problem:** Schema migration fails, seed step missing
- **Where:** `e2e/.out/migrate.log` shows database connection or SQL error
- **Fix:**
  - Ensure local Postgres is running: `npm run test:e2e:pg`
  - Check database name contains "e2e_test"
  - Run migrations manually: `npm run db:migrate`

### Seed Step Missing
- **Problem:** `e2e/.out/seed.log` shows no output
- **Where:** Server likely crashed during startup before seed ran
- **Fix:**
  - Check server log: `cat e2e/.out/server.log`
  - Look for missing env vars or build errors
  - Try building first: `npm run build:dev`

### Server Build Failed
- **Problem:** App won't build, Vite error
- **Where:** `e2e/.out/build.log` shows compilation error
- **Fix:**
  - Run typecheck: `npm run typecheck`
  - Check for syntax errors or missing dependencies
  - Try running in dev mode: `npm run test:e2e -- --dev`

**Key:** These are highlighted at the **start** of the next test run, so you can fix them before Playwright even tries to run.

## Diagnostic Guidance

The system marks failures with diagnostic flags to help you troubleshoot:

### Setup (`setup: true`)
- **Problem:** Test infrastructure issue before tests start
- **Check:** `e2e/.out/server.log`, `e2e/.out/seed.log`, `e2e/.out/migrate.log`, `e2e/.out/build.log`
- **Fix:** Depends on which log file has the error (see Setup & Pre-Flight section above)

### Env Error (`envError: true`)
- **Problem:** Missing environment variable referenced in code
- **Check:** Server log shows `process.env` or `ReferenceError`
- **Fix:** Add missing var to `.env.local` or Vercel secrets

### Timeout (`timeout: true`)
- **Problem:** Test times out waiting for element, navigation, or operation
- **Check:**
  - Is the app server running? `ps aux | grep vite`
  - See logs: `cat e2e/.out/server.log`
  - Database ready? `psql -U postgres -d e2e_test -c "SELECT 1"`
- **Fix:**
  - Increase wait timeouts in test
  - Check page load performance
  - Ensure database migrations completed
  - Look for network waterfall in traces

### Assertion (`assertion: true`)
- **Problem:** Test assertion failed (value mismatch, element not found)
- **Check:**
  - Is the page in the state the test expects?
  - Did page navigate unexpectedly?
  - Are selectors correct?
- **Fix:**
  - Add screenshot on failure: `await page.screenshot()`
  - Log actual value: `console.log(await element.textContent())`
  - Review step-by-step in headed mode: `npm run test:e2e -- --headed`

### Database (`database: true`)
- **Problem:** Database constraint, connection, or schema error
- **Check:**
  - Database exists: `psql -l | grep e2e_test`
  - Migrations run: `npm run db:migrate`
  - Constraints violated?
- **Fix:**
  - Inspect logs: `tail e2e/.out/seed.log`
  - Check test data setup
  - Verify foreign keys and constraints

### Network (`network: true`)
- **Problem:** Connection refused, DNS, or network error
- **Check:**
  - App server running?
  - Local Postgres running? `npm run test:e2e:pg`
  - Firewall blocking?
- **Fix:**
  - Restart server: `npm run preview:restart`
  - Check port conflicts: `lsof -i :8080`
  - See: `cat e2e/.out/server.log`

### Flaky (`flaky: true`)
- **Problem:** Test passes sometimes, fails others (non-deterministic)
- **Check:**
  - Race conditions in test or code?
  - Timing-dependent assertions?
  - Shared state between tests?
- **Fix:**
  - Add explicit waits: `await page.waitForSelector()`
  - Remove timing assumptions
  - Ensure test isolation, clean state before/after

## Workflow

### During Development

1. Run tests: `npm run test:e2e`
2. See summary of known failures (if any)
3. If your failure matches a pattern, check the guidance
4. Run in headed mode for debugging: `npm run test:e2e -- --headed`

### After Fixing

1. Update the knowledge base JSON with your fix
2. Add `resolution` field to the entry
3. Next time knowledge base compacts, it's marked resolved
4. After 14 days of no occurrences, it archives automatically

### Large Failure Spikes

If many new failures appear:

1. Check `e2e/.out/REPORT.md` for the full test report
2. Look at server log: `cat e2e/.out/server.log`
3. Check if environment changed (database, dependencies)
4. Run migrations: `npm run db:migrate`
5. Reset test database: `npm run test:e2e -- --no-reuse-db`

## Configuration

### Stale Threshold

Entries not seen for **14 days** are archived automatically. Change in `e2e/lib/compact-failures.mjs`:

```javascript
const STALE_DAYS = 14;
```

### Top N Entries

The summary shows top **5 most frequent** failures. Change in `e2e/lib/compact-failures.mjs`:

```javascript
.slice(0, 5)  // ← change this number
```

## Implementation Details

### Files

- `e2e/lib/capture-failures.mjs` - Parse test results and update KB
- `e2e/lib/compact-failures.mjs` - Deduplicate and prune stale entries
- `e2e/lib/show-known-issues.mjs` - Display summary before tests run
- `docs/e2e-failures.md` - The knowledge base file (auto-generated)

### Integration

Modified `e2e/run.mjs`:

1. Calls `displayKnownIssues()` early (before tests run)
2. Calls `captureFailures()` after report generation
3. Calls `compactFailures()` after capture
4. Displays warning if new failure patterns found

### Data Flow

```
Test Run
   ↓
Playwright Results (JSON)
   ↓
capture-failures.mjs → parses results
   ↓
Matches existing entries? 
   ├→ Yes: increment count, update lastSeen
   └→ No: create new entry
   ↓
compact-failures.mjs → dedup, prune, prioritize
   ↓
docs/e2e-failures.md ← written with markdown + JSON
   ↓
Next test run reads it → show-known-issues.mjs
```

## Extending the System

### Add More Diagnostic Flags

Edit `captureFailures()` in `e2e/lib/capture-failures.mjs`:

```javascript
const diagnostics = {
  ...
  isYourFlag: /your-pattern/i.test(errorText),
  ...
};
```

Then add to entry:

```javascript
diagnosticFlags: {
  yourFlag: diag.isYourFlag,
}
```

### Customize Failure Matching

In `findMatchingEntry()`, adjust the similarity threshold or keywords weighting:

```javascript
// Match if at least 2 keywords overlap
return common >= 2 || entry.test === diagnostics.test;
```

### Add Automatic Resolutions

In `e2e/lib/capture-failures.mjs`, add patterns that auto-resolve:

```javascript
const AUTO_RESOLVED = [
  [/known bug in PR #123/, "PR #123 merged - fixed in v1.2.0"],
];
```

## Troubleshooting the Knowledge Base Itself

### File is corrupted or truncated

Delete it and let the system recreate it:

```bash
rm app/docs/e2e-failures.md
npm run test:e2e
```

### JSON parsing error

The markdown section may be corrupted. Check the `---` separator:

```bash
tail -20 app/docs/e2e-failures.md
# Should have exactly one `---` separator before JSON
```

### Capture/Compact scripts failing silently

Run directly to see errors:

```bash
node app/e2e/lib/capture-failures.mjs
node app/e2e/lib/compact-failures.mjs
```

## Best Practices

1. **Review before fixing:** Check the knowledge base summary before debugging a failure
2. **Mark resolutions:** When you fix an issue, add a `resolution` field so team learns from it
3. **Archive stale entries:** Let the 14-day auto-archival clean up old patterns
4. **Use diagnostic flags:** They hint at root cause (timeout vs. assertion vs. database)
5. **Share patterns:** If a failure matches your environment, check if teammates hit it too

## Questions?

- **How long does knowledge base keep data?** 14 days of no activity = archived
- **Can I manually edit it?** Yes, the JSON is editable, but it regenerates after each test run
- **Does it slow down tests?** No, capture and compact run after tests finish
- **What if tests run in CI?** The knowledge base still updates — commit `docs/e2e-failures.md` to track patterns across runs
- **Can I disable it?** Yes, add `--no-report` flag: `npm run test:e2e -- --no-report` (but then KB won't update)
