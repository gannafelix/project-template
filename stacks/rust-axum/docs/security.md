# Deployment security (stack rust-axum)

> The general principles (do not trust the client, deny by default, least privilege, fail closed, personal data, incident response) are in `docs/13-security-standards.md`. This document covers how to do it concretely on Axum + SQLx + VPS.

## 1. Permission checks

- Check permissions with an **extractor** (`AuthUser`, `AdminUser` implement `FromRequestParts`): a handler with this parameter cannot run without login. Put the extractor before `Json<...>` in the parameter list so the body of an unauthenticated request is not read.
- Do not rely on a route being one "nobody knows about": every route that writes or reads private data has a permission extractor.
- **Ownership is in the SQL statement** (`WHERE id = ? AND owner_id = ?`), check the row count; if nothing is found, return 404 instead of 403 so as not to reveal that the record exists.
- Tokens, sessions: compare secret values with a constant-time comparison (the `subtle` crate or equivalent), not `==`. Store a hash of the token in the DB, not the raw token.

## 2. Input

- All input goes through typed structs + validation (`api-standards.md` section 4). Strings have a length limit from a named constant.
- `RequestBodyLimitLayer` on every route; a body that is too large is blocked before deserialization.
- `TimeoutLayer` on every route; a hung request does not hold resources forever.
- Do not build SQL with `format!` (`database-standards.md` section 5).
- Uploaded files (if any): a separate size limit for that route, check the real type from the first bytes, store under a random name outside the code folder, do not serve them back with the `Content-Type` the user declared.

## 3. CORS and headers

- CORS lists only real domains (`CORS_ORIGINS`), no `Any`, no reflected `Origin`. Turn on `allow_credentials` only when using cookies, and in that case never widen the origin list.
- The API returns JSON, so the minimum security headers are (set in Caddy or with tower-http's `SetResponseHeaderLayer`):

| Header                      | Value                                      |
| --------------------------- | ------------------------------------------ |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains`      |
| `X-Content-Type-Options`    | `nosniff`                                  |
| `Referrer-Policy`           | `no-referrer`                              |
| `Cache-Control`             | `no-store` for responses with private data |

- Hide unnecessary version information: `/health` returns only the application's `status` and `version`, no server information, paths or environment variables.

## 4. Abuse prevention and rate limit

- Public endpoints that write data (contact forms, `leads` sign-ups…) must have a rate limit.
- **Real IP**: behind Caddy, the client IP is in the `X-Forwarded-For` header **set by Caddy**. Trust this header only when the connection comes from `127.0.0.1` (your own proxy); the application does not listen on a public port, so this condition holds when deployed as in `deployment.md`. Do not trust this header if the server is exposed directly to the Internet.
- There is a single process, so an in-memory counter (for example `tower_governor`) works for stopping short bursts; it is lost on restart. For hourly or daily limits, count rows in the DB (by hashed IP, with an index on `(ip_hash, created_at)`).
- Store IPs as **HMAC-SHA256 with a secret salt**, never the raw IP. Limit IPv6 by /64 range.
- The message when blocked is generic (429) and does not say which rule was hit.

## 5. Logs

- **Never write to the log**: personal data, raw IPs, tokens, cookies, the `Authorization` header, request bodies, secrets.
- `TraceLayer` by default logs the method, path, status code and duration. Do not turn on header or body logging. The query string may contain sensitive data: do not put tokens or emails in the query.
- DB errors are logged only in `AppError::into_response` (`tracing::error!(error = %err, ...)`); the client gets only `"internal error"`. `sqlx::Error` does not contain bound values, but constraint messages (`UNIQUE constraint failed: leads.email`) reveal table and column names: never return them to the client.
- Every request has an `x-request-id` (returned to the client, present in the log) for matching without logging personal data.

## 6. Secrets

- Secrets are only in environment variables: `.env` locally, `EnvironmentFile` (systemd) or `env_file` (Docker Compose) on the VPS. The `.env` file on the VPS has mode `600` and is owned by the user running the service.
- `.gitignore` and `.dockerignore` block `.env`. `.env.example` contains only fake values; when adding a new secret, add a fake line to `.env.example` in the same PR.
- Read secrets once in `Config::from_env()`. A type that holds a secret must not have a `derive(Debug)` that prints the value (write your own `Debug` that masks it, or use the `secrecy` crate), so `tracing` or `{:?}` does not print it by accident.
- Generate keys with `openssl rand -base64 32`. When a secret leaks: set a new value on the VPS, restart the service. If it leaked in a commit, replacing it is mandatory; removing it from Git history is not a substitute.

## 7. Server and dependencies

- The application listens on `127.0.0.1`; only 22, 80, 443 are open to the outside. SSH with keys, password and root login turned off.
- Run as a non-root user with restricted write access (systemd `ProtectSystem=strict`, `ReadWritePaths`; Docker `USER app`).
- Apply operating system and base image patches regularly (rebuild the image to get the new `debian:stable-slim`).
- `cargo audit` (or `cargo deny check advisories`) runs in CI to catch crates with published vulnerabilities. `Cargo.lock` is committed, builds use `--locked`.
- GitHub Actions: actions pinned by commit SHA with a version comment, workflows declare `permissions: contents: read`. Secret scanning (for example gitleaks) on every PR.

## 8. Checklist for every PR (stack-specific part)

- [ ] Does the new handler have a permission extractor, or check ownership in SQL?
- [ ] Does input go through typed structs, do strings have a length limit, do unexpected values not cause a 500?
- [ ] No `format!` to build SQL, no `unwrap` in handlers?
- [ ] Do 500 errors reveal no details; does the log contain no personal data, tokens or bodies?
- [ ] Does the new public endpoint have a rate limit?
- [ ] Is the new CORS origin a real domain?
- [ ] Is the new secret read through `Config`, with a fake line in `.env.example`, and not printed by `Debug`?
