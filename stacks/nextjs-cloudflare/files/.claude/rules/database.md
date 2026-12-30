---
paths:
  - "packages/db/**"
  - "apps/*/features/**/queries.ts"
  - "apps/*/features/**/actions.ts"
---

# When touching the database

Details: `docs/stack/database-standards.md`.

- Every schema change goes through a migration (`pnpm db:generate`); read the generated SQL carefully. Keep migrations safe with expand → contract. Do not edit a migration that has run.
- Foreign keys must have an index and an explicit `ON DELETE`.
- Change state with `UPDATE ... WHERE status = <expected status>`, then check the row count (do not read then write). Increment counters in SQL.
- Keep transactions short, use only `tx` inside, no network calls.
- Avoid N+1: use `JOIN` or `inArray`. Tests count queries through Drizzle's logger.
- Store money as `integer`. Store time as `timestamptz`.
- No SQL string concatenation, no `sql.raw()` with outside data.
- Get types from the DB with `typeof table.$inferSelect`, do not redefine them by hand.
- `"use server"` files export only `async function`s that are declared directly.
- Security cases for server actions are integration tests: call with each role, check that the data in the DB does not change when blocked.
