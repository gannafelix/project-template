# Database standards (stack dotnet-postgres)

## 1. Schema and migrations

- One `AppDbContext` for the whole server. Each feature has an `IEntityTypeConfiguration<T>` class in `Server/Features/<Feature>/`; `ApplyConfigurationsFromAssembly` loads it automatically.
- Add a migration: `dotnet ef migrations add <DescriptiveName> --project src/Server`. Read the generated file before committing (EF may generate a drop column command for a rename).
- Do not edit or delete a migration already in `staging`: create a new one. Rename columns and change types with expand → contract: add the new column, copy the data, and drop the old column only in a later release.
- Table and column names: `snake_case` in PostgreSQL (`UseSnakeCaseNamingConvention()` from `EFCore.NamingConventions` if you write many SQL queries by hand); the primary key is `id`.

## 2. Data types

| Data                | C# type                   | PostgreSQL type                                                |
| ------------------- | ------------------------- | -------------------------------------------------------------- |
| Point in time       | `DateTimeOffset` UTC      | `timestamp with time zone`                                     |
| Date                | `DateOnly`                | `date`                                                         |
| Money               | `long` (cents)            | `bigint`                                                       |
| State               | `enum`                    | `text` (`HasConversion<string>()`), readable in manual queries |
| String with a limit | `string` + `HasMaxLength` | `varchar(n)`                                                   |

## 3. Queries

- EF Core LINQ or `FromSql($"... {parameter}")` (becomes a parameter automatically). No `FromSqlRaw` with concatenated strings.
- Reading without changing: `AsNoTracking()`. Fetch only the columns needed (`Select` into a record). Lists always have a `Take`.
- Avoid N+1: `Include` or one nested `Select` query; check the number of queries in an integration test when adding a large list.
- Indexes for columns often used to filter and sort (`HasIndex`), declared in the EF configuration so they go into the migration.

## 4. Writes and concurrency

- One business operation = one `SaveChangesAsync` (EF wraps it in a transaction). When several steps need a transaction, use `BeginTransactionAsync`, keep it short, no network calls inside.
- Two people editing the same record: use a concurrency token (PostgreSQL's `xmin`: a `uint Version` property configured with `.IsRowVersion()`), catch `DbUpdateConcurrencyException` and return 409.
- Change state with `ExecuteUpdateAsync` conditional on the old state, then check the number of affected rows.

## 5. Backup and restore

- `pg_dump` on a schedule, copied off the server (`deployment.md` section 5). Do not copy the data directory directly while PostgreSQL is running.
- Test the restore periodically into a temporary database, then run the server against it.
