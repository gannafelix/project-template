# C4 Container: {{PROJECT_NAME}}

> Follows the skeleton of the nextjs-cloudflare stack. When adding an app (`apps/admin`…), a queue, storage (R2, KV) or
> an external service, add a block and update the status in the [README](./README.md).

```mermaid
flowchart LR
  user["User<br/><i>Browser</i>"]

  subgraph cf["Cloudflare"]
    web["apps/web<br/><i>Worker: Next.js through vinext</i><br/>Pages, server actions, routes"]
    hyperdrive["Hyperdrive<br/><i>Connection pool + query cache</i>"]
    cron["Cron Triggers<br/><i>Scheduled jobs</i>"]
  end

  db[("PostgreSQL<br/><i>Neon or equivalent</i><br/>Main data")]

  user -->|"HTTPS"| web
  cron -->|"Calls on schedule"| web
  web -->|"SQL through Drizzle (2 bindings: with/without cache)"| hyperdrive
  hyperdrive -->|"TCP/TLS"| db

  classDef person fill:#08427b,stroke:#052e56,color:#fff
  classDef internal fill:#1168bd,stroke:#0b4884,color:#fff
  classDef store fill:#2f7d4a,stroke:#1f5532,color:#fff
  class user person
  class web,hyperdrive,cron internal
  class db store
```

| Block         | Technology                            | Responsibility                                                                                        |
| ------------- | ------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `apps/web`    | Next.js (App Router), vinext, Workers | Renders pages, server actions, routes; calls `packages/core` (pure logic) and `packages/db` (queries) |
| Hyperdrive    | Cloudflare Hyperdrive                 | Holds connections to Postgres, caches read queries                                                    |
| Cron Triggers | Cloudflare                            | Scheduled jobs (cleaning up data, sending reminders…); delete if unused                               |
| PostgreSQL    | Postgres                              | The only data source; schema through Drizzle migrations                                               |

`packages/core`, `packages/db`, `packages/theme` are shared libraries, not separately running blocks: draw them in the
component diagram when needed.

**Source of truth:** `apps/*/cloudflare.config.ts` (bindings), `apps/*/package.json`, `packages/db/src/schema.ts`,
`docs/stack/architecture.md`.
