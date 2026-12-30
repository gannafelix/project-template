# Database standards (stack nextjs-cloudflare)

> PostgreSQL through Cloudflare Hyperdrive, with Drizzle as the ORM (postgres.js driver). Extends the data section of `docs/06-coding-standards.md`.

## 1. Principles

1. **The database is the last line of defense for data.** Any constraint that can be declared in the DB (NOT NULL, UNIQUE, FK, CHECK) is declared in the DB, not only checked in code.
2. **Every schema change goes through a migration**, which is reviewed and test-run in CI on a clean DB.
3. **Transactions are short, with no network calls inside.**
4. **Write queries that are safe under concurrent requests.** Assume by default that two requests are always running in parallel.
5. **Measure before optimizing.** Add indexes based on `EXPLAIN ANALYZE` and real queries, not on gut feeling.

## 2. Naming and data types

| Item         | Convention                                                       | Example                     |
| ------------ | ---------------------------------------------------------------- | --------------------------- |
| Table        | `snake_case`, plural (except tables created by the auth library) | `orders`, `order_items`     |
| Column       | `snake_case`                                                     | `created_at`, `customer_id` |
| Foreign key  | `<singular table>_id`                                            | `customer_id`               |
| Index        | `<table>_<column>_idx`                                           | `orders_status_created_idx` |
| Unique index | `<table>_<column>_key` or `_idx`                                 | `items_sku_key`             |
| Enum         | `snake_case`, singular                                           | `order_status`              |

| Kind of data                        | Type to use                                     | Do not use                                               |
| ----------------------------------- | ----------------------------------------------- | -------------------------------------------------------- |
| Primary key of business tables      | `uuid` (`gen_random_uuid()`)                    | `serial` (reveals counts, ids are easy to guess)         |
| Primary key of small catalog tables | `integer generated always as identity`          |                                                          |
| Point in time                       | `timestamptz`                                   | `timestamp` without a time zone                          |
| Date on the local calendar          | `date`                                          | `timestamptz` (the date shifts because of the time zone) |
| Time of day                         | `time`                                          | string                                                   |
| Money                               | `integer` (smallest unit)                       | `float`, `numeric` when not needed yet                   |
| Status, type                        | `pgEnum`                                        | free-form string                                         |
| Flexible data                       | `jsonb`, typed with `$type<>()` in Drizzle      | `json`                                                   |
| String                              | `text` (with a length limit in Zod, or `CHECK`) | `varchar(n)`                                             |

- **Every column is `NOT NULL`**, unless "absent" has a business meaning (for example `shipped_at` of an order not yet shipped).
- Every table has `created_at`, and `updated_at` if it is updated.
- Add enum values with `ALTER TYPE ... ADD VALUE`. **Do not remove** an enum value that is in use.
- Get the TypeScript type of a table with `typeof table.$inferSelect`.

## 3. Constraints and foreign keys

- Every foreign key declares `ON DELETE` explicitly:
  - `cascade`: child data has no meaning once the parent is gone (`order_items` → `orders`).
  - `set null`: keep the history (`audit_events.actor_id`).
  - Default `restrict`: do not allow deleting the parent while it has children (`items.category_id`).
- **Unique constraints in the DB** for everything that "may exist only once": slug, email, code. This is also the way to **prevent duplicate submissions** (section 6.3).
- `CHECK` for simple rules that do not depend on other tables: `price_min <= price_max`, `quantity > 0`.

## 4. Indexes

> Query performance in more depth: `docs/stack/performance-standards.md` section 5.

### 4.1 When an index is needed

| Needed                                                           | Not needed                                                         |
| ---------------------------------------------------------------- | ------------------------------------------------------------------ |
| Columns in `WHERE`, `JOIN`, `ORDER BY` of queries that run often | Very small tables (catalogs of a few dozen rows)                   |
| **Every foreign key** (Postgres does not create one itself)      | Columns with few distinct values when standing alone (`is_active`) |
| Columns that need UNIQUE                                         | Queries that rarely run                                            |
| Substring search (`ILIKE '%x%'`): GIN `pg_trgm`                  | Columns that change on every write, in write-heavy tables          |

### 4.2 How to design them

- **Multi-column index:** columns compared for **equality** come first, **range** or **sort** columns come after. `WHERE status = 'paid' ORDER BY created_at DESC` → `(status, created_at DESC)`.
- **Partial index** for queries that care about only one status: `CREATE INDEX orders_pending_idx ON orders (created_at) WHERE status = 'pending';`
- **No redundant indexes:** `(a, b)` already serves queries that filter only by `a`. Every index slows down every write.
- Expression indexes and generated columns must use **IMMUTABLE functions**. Wrap a function that is not IMMUTABLE (for example `unaccent`) in your own IMMUTABLE function.

### 4.3 Checking

- New queries on list pages or public pages: run `EXPLAIN (ANALYZE, BUFFERS)` with fake data several times larger than the expected scale. There must be no `Seq Scan` on a large table.
- Periodically look at `pg_stat_statements` (slow queries) and `pg_stat_user_indexes` (indexes nobody uses).
- Suggested thresholds: public page queries under 50ms, admin pages under 200ms.

