<!-- DOCS -->

| Monorepo architecture, Workers, Hyperdrive, cache, secrets | `docs/stack/architecture.md` |
| TypeScript, ESLint, React | `docs/stack/typescript-standards.md` |
| Building UI | `docs/stack/frontend-standards.md` |
| Touching the database | `docs/stack/database-standards.md` |
| Optimizing, adding queries or libraries | `docs/stack/performance-standards.md` |
| Adding or changing public pages (SEO, GEO) | `docs/stack/seo-standards.md` |
| CSP, headers, rate limit, Workers secrets | `docs/stack/security.md` |
<!-- RULES -->

Next.js (App Router) running through **vinext** on **Cloudflare Workers**, pnpm monorepo, TypeScript strict, Tailwind v4 + shadcn/ui, Drizzle + Postgres (through Hyperdrive), Vitest, Playwright.

- Dependencies go one way: `apps/<app>` → `packages/db` → `packages/core`. `packages/core` is pure business logic (no DB, network, env, or `new Date()` inside). Apps do not import each other; import only what a package exports.
- A feature's code lives in `apps/<app>/features/<name>/` (`queries.ts`, `actions.ts`, `schemas.ts`, `components/`). `app/**/page.tsx` only takes params, calls queries, composes components.
- Server actions follow this order: check permissions → Zod → read DB → pure function in core → write in a transaction → `audit()` → `revalidatePath`.
- Schema changes go through `pnpm db:generate`; read the generated SQL carefully. Each request creates a new DB client (Hyperdrive), no global pool.
- **All user-facing text lives in `apps/<app>/content/vi.ts`**. Client files import only the text groups they use.
- Secrets only in `.dev.vars` (local) or `wrangler secret`, declared with `bindings.secret()`.
- Detailed rules for changing UI, database, TypeScript, tests are in `.claude/rules/` (Claude loads them automatically when touching matching files) and `docs/stack/`.
