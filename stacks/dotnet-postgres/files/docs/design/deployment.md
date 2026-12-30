# Deployment: {{PROJECT_NAME}}

> From the skeleton of the dotnet-postgres stack (`docs/stack/deployment.md`). Fill in the real domain, server and backup
> location, then update the status in the [README](./README.md).

```mermaid
flowchart LR
  dev["Developer<br/><i>Person</i>"]
  users["Users<br/><i>Browser, Windows app</i>"]

  subgraph gh["GitHub"]
    repo["Repo + Actions<br/><i>CI: format, build, test, docker build, audit</i>"]
  end

  subgraph vps["Ubuntu server"]
    caddy["Caddy :443<br/><i>app.example.com</i>"]
    subgraph compose["Docker Compose"]
      migrate["migrate<br/><i>runs once before the server: migrations, creates login {{SLUG_SNAKE}}_app</i>"]
      server["server<br/><i>non-root user, limited to 512 MB RAM</i><br/>listens on 127.0.0.1:8080"]
      db[("db<br/><i>PostgreSQL 18, volume db-data</i>")]
    end
    env[".env<br/><i>permissions 600, secrets</i>"]
  end

  backup[("Backup location<br/><i>off the server</i>")]

  dev -->|"git push, opens PR"| repo
  repo -.->|"git pull on the server, then deploy/deploy.sh"| server
  users -->|"HTTPS"| caddy -->|"Internal HTTP"| server
  migrate -->|"database owner (POSTGRES_PASSWORD)"| db
  migrate -.->|"server runs only after it finishes"| server
  server -->|"login {{SLUG_SNAKE}}_app (APP_DB_PASSWORD)"| db
  env -.->|"POSTGRES_PASSWORD, APP_DB_PASSWORD"| migrate
  env -.->|"env_file, POSTGRES_PASSWORD removed"| server
  db -.->|"scheduled pg_dump (owner)"| backup

  classDef person fill:#08427b,stroke:#052e56,color:#fff
  classDef infra fill:#1168bd,stroke:#0b4884,color:#fff
  classDef store fill:#2f7d4a,stroke:#1f5532,color:#fff
  class dev,users person
  class repo,caddy,migrate,server,env infra
  class db,backup store
```

| Environment | Where it runs                                                 | Notes                                                                                                                                                              |
| ----------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Dev machine | `docker compose up -d db` + `dotnet run --project src/Server` | Dev connection string in `appsettings.Development.json`                                                                                                            |
| Production  | Ubuntu: Caddy + Docker Compose (`migrate`, `server`, `db`)    | The `migrate` container runs migrations as the owner before the server; the server uses the limited login `{{SLUG_SNAKE}}_app`; `pg_dump` is copied off the server |

**Source of truth:** `docker-compose.yml`, `Dockerfile`, `deploy/Caddyfile`, `deploy/deploy.sh`, `.env.example`, `docs/stack/deployment.md`.
