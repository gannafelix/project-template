# Deployment: {{PROJECT_NAME}}

> From the skeleton of the nextjs-npm stack. Choose **one** way to run (Node server or static export), delete the other
> branch, fill in the real domain and hosting, then update the status in the [README](./README.md).

```mermaid
flowchart LR
  dev["Developer<br/><i>Person</i>"]
  user["User<br/><i>Browser</i>"]

  subgraph gh["GitHub"]
    repo["Repo + Actions<br/><i>CI: check, build, e2e, secret scan</i>"]
  end

  subgraph nodehost["Option 1: Node server (VPS or a platform that runs Node)"]
    proxy["Reverse proxy + TLS<br/><i>Caddy or the platform's own</i>"]
    server["next start<br/><i>listens internally only</i>"]
  end

  subgraph statichost["Option 2: Static export"]
    cdn["CDN / static hosting<br/><i>out/ folder</i>"]
  end

  dev -->|"git push, open PR"| repo
  repo -->|"Deploy on merge into main"| server
  repo -.->|"or"| cdn
  user -->|"HTTPS"| proxy --> server
  user -.->|"HTTPS"| cdn

  classDef person fill:#08427b,stroke:#052e56,color:#fff
  classDef infra fill:#1168bd,stroke:#0b4884,color:#fff
  class dev,user person
  class repo,proxy,server,cdn infra
```

| Environment | Where it runs                                       | Notes                                                                 |
| ----------- | --------------------------------------------------- | --------------------------------------------------------------------- |
| Dev machine | `npm run dev` (http://localhost:3000)               | Secrets in `.env.local`                                               |
| Production  | Node server behind a reverse proxy, or a static CDN | `NEXT_PUBLIC_SITE_URL` is the real domain; secrets only on the server |

**Source of truth:** `next.config.ts` (`output`), `.github/workflows/`, `docs/stack/architecture.md` section 6.