## 5. Transactions

### 5.1 When they are required

- **Several writes must succeed together or fail together.** For example, approving an order together with writing the audit record; recording an event together with incrementing a counter.
- **Reading then writing based on the data just read**, but prefer the approach in section 6.1 where possible.

### 5.2 Rules

```ts
await db.transaction(async (tx) => {
  // ONLY DB operations here, always use `tx`, do NOT use `db`
});
// Send email, notifications, revalidatePath… AFTER the transaction has committed
```

- **Short:** no network calls inside. A long transaction holds locks and holds the Hyperdrive connection.
- **Always use `tx`** inside the callback. If you use `db` by mistake, that statement runs **outside** the transaction, which is very hard to notice.
- Shared write functions take a parameter of type `DbExecutor` so they run both inside and outside a transaction.
- The default isolation level is `READ COMMITTED`. Use `SERIALIZABLE` only when truly needed, and you must **retry** on `40001`.
- **Deadlock (`40P01`)** and **serialization (`40001`)**: retry at most 3 times, with a random wait. Report any other error immediately.
- When locking several rows, lock them in a **fixed order** (for example ascending `id`).

## 6. Common bugs and how to prevent them

### 6.1 Read then write (race condition, TOCTOU)

Wrong: Two people click "Approve" at the same time, both read `pending`, both write:

```ts
const order = await getOrder(db, id);
if (order.status === "pending") await db.update(orders).set({ status: "approved" }).where(eq(orders.id, id));
```

Right: Put the condition in the `UPDATE` statement, then check the number of rows:

```ts
const updated = await tx
  .update(orders)
  .set(change)
  .where(and(eq(orders.id, id), eq(orders.status, expectedStatus)))
  .returning({ id: orders.id });
if (updated.length === 0) return failure("Đơn đã được người khác xử lý. Vui lòng tải lại.");
```

- Ownership checks also go in the `WHERE` (`eq(orders.ownerId, me.id)`); do not read and then compare in JavaScript.
- Toggle: `SET is_active = NOT is_active` in one statement; do not read and then write the opposite value.
- When you must read a lot of data before deciding: `SELECT ... FOR UPDATE` in a transaction.

### 6.2 Lost counter updates (lost update)

Wrong: Read `view_count`, add 1 in code, write it back.
Right: Increment in SQL: ``.set({ viewCount: sql`${items.viewCount} + 1` })``. Aggregate by day with `INSERT ... ON CONFLICT DO UPDATE SET count = count + 1`.

### 6.3 Duplicate submissions (double click, form resubmit, repeated webhook)

- A **UNIQUE constraint** is the final guard, combined with `onConflictDoNothing()` or catching error `23505`.
- The submit button is disabled while submitting, but **do not rely on** this as a guarantee.

### 6.4 N+1 queries

Wrong: Loop over 20 orders, with one more query per order to get the customer → 21 round trips through Hyperdrive.
Right: `innerJoin` / `leftJoin`, `db.query.orders.findMany({ with: { customer: true } })`, or collect the ids and query once with `inArray`.

### 6.5 Pagination

- Admin: `limit` / `offset` is enough.
- Long public lists: `limit` / `offset` while measurements stay within budget; switch to **keyset** (`WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 20`) when `EXPLAIN` of a deep page exceeds the budget (`docs/stack/performance-standards.md` section 5.4).
- Always have a **unique and stable** `ORDER BY` (add `id` at the end).

### 6.6 Time zones

- Store `timestamptz`, compute in UTC, **convert to the local time zone only for display**. Workers run in UTC.
- "Today" in local time is computed explicitly in SQL: `(now() at time zone 'Asia/Ho_Chi_Minh')::date`.
- An expression used in both `SELECT` and `GROUP BY` must not contain parameters (Postgres treats `$1` and `$4` as two different expressions). Write constants from code with `sql.raw("'Asia/Ho_Chi_Minh'")`, **never** `sql.raw` with user data.

### 6.7 NULL

- `NOT IN (subquery)` returns nothing if the subquery contains NULL → use `NOT EXISTS`.
- `col = NULL` is always false → use `isNull(col)`.
- `count(col)` skips NULL, `count(*)` does not.
- Adding or concatenating with NULL gives NULL → `coalesce`.
- Count/sum through a `leftJoin` subquery: Drizzle does not mark it nullable, so you must use ``sql<number>`coalesce(${x}, 0)::int` ``.
- Joining two or more counting subqueries: give each count column its own name (Drizzle writes a subquery column by name only, so duplicate names are ambiguous).

### 6.8 Money and numbers

- Money is `integer`. Division rounds explicitly.
- `sum`, `avg`, `percentile_cont` return `bigint`/`numeric`, which the driver returns as a **string** → cast in SQL (`::int`, `::float8`).

### 6.9 Search and `LIKE`

- Escape `%` and `_` in the keyword before using `ILIKE`.
- Accent-insensitive search: a generated column with accents removed + `lower`, a GIN `pg_trgm` index; the user's keyword also has its accents removed (pure function in core) before comparing.

