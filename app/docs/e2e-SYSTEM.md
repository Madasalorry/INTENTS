# E2E Test Failure Knowledge Base — Quick Reference

## What It Does

**Before** each `npm run test:e2e`:
- Displays **setup failures** that might block tests (missing env vars, database issues, server startup)
- Shows known test failure patterns from previous runs

**After** each test run:
1. **Captures** setup failures (migrate, seed, build, server startup) + test failures
2. **Deduplicates** similar patterns to find recurring issues
3. **Updates** `docs/e2e-failures.md` with a living knowledge base
4. **Displays** setup failures prominently for next run

## For Developers

### Before Running Tests

```bash
npm run test:e2e
```

The first line shows any **known failure patterns** from previous runs. If your failure matches one, check the guidance.

### After a Failure

1. Check `docs/e2e-failures.md` — your failure may be listed with diagnostic tips
2. Look at the **diagnostic flags** (timeout, assertion, database, network, flaky)
3. Follow the suggested troubleshooting steps
4. Run in headed mode: `npm run test:e2e -- --headed`

### After You Fix It

Edit `docs/e2e-failures.md` → find your failure in the JSON data → add a `resolution` field:

```json
{
  "test": "my failure",
  ...
  "resolution": "Fixed in PR #123: description of the fix"
}
```

The knowledge base will mark it resolved next time it compacts.

## How It Works

- **Scripts:** `e2e/lib/{capture,compact,show-known-issues}-failures.mjs`
- **Knowledge base:** `docs/e2e-failures.md` (auto-generated, readable + JSON)
- **Integration:** Runs automatically after each test via `e2e/run.mjs`
- **Stale threshold:** Entries not seen in 14 days auto-archive
- **Deduplication:** Similar failures (same test, keywords, errors) merge to find true patterns

## Full Details

See `docs/e2e-KNOWLEDGE_BASE.md` for:
- Detailed diagnostic guidance for each error type
- How to extend the system
- Workflow for resolving recurring issues
- Configuration and customization
