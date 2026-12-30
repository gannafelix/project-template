# Technical architecture (stack nextjs-npm)

> Adds to `docs/06-coding-standards.md` (general architecture: Functional Core / Imperative Shell). This document covers the stack-specific part: a single Next.js app, no database.

## 1. Principles

1. **Lean:** one app, one `package.json`. Add a component only when there is a real need.
2. **Public pages render on the server**, are prerendered when possible, and have structured data.
3. **Content is separate from UI:** components receive data through props; the data source (`content/` files today, a CMS/API tomorrow) can change without changing components.
4. **Read the Next docs in `node_modules/next/dist/docs/` before using a Next API.** Recent versions have breaking changes.

## 2. Technology

| Layer            | Technology                                                                         | Notes                              |
| ---------------- | ---------------------------------------------------------------------------------- | ---------------------------------- |
| Framework        | Next.js (App Router, recent version)                                               | Configured in `next.config.ts`     |
| Language         | TypeScript (strict)                                                                |                                    |
| UI               | React 19, Tailwind CSS, handwritten CSS in `styles/`                               | Mobile-first                       |
| Data             | Typed `content/*.ts` files, or a separate backend API                              | The app connects to no database    |
| Input validation | Zod (on the server: forms, data returned by APIs)                                  | Keep zod out of the browser bundle |
| Testing          | Vitest (pure logic in `lib/`), Playwright (e2e on the build)                       |                                    |
| Tools            | Prettier, ESLint (`strictTypeChecked` + `eslint-config-next`)                      |                                    |
| Package manager  | npm (`package-lock.json` is always committed, CI uses `npm ci`)                    |                                    |
| Deployment       | `next build` + `next start` (Node server), or static export if no server is needed | See section 6                      |

## 3. Folder structure

```
app/
├─ layout.tsx               # <html lang>, fonts, root metadata (metadataBase), global CSS
├─ (site)/layout.tsx        # shared frame of public pages: header, footer
├─ (site)/page.tsx          # home page
├─ (site)/<section>/[slug]/ # detail pages, prerendered from the list in lib/
├─ not-found.tsx, sitemap.ts, robots.ts
components/
├─ ui/                      # shared building blocks, know nothing about any page's content
├─ layout/                  # header, footer, page frame
└─ <area>/                  # one file per page block (home/, post/…)
content/                    # page data + user-facing text: home.ts, posts/<slug>.ts…
types/                      # content types
lib/                        # helpers: formatting, routes, content lookup, site (SITE_URL)
styles/                     # handwritten CSS: tokens.css, base.css, one per area…
public/                     # static images, icons
e2e/                        # Playwright
```

- `app/**/page.tsx` only takes params, gets data (from `lib/` or an API) and composes components. It contains no formatting or lookup logic.
- The `(site)` route group collects pages that share a frame. Route folders are named in Vietnamese without diacritics.
- A component used in only one area stays in that area; move it down to `components/ui/` only when a second area needs it.

### 3.1 Pure core and shell

| Location                    | Contains                                                                                                              | Must not contain                                           |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `lib/*.ts` (pure)           | Formatting, URL building, content lookup, JSON-LD building, data validation. The current time is taken as a parameter | DOM, `process.env`, `fetch`, `new Date()` inside functions |
| `lib/site.ts`               | Reads `NEXT_PUBLIC_SITE_URL` once, exports `SITE_URL` and `absUrl()`                                                  | Other logic                                                |
| `lib/<api>.ts` (if any API) | Calls the backend API: `fetch` with a timeout, validates the result with Zod, returns types from `types/`             | UI                                                         |
| `lib/use-*.ts`, DOM helpers | Hooks, helpers that touch the browser (scrolling, measuring)                                                          | Being imported from a Server Component                     |

Pure functions have a `*.test.ts` test next to the file. Helpers that touch env, network or DOM go in separate files so the pure part can be tested without mocking.

### 3.2 Adding a content item (for example a post)

