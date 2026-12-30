<!-- DOCS -->

| Router, middleware, AppState, configuration, request flow | `docs/stack/architecture.md` |
| Writing Rust | `docs/stack/rust-standards.md` |
| Adding or changing an endpoint (JSON errors, validation, CORS) | `docs/stack/api-standards.md` |
| Touching the database (SQLite, SQLx, migration) | `docs/stack/database-standards.md` |
| Deployment: Docker Compose, systemd, Caddy, backup | `docs/stack/deployment.md` |
| Headers, rate limit, secrets, logs | `docs/stack/security.md` |
<!-- RULES -->

Rust 2024 + Axum 0.8 (Tokio), SQLx + SQLite (WAL), tower-http, `tracing`, `thiserror`. A single executable behind a reverse proxy (Caddy handles HTTPS).

- Handlers in `src/routes/` only orchestrate; business logic lives in `src/<feature>/`, pure (does not import `axum`, `sqlx`, `tokio`), with `#[cfg(test)] mod tests`. Modules are named in `snake_case`.
- No `unwrap()`/`expect()` outside `main.rs` and tests. Handler errors are `AppError` → JSON `{"error": "..."}`; 500 errors do not reveal details.
- A migration is a new file `migrations/NNNN_name.sql`. Editing a file that has already run makes the app fail at startup (SQLx stores checksums).
- On Windows without Visual Studio Build Tools, cargo cannot link: run through Docker (`docs/stack/known-issues.md` W1).
- Secrets only through environment variables (`.env` locally, `EnvironmentFile`/`env_file` on the VPS).
- Detailed rules for writing Rust, APIs, database and tests are in `.claude/rules/` (Claude loads them automatically when touching matching files) and `docs/stack/`.
