# C4 Container: {{PROJECT_NAME}}

> From the skeleton of the dotnet-postgres stack. When adding a worker, queue or external service, add a block and update
> the status in the [README](./README.md). If there is no Windows app, delete the `desktop` block.

```mermaid
flowchart LR
  browser["Browser<br/><i>Web user</i>"]
  desktop["Windows app<br/><i>C#, WPF</i><br/>shares the Core logic"]

  subgraph vps["Ubuntu server"]
    caddy["Caddy<br/><i>Reverse proxy, HTTPS, HSTS</i>"]
    server["Server {{SLUG}}<br/><i>C#, ASP.NET Core</i><br/>Endpoint, ProblemDetails, health check"]
    db[("PostgreSQL<br/><i>Docker volume</i>")]
  end

  browser -->|"HTTPS"| caddy
  desktop -->|"HTTPS JSON"| caddy
  caddy -->|"HTTP 127.0.0.1:8080"| server
  server -->|"EF Core, Npgsql, parameterized queries"| db

  classDef external fill:#8a8a8a,stroke:#5c5c5c,color:#fff
  classDef internal fill:#1168bd,stroke:#0b4884,color:#fff
  classDef store fill:#2f7d4a,stroke:#1f5532,color:#fff
  class browser external
  class caddy,server,desktop internal
  class db store
```

| Block       | Technology            | Responsibility                                                                                                            |
| ----------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Caddy       | Caddy                 | Opens 80/443, issues certificates, HSTS, forwards to the server                                                           |
| Server      | ASP.NET Core, EF Core | Validates, checks permissions, calls pure logic in `src/Core/`, `ProblemDetails` errors                                   |
| PostgreSQL  | PostgreSQL 18         | Main data; EF Core migrations run in the one-off `migrate` container before the server (at server startup in development) |
| Windows app | WPF                   | UI on Windows machines, calls the server's API; shared rules live in `Core`                                               |

**Source of truth:** `src/Server/Program.cs`, `src/Server/Data/`, `docker-compose.yml`, `deploy/Caddyfile`,
`docs/stack/architecture.md`.
