# Carry into Epic 2 (from QA review)

- [x] Generate token_accounts.day_key in UTC explicitly (never server-local time), with a code
      comment. The daily-reset job depends on this.
- [x] Token deduction: use a single atomic statement inside a transaction, e.g.
      UPDATE token_accounts SET balance = balance - $cost WHERE user_id = $me AND balance >= $cost
      RETURNING balance, then INSERT the interest. Do not use SELECT-then-UPDATE-then-INSERT.
- [x] Create ONE db instance at app boot (singleton, e.g. export const db = createDb()).
      Never call createDb() per request, or the connection pool leaks.
- [x] POST /interests: validate the body with zod. Never accept a client-sent senderId; take it
      from the authenticated context only.
- [x] Migrations: apply only via scripts/migrate.mjs (`npm run db:migrate`). Never run drizzle-kit push or migrate.
      This repo has no src/db/migrate.ts; the script is the single applier.

## Deviations
- Migrations run via scripts/migrate.mjs (npm run db:migrate, reads DATABASE_URL), not src/db/migrate.ts.
- Sandbox workarounds applied then reverted; recoverable at tag epic2-pre-cleanup.
- Test env: tests/epic2/test-db-up.sh. T5 remains schema-only (route cannot be hit without a real session); not rewritten to route-level.
- Type errors: not measured. Step 13 typecheck was blocked — npm ci failed on lockfile sync (later fixed) and was not re-run. N/M/K unknown.
- Open: profiles defined in both migrations/0002_intents.sql and epic1/0000_epic1_core.sql. db:migrate on an empty DB was not completed (T6 failed: migrate.mjs could not resolve pg).
