# Rust standards (stack rust-axum)

> Supplements `docs/06-coding-standards.md` (general principles for functions, naming, errors, comments). This document covers what is specific to Rust. What `rustfmt` and `clippy` can catch, let the tools catch.

## 1. Tools

- `cargo fmt` with the default configuration. CI runs `cargo fmt --check`.
- `cargo clippy --all-targets --locked -- -D warnings`: every warning is an error, including in tests.
- `--locked` in CI and Docker: builds exactly the committed `Cargo.lock`. `Cargo.lock` is always committed (this is an application, not a library).
- Lints are declared in `Cargo.toml` so they apply to every target:

```toml
[lints.rust]
unsafe_code = "forbid"

[lints.clippy]
unwrap_used = "warn"
expect_used = "warn"
```

- Tests and `main.rs` may use `unwrap`/`expect`: put `#![allow(clippy::unwrap_used, clippy::expect_used)]` at the top of the test file, with a comment giving the reason. Otherwise do not use `#[allow(...)]` to get past a lint.

## 2. Naming

| Item                                 | Convention                                                                                | Example                            |
| ------------------------------------ | ----------------------------------------------------------------------------------------- | ---------------------------------- |
| Modules, files, functions, variables | `snake_case`                                                                              | `routes/orders.rs`, `create_order` |
| Types, traits, enum variants         | `UpperCamelCase`                                                                          | `OrderStatus::Paid`                |
| Constants                            | `UPPER_SNAKE_CASE`                                                                        | `MAX_ITEMS_PER_ORDER`              |
| JSON fields                          | follow the API contract (`api-standards.md`), converted with `#[serde(rename_all = ...)]` |                                    |

Rust files use `snake_case` (required by the language) instead of the core's `kebab-case`.

## 3. Errors

- **No `unwrap()`, `expect()`, `panic!`, or `[i]` indexing that can go out of bounds** in code that runs in production. Exceptions: `main.rs` at startup (stop immediately if the configuration is wrong) and tests. A handler panic becomes a 500 for that request only (`CatchPanicLayer`); a panic elsewhere (startup, a background task) is not caught by it.
- Functions that can fail return `Result<T, E>` and use `?`. A module with its own errors declares an `enum` with `thiserror` (`ConfigError`, `AppError`); do not use `String` or `Box<dyn Error>` as an error in the library. `Box<dyn Error>` only in `main`.
- Handlers return `Result<_, AppError>`. Library errors (for example `sqlx::Error`) enter `AppError` through `#[from]`; business errors are separate variants (`NotFound`, `BadRequest(String)`; add others such as `Conflict` when needed). How they map to HTTP: `api-standards.md` section 3.
- Do not swallow errors with `let _ = ...` or `.ok()` when the error is meaningful. When ignoring one on purpose, comment the reason (for example `.env` is optional).
- Business functions return typed errors (`Result<Change, RejectReason>`); the handler converts them to `AppError`.

## 4. Data types

- **Newtypes for ids and business values**, so one id is not passed where another is expected:

```rust
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[sqlx(transparent)]
pub struct OrderId(pub i64);

/// Money in dong (the smallest unit), never floating point.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize, sqlx::Type)]
#[sqlx(transparent)]
pub struct Money(pub i64);
```

- **Status is an `enum`**, not loose strings. Store it in the DB as a string with `#[derive(sqlx::Type)] #[sqlx(rename_all = "snake_case")]`, with a `CHECK` in the table.
- Once validated, convert a value to a checked type (for example `Phone`, `Email` with a `parse` function that returns `Result`). The inside accepts only checked types: "parse, don't validate".
- Add and subtract money with `checked_add`/`checked_sub` or check the limits first; overflow is an error, do not let it wrap around.
- `Option` instead of conventional "empty" values (`0`, `""`, `-1`).

## 5. Pure business logic

- Lives in the feature's own module (`src/orders/`), does not import `axum`, `sqlx`, `tokio`, does not read env, does not call `SystemTime::now()` or `Utc::now()` inside: the current time is passed in as a parameter.
- Takes references or narrow types (only the fields it needs), returns new values; does not modify input data unless the function name says so.
- Tests in the same file:

```rust
#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_cancel_after_shipping() {
        assert_eq!(cancel(OrderStatus::Shipped), Err(RejectReason::AlreadyShipped));
    }
}
```

## 6. Async

- Do not call blocking functions (reading large files, heavy computation, `std::thread::sleep`) in a handler. When needed, use `tokio::task::spawn_blocking`.
- Do not hold a `std::sync::Mutex` across `.await`. Avoid shared in-memory state when the DB can do the job.
- Do not `tokio::spawn` an important data write and leave it unattended: when the process stops, it is lost. Work that must run for certain is written to a table and then processed.

## 7. Logs

- Use `tracing` (`info!`, `warn!`, `error!`) with structured fields: `tracing::error!(error = %err, "database error")`. No `println!`.
- Do not log personal data, tokens, the `Authorization` header or request bodies (see `security.md` section 5).

## 8. Dependencies

- A new crate needs its reason stated in the PR; check its downloads, maintainers and latest release. Turn off `default-features` and enable only the features needed (as `sqlx`, `tokio`, `tower-http` are declared).
- The release profile favors a small file for the VPS: `lto = "fat"`, `codegen-units = 1`, `strip = true`. Do **not** set `panic = "abort"`: `CatchPanicLayer` would stop working, and one handler panic would end the whole process (`architecture.md`).
