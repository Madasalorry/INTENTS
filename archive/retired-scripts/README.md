# Retired rule-check scripts

Retired 2026-10-29. They no longer run against the current Phase 2 code:

- `verify-events`, `verify-expiry`, `verify-launch`, `verify-one-interest`, `verify-ooda`, `verify-unmatch` call `allocateInterest(query, ...)` with a bare query function. Epic 2 Phase 1 changed it to take a `Db` object (`sql.query`), so they crash with `Cannot read properties of undefined (reading 'bind')`.
- `verify-preferences` uses the old intent names `serious` / `open`. The same checks pass with the current names (`relationship`, `dating`).

The one-interest, insufficient-balance, concurrency and UTC day-key rules are covered by `INTENTS PHASE 2/scripts/epic2-behaviour.test.mjs` (T1–T6). Expiry refunds, events, OODA metrics and unmatch have no current replacement and should get new tests if those areas change.
