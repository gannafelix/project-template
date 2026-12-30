# Technical architecture (stack nextjs-cloudflare)

> Extends `docs/06-coding-standards.md` (general architecture: Functional Core / Imperative Shell, split by feature). This document covers the part specific to the stack.

## 1. Principles

1. **Lean:** add a component only when there is a real need.
2. **Public pages render on the server**, have structured data and are cached.
3. **Get the foundation right:** schema, migrations, data types, input validation, CI.
4. **Data lives in standard PostgreSQL**, not tied to one provider.

## 2. Technology

| Layer              | Technology                                                  | Notes                                       |
| ------------------ | ----------------------------------------------------------- | ------------------------------------------- |
| Framework          | **Next.js (App Router) running on vinext**                  | vinext runs Next.js on Vite and Workers     |
| Language           | TypeScript (strict)                                         |                                             |
| UI                 | React 19, Tailwind CSS v4, shadcn/ui                        | Mobile-first                                |
| Runtime            | Cloudflare Workers                                          |                                             |
| Database           | PostgreSQL (for example Neon)                               |                                             |
| DB connection      | **Cloudflare Hyperdrive**                                   | 2 bindings: cached and uncached (section 5) |
| ORM and migrations | Drizzle ORM, drizzle-kit, driver `postgres` (postgres.js)   |                                             |
| Input validation   | Zod                                                         |                                             |
| Bot protection     | Workers Rate Limiting, a bot protection service when needed | See `docs/stack/security.md`                |
| Scheduled jobs     | Cron Triggers                                               |                                             |
| Testing            | Vitest (unit, integration), Playwright (e2e)                |                                             |
| Package management | pnpm workspace                                              |                                             |

## 3. Monorepo structure

```
apps/<app>/             Each app is its own Worker (for example apps/web, apps/admin)
packages/core/          PURE business logic
packages/db/            Drizzle schema, migrations, seed, createDb, shared queries
packages/theme/         CSS tokens of the brand identity, shared
e2e/                    Playwright tests
```

```
apps/* ──┬──► packages/db ──► packages/core
         └──────────────────► packages/core
```

| Package         | Contains                                                                                                        | Must not contain                                                                      |
| --------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `packages/core` | Pure functions split by feature: take data, return a decision. The current time is passed in as a parameter     | DB, network, env, `new Date()` inside functions, React, `cloudflare:*`, `drizzle-orm` |
| `packages/db`   | Schema, migrations, seed, `createDb`, shared query functions (`queries/`) that take `db` as the first parameter | Business rules, React, `cloudflare:*`                                                 |
| `apps/*`        | Pages, server actions, routes, UI, DB connection, login. Split by `features/`                                   | Business rules that can be shared (move them down to `core`)                          |

- `core` imports nothing from the project. `db` imports only `core`. Apps import `db` and `core`. Apps do not import each other.
- Import only what is exported (`@app/core`, `@app/db`; the scope name depends on the project), do not import `@app/db/src/...`.
- ESLint (`no-restricted-imports`) blocks every import that crosses a boundary, including `cloudflare:*`, `react`, `drizzle-orm` in `core`.

### 3.1 Inside an app

```
apps/<app>/
├─ app/                      # routing only: thin page.tsx, layout.tsx that call into features/
├─ features/
│  └─ orders/
│     ├─ queries.ts          # DB reads for this feature (takes db)
│     ├─ actions.ts          # server actions: permission → Zod → core → write → audit → revalidate
│     ├─ schemas.ts          # Zod for forms
│     └─ components/         # UI specific to the feature
├─ components/ui/            # shadcn/ui, knows nothing about the business
├─ components/               # shared components that know the business
├─ content/vi.ts             # all user-facing text (TEXT)
├─ lib/                      # infrastructure: db, auth, session, audit
├─ cloudflare.config.ts      # bindings, secrets, cron
└─ vite.config.ts
```

- A feature does not import another feature's `actions` or `queries` directly. If sharing is needed, move the code down to `core` or `packages/db/queries`.
- Queries shared between apps live in `packages/db/src/queries`.

### 3.2 Example server action flow

```ts
// packages/core/src/orders/transitions.ts  — CORE: pure, testable
export function approve(order: OrderState, now: Date): OrderChange {
  /* check the status, compute the deadline */
}

// apps/admin/features/orders/actions.ts  — SHELL: I/O
export async function approveOrderAction(orderId: string) {
  const admin = await requireAdmin(); // permission
  const db = getDb();
  const order = await findOrderForReview(db, orderId); // read
  const change = approve(order, new Date()); // decide (pure)
  await db.transaction(async (tx) => {
    await updateOrder(tx, orderId, change); // write
    await audit(tx, { actorId: admin.id, entityType: "order", entityId: orderId, action: "approve" });
  });
  revalidatePath("/don-hang");
}
```

