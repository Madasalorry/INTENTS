# @intents/api

Sprint 1 backend. **Epic 1 (schema) is in place.**

## Epic 1 delivered

- Drizzle schema: `users`, `profiles`, `interests`, `token_accounts`, `matches`
- Interest statuses: `pending | matched | expired | dismissed | blocked_closed` (no `revoked`)
- Partial unique index: one `pending` interest per sender→recipient
- Token account checks: `balance >= 0`, `daily_spend` 0–10
- SQL migration + down script under `drizzle/`
- Locked level maps + sort fixture unit tests

## Setup

```bash
# from repo root
docker compose up -d
cd apps/api
cp .env.example .env
npm install
npm run db:migrate
npm test
```

## Next (Epic 2.1)

`POST /api/v1/interests` per `docs/11_TECHNICAL_ARCHITECTURE.md` and `docs/15_SPRINT1_TECHNICAL_PLAN.md`.
