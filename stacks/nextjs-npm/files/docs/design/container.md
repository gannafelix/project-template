# C4 Container: {{PROJECT_NAME}}

> From the skeleton of the nextjs-npm stack. If there is a real backend API, a CMS or an external service (forms,
> analytics), add a block and update the status in the [README](./README.md).

```mermaid
flowchart LR
  user["User<br/><i>Browser</i>"]

  subgraph app["Next.js application"]
    next["Next.js app<br/><i>App Router, Node server or static export</i><br/>Pages, metadata, route handlers"]
    content["content/<br/><i>Page data + user-facing text (TypeScript)</i>"]
  end

  api["Backend API<br/><i>Separate system, if any</i>"]

  user -->|"HTTPS"| next
  next -->|"import at build/render"| content
  next -.->|"fetch on the server (Zod validates returned data)"| api

  classDef person fill:#08427b,stroke:#052e56,color:#fff
  classDef internal fill:#1168bd,stroke:#0b4884,color:#fff
  classDef external fill:#8a8a8a,stroke:#5c5c5c,color:#fff
  class user person
  class next,content internal
  class api external
```

| Block       | Technology               | Responsibility                                                               |
| ----------- | ------------------------ | ---------------------------------------------------------------------------- |
| Next.js app | Next.js, React, Tailwind | Renders pages on the server (prerender when possible), SEO, security headers |
| `content/`  | Typed TypeScript files   | Today's content source; switch to a CMS/API without changing components      |
| Backend API | Depends on the project   | Dashed line: not in the skeleton yet. Delete if unused                       |

**Source of truth:** `next.config.ts`, `content/`, `lib/` (functions that call the API), `.env.example`, `docs/stack/architecture.md`.