## 4. Workers

- Each app is one Worker. Bindings (Hyperdrive, rate limit, R2, cron…) are declared in `apps/<app>/cloudflare.config.ts`. The type of `env` is generated automatically (`cf workers types`, run through `pnpm typegen`); do not cast with `env as ...`.
- `cloudflare.config.ts` contains only constants and configuration. Do not import app code into it (`docs/stack/known-issues.md` W11).
- **With several Workers, caches are separate:** when app A calls `revalidatePath`, only its own cache is refreshed. The public app therefore relies on a short cache; if it must update instantly, add an internal route protected by a secret key for the other app to call.
- Each request may run in a different isolate: counters, limits and sessions are **not** stored in memory.
- Side work (notifications, email, webhooks) runs after the response through `ctx.waitUntil()` / `after()`; do not `await` it before returning the response.
- Scheduled work uses a Cron Trigger with a `scheduled` handler in a separate entry (`worker/index.ts`). The vinext dev server does not go through this entry: test cron on the production build.

## 5. Data access and cache

| Binding             | Cache                 | Used for                                                             |
| ------------------- | --------------------- | -------------------------------------------------------------------- |
| `HYPERDRIVE_CACHED` | On (about 60 seconds) | Reading public data: lists, categories, SEO pages                    |
| `HYPERDRIVE`        | Off                   | Every write, admin, authentication, reads right before/after a write |

- The skeleton declares only `HYPERDRIVE`. Add `HYPERDRIVE_CACHED` (a second Hyperdrive configuration with caching on) with the first public page that reads the DB.
- Each request creates a new client from `env.HYPERDRIVE.connectionString`. Do **not** use a global pool.
- Parameters of queries through the cached binding must be stable (for example, round the time to the minute), otherwise the cache never hits (`docs/stack/performance-standards.md` section 4.5).

| Page                                         | How it renders                                        | Refreshed when                                                            |
| -------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------- |
| Public pages (home, list, detail, SEO pages) | ISR about 60 seconds (`export const revalidate = 60`) | The cache expires, or `revalidateTag`/`revalidatePath` in the same Worker |
| Pages with filters or keywords               | Dynamic, read through the cached binding              |                                                                           |
| Logged-in area, admin, API                   | Dynamic, no cache                                     |                                                                           |

- vinext caches a dynamic route (`[slug]`) only when it has `generateStaticParams` (returning `[]` is enough); reading `searchParams` makes the page dynamic (`docs/stack/known-issues.md` R7).
- Do **not** enable `cacheComponents` or PPR while vinext does not fully support them.
- By default vinext keeps the ISR cache in isolate memory; to share it between isolates, configure a KV/CDN adapter, only when there are real TTFB measurements.

## 6. Secrets and configuration

- Secrets live **only** in `.dev.vars` (local) or `wrangler secret put <NAME>` (production). Declare them in `cloudflare.config.ts` with `bindings.secret()`, read them through `env` of `cloudflare:workers`. Non-secret values use `bindings.text(...)`.
- `.gitignore` blocks `.env*` and `.dev.vars*` (except `.env.example`, `.dev.vars.example`, which contain only fake values).
- CI creates single-use secrets for each job (`openssl rand -base64 32`) and stores them nowhere.
- Details: `docs/stack/security.md` section 5.

## 7. Environments and deployment

| Environment       | Worker                              | Database                                                    |
| ----------------- | ----------------------------------- | ----------------------------------------------------------- |
| Local             | vinext dev server (runs in workerd) | Postgres in Docker. Hyperdrive uses `localConnectionString` |
| Preview (each PR) | Preview version of the Worker       | Separate DB branch (if the provider supports it)            |
| Production        | Worker on the domain                | Main DB                                                     |

- **CI steps:** install (`--frozen-lockfile`) → `pnpm check` → build → migrate → deploy. Migrations run **before** new code is deployed. The skeleton's CI stops at build: until you add a deploy job, deploy by hand with `pnpm --filter web run deploy`.
- The local Docker Postgres uses a port other than 5432 (to avoid clashing with an already installed Postgres) and listens only on `127.0.0.1`.
- Each app has its own dev port in `vite.config.ts`. From the second app on, also give each one its own `inspectorPort` (`docs/stack/known-issues.md` W9).

## 8. Technical risks

| Risk                                              | How to handle it                                                                                                                          |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| vinext is not 100% compatible yet                 | Check ISR, server actions, route handlers and the auth library early. If blocked, switch to OpenNext (the code is still standard Next.js) |
| The Hyperdrive cache returns stale data           | Separate the 2 bindings. Every read after a write uses the uncached binding                                                               |
| The auth library does not run reliably on Workers | Check early, have a fallback plan                                                                                                         |