1. Copy a sample file in `content/posts/`, fill in content matching the type in `types/post.ts`.
2. Add it to the list in `lib/posts.ts`. The detail route uses this list in `generateStaticParams`, and the sitemap reads from it too.
3. Run `npm run check` and open the page on the dev server.

## 4. Data

### 4.1 From `content/`

- Each `content/*.ts` file exports a typed constant (`satisfies` or a type annotation from `types/`). No logic, no component imports.
- Rich text content: limit the syntax (for example only `**bold**` and `[link](/path)`), parse it with a tested pure function in `lib/`. Do not accept raw HTML.

### 4.2 From a backend API

- Call it on the server (Server Component, route handler, server action). Do not call an API that needs a secret key from the browser.
- Every `fetch` has a timeout (`AbortSignal.timeout(...)`) and its result is validated with Zod at the edge. On error, show a friendly error state without revealing details.
- Cache using the mechanism of the Next version in use (section 5). Read the caching docs in `node_modules/next/dist/docs/` before configuring.
- Writes (forms) go through a server action or route handler: validate with Zod → call the backend API. Permission checks belong to the backend, but the app still does not send anything the user is not allowed to send.

## 5. Rendering and caching

| Page                                           | How it renders                                                                     |
| ---------------------------------------------- | ---------------------------------------------------------------------------------- |
| Static content pages (home, about)             | Prerendered at build time                                                          |
| Detail pages from a list in `lib/`             | `generateStaticParams` returns every slug, prerendered at build time               |
| Pages reading an API that changes often        | Cached with an expiry using Next's mechanism, or dynamic when fresh data is needed |
| Pages reading cookies, headers, `searchParams` | Dynamic; wrap the part that reads request data in `<Suspense>` (section 5.1)       |

### 5.1 When `cacheComponents` is on

- `params`, `searchParams`, `cookies()`, `headers()` are **request data**: the part that reads them must be inside `<Suspense>` (fallback with the same layout), or inside a function/component with `"use cache"`. The page shell outside Suspense is prerendered and shared.
- `"use cache"` always comes with `cacheLife(...)`; to refresh on an event, use `cacheTag(...)` + `revalidateTag(...)`.
- Do not call `new Date()` or `Math.random()` in the prerendered part; read the current time in the dynamic part or after mount.
- This API changes quickly between versions: look it up in `node_modules/next/dist/docs/01-app/01-getting-started/08-caching.md` before using it.

## 6. Configuration and deployment

- `next.config.ts`: images (`images.remotePatterns`, `formats`), security headers (`docs/stack/security.md`), `htmlLimitedBots` (`docs/stack/seo-standards.md`). Changing this file requires restarting the dev server.
- Environment variables: `NEXT_PUBLIC_*` are public and **inlined at build time** (changing a value requires a rebuild). Secrets are read only on the server. The list of variables is in `.env.example` with fake values.
- Set `NEXT_PUBLIC_SITE_URL` separately for each environment (staging, production), so share links and canonical point to the right place.

| Environment | How to run                                                         |
| ----------- | ------------------------------------------------------------------ |
| Local       | `npm run dev`, open it at `localhost` (not `127.0.0.1`)            |
| Preview     | A build of each PR (if the hosting supports it)                    |
| Production  | `npm run build` → `npm run start` behind a proxy, or static export |

- **CI steps:** `npm ci` → `npm run check` → `npm run build` → `npm run e2e` (on the build).
- Static export (`output: 'export'`) loses server actions, dynamic route handlers, default image optimization and the headers from `next.config.ts`; choose it only when the site is fully static, with headers set on the static server.

## 7. Technical risks

| Risk                                                      | How to handle it                                                                          |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| A new Next version changes APIs compared to what AI knows | Read `node_modules/next/dist/docs/` first; watch for deprecated warnings during the build |
| Moving from `content/` to a CMS/API                       | Keep the types in `types/` and the component props; replace only the modules in `lib/`    |
| A slow or dead backend API takes the page down with it    | `fetch` with a timeout, a separate error state per block, cache with an expiry            |
