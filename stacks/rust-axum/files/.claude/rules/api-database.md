---
paths:
  - "src/routes/**"
  - "src/error.rs"
  - "src/lib.rs"
  - "src/db.rs"
  - "migrations/**"
  - "tests/**"
---

# When changing endpoints or the database

Details: `docs/stack/api-standards.md`, `docs/stack/database-standards.md`.

- Errors always return JSON `{"error": "..."}` through `AppError`; 500 errors do not reveal details, the cause goes only to the log.
- All input (body, query, path) is deserialized into typed structs, then validated at the edge before touching the DB.
- Keep the body limit and timeout middleware on every route. CORS lists only real domains (`CORS_ORIGINS`), no `Any`. The server listens only on `127.0.0.1`.
- Queries are always parameterized (`.bind(...)` or `query!`). No `format!` to build SQL.
- Every schema change is a new file `migrations/NNNN_name.sql`. Do not edit a migration that has already run.
- For several write statements use `pool.begin()`; keep the transaction short, use only `tx` inside, no network calls.
- Change state with `UPDATE ... WHERE id = ? AND status = ?`, then check `rows_affected()`. Increment counters in SQL.
- Money is `i64` (smallest unit), not `f64`. Store time in UTC, using one type throughout.
- Every endpoint has test cases: missing/wrong authentication, wrong role, someone else's id, wrong body type, body over the limit.
