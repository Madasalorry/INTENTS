# E2E Test Failures & Diagnostics

Auto-generated knowledge base of e2e test failures, patterns, and recovery steps.
Updated and compacted after each test run.

**Last compacted:** N/A (first run)
**Total runs:** 0
**Active patterns:** 0
**Archived (14+ days inactive):** 0

## 🚦 Status Summary

- 🔴 Open: 0
- ✅ Resolved: 0

## ⚠️ Setup Failures (Pre-Flight)

None currently. These appear when server startup, database migration, build, or seed steps fail.

If you see setup failures here, they block ALL tests and should be fixed first. See "Troubleshooting Guide" below.

## How to use this knowledge base

1. **Before running e2e tests:** Read the top failures above to understand known issues
2. **After failures:** Check if your failure matches a known pattern here
3. **To resolve:** Add a `resolution` field to an entry in the JSON data below when you fix an issue
4. **Stale entries:** Removed after 14 days of inactivity automatically

## Troubleshooting Guide

### Common e2e test issues

#### Timeout errors during page navigation
- **Symptom:** Test times out waiting for element or navigation
- **Check:** Is the app server running? See `e2e/.out/server.log`
- **Fix:** Increase timeout, ensure database migrations completed, check page load times

#### Database connection errors
- **Symptom:** `ECONNREFUSED` or connection pool errors
- **Check:** Database is running and test database exists (must contain "e2e_test" in name)
- **Fix:** Run `npm run test:e2e:pg` to start local Postgres

#### Flaky tests (pass sometimes, fail others)
- **Symptom:** Test passes on rerun but fails occasionally
- **Check:** Race conditions, timing issues, or state not properly cleaned between tests
- **Fix:** Add explicit waits, ensure proper test isolation, check for async operations

#### Assertion failures
- **Symptom:** Element not found or value doesn't match expected
- **Check:** Page state doesn't match test expectations
- **Fix:** Add debug logging, review selectors, check if page navigated unexpectedly

---

This file is auto-generated. Direct edits to entries above will be preserved, but formatting may change with compaction. The JSON data below is the source of truth.
