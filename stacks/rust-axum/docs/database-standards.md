# Database standards (stack rust-axum)

> SQLite (WAL mode) through SQLx. Supplements the data section of `docs/06-coding-standards.md`.

## 1. Principles

1. **The database is the last line of defense for the data.** Any constraint that can be declared (`NOT NULL`, `UNIQUE`, `FOREIGN KEY`, `CHECK`) is declared in the table.
2. **Every schema change goes through a migration**, tried on a clean DB (the integration tests do this on every run).
3. **SQLite has only one writer at a time.** Write transactions must be short; do not hold a transaction across a network call.
4. **Write queries that are safe under concurrent requests.** Always assume by default that two requests run in parallel.

## 2. Connection

Configuration in `src/db.rs`:

| Option                    | Value in the template | Why                                                                                                                 |
| ------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `journal_mode(Wal)`       | WAL                   | Readers are not blocked while someone is writing                                                                    |
| `synchronous(Normal)`     | NORMAL                | Safe with WAL and much faster than `FULL`; a power loss may lose the last transaction but does not corrupt the file |
| `foreign_keys(true)`      | on                    | SQLite has foreign keys **off by default**; they must be turned on for each connection                              |
| `busy_timeout`            | 5 seconds             | Waits for another writer to finish instead of reporting `database is locked` right away                             |
| `create_if_missing(true)` | on                    | Creates the file on the first run (the folder holding the file is created in `connect`)                             |
| `max_connections`         | 5                     | There is only one writer; more connections are not faster and cost RAM                                              |
| `acquire_timeout`         | 5 seconds             | When the pool is exhausted, fail clearly instead of hanging                                                         |

- Close the pool on shutdown (`pool.close().await`) to checkpoint the WAL into the main file.
- The `*.db`, `*.db-wal`, `*.db-shm` files are in the `data/` folder, already gitignored. **Do not** copy the `.db` file alone while `.db-wal` still exists (see section 7).

## 3. Migrations

- Files `migrations/NNNN_name.sql` (`0001_orders.sql`, `0002_leads_add_source.sql`), run in number order, each file once. `sqlx::migrate!("./migrations")` embeds the migrations into the executable at build time and runs them at startup.
- **Do not edit a migration file that has already run** in any environment: SQLx stores checksums, and an edited file stops the server from starting. To change something, create a new file.
- The `migrate!` macro reads the folder only at compile time. The skeleton's `build.rs` (`cargo:rerun-if-changed=migrations`) makes cargo rebuild when a migration file is added; keep it (`docs/stack/known-issues.md` S3).
- SQLite's `ALTER TABLE` is limited (cannot change a column type, cannot add a constraint to an existing column). For large changes: create a new table → copy the data → drop the old table → rename, in one migration, followed by `PRAGMA foreign_key_check`.
- Follow expand → contract: first add the column with a default value, new code uses the new column, and only a later deploy drops the old column.

## 4. Naming and data types

| Item        | Convention                                                         | Example                                                             |
| ----------- | ------------------------------------------------------------------ | ------------------------------------------------------------------- |
| Table       | `snake_case`, plural                                               | `orders`, `leads`                                                   |
| Column      | `snake_case`                                                       | `created_at`, `total_amount`                                        |
| Primary key | `id INTEGER PRIMARY KEY`                                           | In Rust, wrapped in the newtype `OrderId(i64)`                      |
| Foreign key | `<singular table>_id`, with an index, with an explicit `ON DELETE` | `order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE` |
| Index       | `<table>_<column>_idx`                                             | `orders_status_created_at_idx`                                      |

| Kind of data | SQLite type                                        | Rust type                     | Notes                              |
| ------------ | -------------------------------------------------- | ----------------------------- | ---------------------------------- |
| Money        | `INTEGER`                                          | `Money(i64)`                  | Dong (smallest unit). Never `REAL` |
| Status       | `TEXT` + `CHECK (status IN (...))`                 | `enum` + `sqlx::Type`         |                                    |
| Time         | `TEXT` (ISO 8601, UTC) or `INTEGER` (Unix seconds) | Use one type for the whole DB | SQLite has no dedicated time type  |
| True/false   | `INTEGER` + `CHECK (x IN (0, 1))`                  | `bool`                        |                                    |

- New tables should be declared `STRICT` so SQLite rejects values of the wrong type (by default SQLite accepts almost any type in any column).

## 5. Queries

- Always parameterized: `sqlx::query("... WHERE id = ?").bind(id)` or the `query!`/`query_as!` macros. **No** `format!` to join SQL with outside data. For a dynamic column name/sort direction, choose from an existing `enum`; do not take the string from the client.
- The `query!` macro checks SQL at compile time but needs a DB or offline data (`cargo sqlx prepare`, the `.sqlx/` folder committed to the repo, CI sets `SQLX_OFFLINE=true`). If that is not set up yet, use plain `query`/`query_as` and rely on integration tests.
- **Change state** with one conditional write statement, then check the row count (add the `Conflict` variant to `AppError` first, `api-standards.md` section 3):

```rust
let done = sqlx::query("UPDATE orders SET status = ?, updated_at = ? WHERE id = ? AND status = ?")
    .bind(OrderStatus::Cancelled)
    .bind(now)
    .bind(id)
    .bind(OrderStatus::Pending)
    .execute(&mut *tx)
    .await?
    .rows_affected();
if done == 0 {
    return Err(AppError::Conflict("the order status has already changed".into()));
}
```

- Increment counters in SQL: `UPDATE leads SET view_count = view_count + 1 WHERE id = ?`.
- Avoid N+1: use `JOIN` or `WHERE id IN (...)` (build the list of `?` from the number of items, still binding each value).
- Get the id just created with `RETURNING id` or the result's `last_insert_rowid()`.

## 6. Transactions

- For several write statements: `let mut tx = pool.begin().await?; ... tx.commit().await?;`. If `commit` is skipped (a `?` error midway), SQLx rolls back automatically when `tx` is dropped.
- Inside, use only `&mut *tx`, not `pool` (which takes another connection and may wait for the very transaction holding the write lock).
- No network calls and no `await` on work unrelated to the DB inside a transaction.
- A transaction that reads first and then writes can hit `database is locked` even with `busy_timeout` (SQLite does not upgrade a read lock to a write lock while someone else is writing). Prefer one conditional write statement as in section 5; if you need to read in a write transaction, start it with a write statement.

## 7. Backup

- **Do not copy the `.db` file directly** while the server is running: new data may still be in `.db-wal`, so the copy would be incomplete or corrupt.
- Use the `.backup` command of `sqlite3`, which is safe while the server is running:

```bash
sqlite3 data/app.db ".backup 'backup/app-$(date +%F).db'"
```

- Or `VACUUM INTO 'backup/app.db'` (creates a compact copy, also safe while running).
- Schedule, how many copies to keep, copying off the VPS: `deployment.md` section 6. A backup that has never been test-restored counts as no backup.

## 8. When to move to Postgres

SQLite is enough for one server with a moderate write load. Consider moving when **one** of these signs appears (measured, not by feel):

- You need to run **more than one application server** writing to the same DB.
- `database is locked` errors or write wait times clearly rise in the logs even though transactions are already short.
- You need features SQLite does not have: role-based permissions in the DB, good Vietnamese full-text search, indexed `jsonb`/array types, built-in replication.
- The data and the recovery requirements outgrow file-based backup.

Prepare from the start to make the move easy: queries gathered in `queries` functions, standard SQL (avoid SQLite-only functions), money as integers, time in UTC. SQLx supports Postgres with the same way of writing; the parts to change are data types, placeholders (`?` → `$1`) and migrations.
