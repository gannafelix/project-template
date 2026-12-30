<!-- DOCS -->

| App architecture, content, API data, caching, deployment | `docs/stack/architecture.md` |
| TypeScript, ESLint, React | `docs/stack/typescript-standards.md` |
| Building UI | `docs/stack/frontend-standards.md` |
| Optimizing, adding a page or library | `docs/stack/performance-standards.md` |
| Adding or changing a public page (SEO, GEO) | `docs/stack/seo-standards.md` |
| Headers, CSP, `NEXT_PUBLIC_*` variables | `docs/stack/security.md` |
<!-- RULES -->

Next.js (App Router, recent version), npm, TypeScript strict, Tailwind, ESLint `strictTypeChecked`, Vitest for pure logic, Playwright e2e on the build. No database: data comes from `content/` or a separate backend API.

- **Read the Next docs before writing Next code.** Recent versions have breaking changes compared to what AI has learned. Before using a Next API (routes, metadata, cache, images, fonts, proxy, server actions), read the guide in `node_modules/next/dist/docs/`. The `<!-- BEGIN:nextjs-agent-rules -->` block is added to this file by `next dev`: keep it as is and commit it.
- Open the dev server at `http://localhost:3000`, not `127.0.0.1`.
- One-way layering: `app/` (routing only, thin) → `components/<area>/` → `components/ui/`; every layer may import `lib/`, `types/`, `content/`. Pure logic lives in `lib/`, with a `*.test.ts` next to the file.
- **All user-facing text lives in `content/`**, including `alt`, `aria-label`, `placeholder`.
- `NEXT_PUBLIC_*` variables are inlined into the JS sent to the browser: never put a secret there. Secrets are read only on the server.
- Detailed rules for changing UI, TypeScript and tests are in `.claude/rules/` (Claude loads them automatically when touching matching files) and `docs/stack/`.
