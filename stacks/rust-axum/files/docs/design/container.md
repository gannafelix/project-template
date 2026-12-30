# C4 Container: {{PROJECT_NAME}}

> From the skeleton of the rust-axum stack. When adding a worker, queue or external service, add a block and update the
> status in the [README](./README.md).

```mermaid
flowchart LR
  client["Website / app calling the API<br/><i>Domain in CORS_ORIGINS</i>"]

  subgraph vps["Server"]
    caddy["Caddy<br/><i>Reverse proxy, HTTPS, HSTS</i>"]
    api["API {{SLUG}}<br/><i>Rust, Axum, Tokio</i><br/>Route, middleware, AppError"]
    db[("SQLite<br/><i>WAL, file in data/</i>")]
  end

  client -->|"HTTPS JSON"| caddy
  caddy -->|"HTTP 127.0.0.1:8080"| api
  api -->|"SQLx, parameterized queries"| db

  classDef external fill:#8a8a8a,stroke:#5c5c5c,color:#fff
  classDef internal fill:#1168bd,stroke:#0b4884,color:#fff
  classDef store fill:#2f7d4a,stroke:#1f5532,color:#fff
  class client external
  class caddy,api internal
  class db store
```

| Block  | Technology             | Responsibility                                                                              |
| ------ | ---------------------- | ------------------------------------------------------------------------------------------- |
| Caddy  | Caddy                  | Opens 80/443, issues certificates, HSTS, forwards to the API                                |
| API    | Axum, tower-http, SQLx | Validates, checks permissions, calls pure logic in `src/<feature>/`, consistent JSON errors |
| SQLite | SQLite (WAL)           | Main data; migrations in `migrations/` run at startup                                       |

**Source of truth:** `src/lib.rs` (router, middleware), `src/config.rs`, `migrations/`, `deploy/Caddyfile`,
`docs/stack/architecture.md`.
