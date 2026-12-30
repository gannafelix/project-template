# Deployment: {{PROJECT_NAME}}

> Follows the skeleton of the nextjs-cloudflare stack. Fill in the real domain, Postgres provider and region, then
> update the status in the [README](./README.md).

```mermaid
flowchart LR
  dev["Developer<br/><i>Person</i>"]
  user["User<br/><i>Browser</i>"]

  subgraph gh["GitHub"]
    repo["Repo + Actions<br/><i>CI: check, e2e, secret scanning</i>"]
  end

  subgraph edge["Cloudflare (global edge network)"]
    dns["DNS + TLS<br/><i>example.com</i>"]
    worker["Worker apps/web<br/><i>vinext build</i>"]
    secrets["Worker secrets<br/><i>wrangler secret</i>"]
    hd["Hyperdrive"]
  end

  subgraph dbhost["Postgres provider (for example Neon)"]
    pg[("PostgreSQL<br/><i>provider's automatic backups</i>")]
  end

  dev -->|"git push, open PR"| repo
  dev -.->|"pnpm --filter web run deploy"| worker
  user -->|"HTTPS"| dns --> worker
  secrets -.->|"binding"| worker
  worker --> hd -->|"TLS"| pg

  classDef person fill:#08427b,stroke:#052e56,color:#fff
  classDef infra fill:#1168bd,stroke:#0b4884,color:#fff
  classDef store fill:#2f7d4a,stroke:#1f5532,color:#fff
  class dev,user person
  class repo,dns,worker,secrets,hd infra
  class pg store
```

| Environment | Runs on                                        | Notes                                                                                                            |
| ----------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Dev machine | `pnpm dev` + Postgres in Docker (`pnpm db:up`) | Secrets in `.dev.vars`                                                                                           |
| Production  | Cloudflare Workers + Postgres                  | Secrets with `wrangler secret`; migrations run before deploy. Deployed by hand until a deploy job is added to CI |

**Source of truth:** `apps/*/cloudflare.config.ts`, `.github/workflows/`, `docker-compose.yml`, `docs/stack/architecture.md`.
