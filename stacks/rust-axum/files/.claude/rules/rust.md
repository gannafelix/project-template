---
paths:
  - "**/*.rs"
---

# When writing Rust

Details: `docs/stack/rust-standards.md`.

- No `unwrap()`/`expect()` outside `main.rs` (at startup) and tests. Use `?` and typed errors.
- Handler errors are `AppError` (`thiserror`); library errors are converted into it with `#[from]`. Do not return `String` as an error.
- `cargo clippy -D warnings` must be clean. No `#[allow(...)]` to get past a lint; if you must use it, write the reason right next to it.
- No `unsafe` (`unsafe_code = "forbid"`).
- Module boundaries: a feature's submodules are declared `mod` (private); `pub use` only the part other features may use. Do not open a `pub mod` for convenience: the compiler is what stops changes from spreading between features (`docs/06`).
- Strong types: ids and business values use newtypes (`OrderId(i64)`, `Money(i64)`), statuses use `enum`.
- Business logic is pure functions (current time passed in), with `#[cfg(test)] mod tests` in the same file.
- Tests may use `unwrap()`/`expect()` (put `#![allow(clippy::unwrap_used, clippy::expect_used)]` at the top of the test file, as in `tests/health.rs`).
