---
paths:
  - "src/Server/**"
  - "tests/Server.Tests/**"
---

# When editing endpoints or the database

Details: `docs/stack/architecture.md`, `docs/stack/database-standards.md`, `docs/stack/security.md`.

- Endpoints are minimal APIs in `src/Server/Features/<FeatureName>/`, registered through one `Map<FeatureName>(this IEndpointRouteBuilder)` function. An endpoint only orchestrates: check permissions → validate → read → call the pure function in `Core` → write → audit.
- Errors return `ProblemDetails` (`Results.Problem`, `Results.ValidationProblem`); 500 errors reveal no details, the cause goes only to the log.
- Input binds to a typed record, then is validated at the edge, before touching the DB. Do not bind directly to an EF entity.
- Query through EF Core LINQ or parameterized `FromSql`. Do not concatenate SQL strings (`FromSqlRaw` with a joined string).
- Every schema change is a new migration (`dotnet ef migrations add <Name> --project src/Server`). Do not edit a migration already in `staging`.
- Several writes for the same purpose use one `SaveChangesAsync` or a short transaction; no network calls inside a transaction.
- Reads that do not need to change data use `AsNoTracking()`. Lists always have a limit (`Take`); never return the whole table.
- Every endpoint has test cases for: missing/wrong authentication, wrong role, another person's id, wrong body type, body over the limit.
