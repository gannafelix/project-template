# Deployment: {{PROJECT_NAME}}

> From the skeleton of the rust-axum stack (`docs/stack/deployment.md`). Choose Docker Compose **or** systemd, delete the
> other one, fill in the real domain and backup location, then update the status in the [README](./README.md).

```mermaid
flowchart LR
  dev["Developer<br/><i>Person</i>"]
  client["Website / app calling the API"]

  subgraph gh["GitHub"]
    repo["Repo + Actions<br/><i>CI: fmt, clippy, test, docker build, audit</i>"]
  end

  subgraph vps["Linux VPS"]
    caddy["Caddy :443<br/><i>api.example.com</i>"]
    subgraph run["Docker Compose or systemd"]
      app["{{SLUG}}<br/><i>non-root user, 256 MB RAM limit</i><br/>listens on 127.0.0.1:8080"]
    end
    data[("data/app.db<br/><i>SQLite, outside the container</i>")]
    env[".env<br/><i>mode 600, secrets</i>"]
  end

  backup[("Backup location<br/><i>outside the VPS</i>")]

  dev -->|"git push, open PR"| repo
  repo -.->|"git pull on the VPS, then rebuild"| app
  client -->|"HTTPS"| caddy -->|"Internal HTTP"| app
  app --> data
  env -.->|"EnvironmentFile / env_file"| app
  data -.->|"periodic backup"| backup

  classDef person fill:#08427b,stroke:#052e56,color:#fff
  classDef infra fill:#1168bd,stroke:#0b4884,color:#fff
  classDef store fill:#2f7d4a,stroke:#1f5532,color:#fff
  class dev,client person
  class repo,caddy,app,env infra
  class data,backup store
```

| Environment | Runs on                                    | Notes                                                  |
| ----------- | ------------------------------------------ | ------------------------------------------------------ |
| Dev machine | `cargo run` (http://127.0.0.1:8080/health) | `.env` from `.env.example`                             |
| Production  | VPS: Caddy + Docker Compose or systemd     | Migrations run at startup; back up `data/` off the VPS |

**Source of truth:** `docker-compose.yml`, `Dockerfile`, `deploy/__SLUG__.service`, `deploy/Caddyfile`,
`docs/stack/deployment.md`.