### 6.10 `Date` in raw `sql`

- The client is created with `fetch_types: false`, so postgres.js does not convert `Date` by itself in raw ``sql`…` ``. Pass `date.toISOString()` with `::timestamptz`. Prefer Drizzle operators (`gt`, `eq`), which convert by column type themselves.

### 6.11 Data from `jsonb` columns

- Treat it as untrusted: parse it again with Zod when reading if the structure may have changed across versions.

## 7. Migrations

### 7.1 Process

1. Edit `packages/db/src/schema.ts`.
2. `pnpm db:generate` → **read the generated SQL file carefully**.
3. `pnpm db:migrate` locally, try the app.
4. CI runs the migrations on a clean DB, then seeds.
5. Production: run migrations **before** deploying new code.

### 7.2 Safe changes (expand → contract)

Old and new code may run at the same time during a deploy, so **every migration must be compatible with the running code**:

| Goal                             | Safe way                                                                                                                                             |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Add a column                     | The column allows NULL, or has a constant `DEFAULT`. Do not add `NOT NULL` without a default to a table that has data                                |
| Add a `NOT NULL` column          | (1) add the column allowing NULL → (2) deploy code that writes the new column → (3) backfill → (4) add `NOT NULL`                                    |
| Rename a column                  | (1) add the new column → (2) write both → (3) move reads to the new column → (4) drop the old column in a later deploy. Do **not** `RENAME` directly |
| Drop a column                    | (1) deploy code that no longer uses the column → (2) migration drops the column                                                                      |
| Create an index on a large table | `CREATE INDEX CONCURRENTLY` in a **separate hand-written migration** (it cannot run in a transaction)                                                |
| Change a column type             | Same as renaming: add a new column, move the data, drop the old column                                                                               |

- `SET lock_timeout = '5s'` in migrations with `ALTER TABLE` on a large table.
- **Never edit** a migration that has run. If a change is needed, create a new migration.
- Run large backfills in batches (for example 1,000 rows at a time).
- **Changing a generated column's expression:** drizzle-kit generates `DROP COLUMN` + `ADD COLUMN`, which also drops the indexes on that column and does **not** recreate them. Add `CREATE INDEX` to the migration file by hand, and check `pg_indexes` after migrating.

## 8. Hyperdrive and Workers specifics

- **Each request creates one client** (`createDb(env.HYPERDRIVE.connectionString)`). No global pool, no client kept between requests.
- **Do not use per-connection session state** (`SET search_path`, `SET timezone`, session variables, `LISTEN/NOTIFY`): Hyperdrive may hand out a different connection next time. The exception is `SET LOCAL` in a transaction.
- **Cached binding:** data may be about 60 seconds old. Do **not** use it for admin, authentication, or reads right after a write.
- A transaction holds one connection for its whole run: one more reason to keep it short.
- Set `statement_timeout` at the role level (for example 10 seconds).

## 9. Data security

- The application connects with a role that has **only the necessary permissions** (SELECT/INSERT/UPDATE/DELETE on the application's tables). Migrations run with a separate role that has DDL permissions.
- Do not write personal data to logs. Drizzle errors (`DrizzleQueryError`) contain parameter values: log only the error name and the SQLSTATE code.
- Store IPs and user agents only as salted hashes.
- Every query is parameterized (Drizzle does this itself). Use the `sql` template, **never** concatenate strings.

## 10. Backup and restore

- Enable point-in-time recovery (PITR) at the Postgres provider.
- **Do a real restore test at least once** before launch, and periodically.
- Before a large migration: try it on a copy of the real data (a DB branch if available).

## 11. Testing with the database

- Business logic lives in `core` and does not need a DB.
- Important queries and writes (conditional state transitions, counters, ownership checks) have **integration tests** on a real Postgres (Docker locally, a service in CI) in `packages/db/src/*.integration.test.ts`.
- Race tests need committed data so that parallel connections see each other, so they are not wrapped in a transaction and rolled back: each test creates data with random values and deletes it in `afterEach`/`afterAll`.
- There is a test for the main **race condition**: of three approve commands on the same record running in parallel, only one succeeds. The same file checks the unique constraints, CHECK, `restrict`.
- On a machine without Postgres, the tests skip themselves. CI sets a variable (for example `REQUIRE_DB_TESTS=1`) so that failing to connect to the DB is an error, not a skip.

## 12. Review checklist for DB changes

- [ ] Has the migration been read carefully? Is it safe with the running code (section 7.2)?
- [ ] Do new foreign keys have an index? Is `ON DELETE` stated explicitly?
- [ ] Have new queries on list pages been checked with `EXPLAIN`?
- [ ] Are multiple writes inside a transaction? Is only `tx` used inside? No network calls inside?
- [ ] Is there any "read then write" code that should become a conditional `UPDATE ... WHERE`?
- [ ] Are counters incremented in SQL?
- [ ] Is there any loop that runs queries inside (N+1)?
- [ ] Do time and money use the right types? Are local dates computed explicitly?
