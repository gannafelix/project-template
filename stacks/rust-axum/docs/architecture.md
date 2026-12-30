# Technical architecture (stack rust-axum)

> Supplements `docs/06-coding-standards.md` (general architecture: Functional Core / Imperative Shell, split by feature). This document covers what is specific to the stack.

## 1. Principles

1. **A single executable.** No database server or runtime to install on the VPS. Runs on low-spec machines.
2. **Few parts.** Add crates, services or queues only when there is a real need (measurements, business requirements).
3. **Clear boundaries:** handlers do the I/O, pure business modules make the decisions.
4. **Configuration is read once at startup**; if it is wrong, stop immediately with a clear error, do not run with half-valid values.

## 2. Technology

| Layer         | Technology                                               | Notes                                                                         |
| ------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Language      | Rust, edition 2024                                       | `stable` toolchain                                                            |
| Web framework | Axum 0.8 on Tokio                                        |                                                                               |
| Middleware    | tower-http                                               | CORS, timeout, body limit, compression, request id, request log               |
| Database      | SQLite (WAL mode)                                        | One file on disk. When to move to Postgres: `database-standards.md` section 8 |
| DB access     | SQLx (`sqlite`, `migrate`, `macros`)                     | Plain SQL migrations in `migrations/`                                         |
| Errors        | `thiserror`                                              | One `AppError` for all handlers                                               |
| Logs          | `tracing` + `tracing-subscriber`                         | Readable text locally, one-line JSON in production                            |
| Configuration | Environment variables, `dotenvy` reads `.env` locally    |                                                                               |
| Testing       | `cargo test`, integration tests call the router directly | `tower::ServiceExt::oneshot`, no network port opened                          |
| Deployment    | Docker Compose or systemd, Caddy handles HTTPS           | `deployment.md`                                                               |

## 3. Structure

```
src/
├─ main.rs              # startup, no logic
├─ lib.rs               # AppState, app(state, &config) -> Router
├─ config.rs            # Config::from_env() -> Result<Config, ConfigError>
├─ db.rs                # connect(url) -> SqlitePool, runs migrations
├─ error.rs             # AppError + IntoResponse
├─ routes/
│  ├─ mod.rs            # router(): registers every route
│  ├─ health.rs
│  └─ orders.rs         # handlers of the orders group
└─ orders/              # pure business logic of orders (no axum, no sqlx)
   └─ mod.rs            # functions + #[cfg(test)] mod tests
migrations/0001_orders.sql
tests/orders.rs         # integration tests through the router
```

- `main.rs` is a thin binary crate; everything else is in the library crate (`lib.rs`) so `tests/` reuses exactly the same `app()` as production.
- Business modules do not import `axum`, `sqlx`, `tokio`, do not read env, do not call the system clock. The handler reads data, calls the pure function, writes the result.
- Queries reused by several handlers go next to the feature (for example `src/orders/queries.rs`); the functions take `&SqlitePool` or `&mut SqliteConnection` as the first parameter.
- Adding a new API: migration (if a table is needed) → business module with tests → handler in `routes/<group>.rs` returning `Result<_, AppError>` → register in `routes/mod.rs` → tests in `tests/`.

## 4. Startup and shutdown

Order in `main.rs`:

1. `dotenvy::dotenv()` (ignored if there is no file; on the VPS the variables come from systemd or Docker).
2. `Config::from_env()?`: exit immediately if the configuration is wrong.
3. Initialize `tracing` from `LOG_FORMAT` and `RUST_LOG`.
4. `db::connect()`: create the folder holding the DB file if missing, open the pool, run migrations.
5. Bind `TcpListener`, `axum::serve(...).with_graceful_shutdown(...)`.
6. On Ctrl+C or SIGTERM (sent by systemd and Docker when stopping), stop accepting new requests, wait for running requests to finish, then `pool.close().await` so SQLite writes the WAL into the main file.

## 5. AppState and middleware

- `AppState` holds only shared things that are cheap to clone (`SqlitePool` is already reference-counted). Do not use a `Mutex<HashMap>` as a cache or counter without a reason; data that must persist goes in the DB.
- Layer order: in Axum, a layer added **later** wraps on the **outside**. Current order, from the outside in:

| Layer (outside → inside)    | Why it is at this position                                                                                                                                                             |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SetRequestIdLayer`         | Attaches `x-request-id` before logging, so every log line has an id (kept as is if the client sent one)                                                                                |
| `TraceLayer`                | Logs every request at INFO level, including requests blocked by CORS, timeout or limits. The `middleware::request_span` span records only the method, path (without query), request id |
| `PropagateRequestIdLayer`   | Returns `x-request-id` to the client for matching against the log                                                                                                                      |
| `SetResponseHeaderLayer` ×3 | `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store` (only when the route has not set it). HSTS is set in Caddy                                |
| `CorsLayer`                 | Answers preflight before spending work on processing                                                                                                                                   |
| `CompressionLayer`          | Compresses responses                                                                                                                                                                   |
| `map_response(json_errors)` | Turns errors produced outside handlers (404 route, 405, 408, 413, malformed JSON) into `{"error"}`. Placed outside `TimeoutLayer` to catch the 408                                     |
| `CatchPanicLayer`           | When a handler panics, returns 500 for that request only; the panic message goes only to the log. Needs the default `panic` (unwind) in `[profile.release]`, not `abort`               |
| `TimeoutLayer` (408)        | Cuts off requests running longer than `REQUEST_TIMEOUT_SECS`                                                                                                                           |
| `RequestBodyLimitLayer`     | Rejects bodies over `BODY_LIMIT_BYTES` before the handler reads them                                                                                                                   |

- **The permission check (guard)** is not a layer but an extractor (`AuthUser`, `AdminUser`), see `security.md` section 1: a route that needs permissions has that parameter in its handler. It does not exist yet because no endpoint needs login yet.

- When adding new middleware, record it in this table and have a test that proves it runs (for example a test that checks the header).

## 6. Configuration

| Variable               | Default in the template                | Notes                                                 |
| ---------------------- | -------------------------------------- | ----------------------------------------------------- |
| `HOST`, `PORT`         | `127.0.0.1`, `8080`                    | In Docker it is `0.0.0.0`, port mapped to `127.0.0.1` |
| `DATABASE_URL`         | `sqlite://data/<app>.db`               | The file is created if it does not exist              |
| `CORS_ORIGINS`         | The dev `http://localhost:<port>` URLs | Comma-separated list; only real domains in production |
| `REQUEST_TIMEOUT_SECS` | `15`                                   |                                                       |
| `BODY_LIMIT_BYTES`     | `65536`                                |                                                       |
| `LOG_FORMAT`           | `text`                                 | `json` in production                                  |
| `RUST_LOG`             | `<crate>=info,tower_http=info`         | `tracing-subscriber` filter                           |

- New variable: add it to `Config`, read and parse it in `from_env()`, add it to `.env.example` in the same PR. Do not scatter `std::env::var` calls across handlers.

## 7. Testing

| Kind              | Where                                           | Used for                                                                    |
| ----------------- | ----------------------------------------------- | --------------------------------------------------------------------------- |
| Unit              | `#[cfg(test)] mod tests` in the business module | Every logic branch of the pure functions                                    |
| Integration (API) | `tests/*.rs`                                    | Call `app(...)` with `oneshot`: status code, JSON, headers, CORS, DB writes |

- Each integration test creates **its own DB file** in the temp folder (already migrated). Do not use `sqlite::memory:` with a pool: each connection in the pool would get its own empty DB.
- Tests make no network calls and do not depend on run order.
