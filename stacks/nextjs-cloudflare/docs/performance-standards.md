# Performance standards (stack nextjs-cloudflare)

> Mandatory **when adding a query, adding a library, adding a page, or optimizing**. `docs/stack/frontend-standards.md` section 9 and `docs/stack/database-standards.md` section 4 point here.
> Stack: Next.js App Router on vinext on Cloudflare Workers, Postgres through Hyperdrive, Drizzle + postgres.js, Tailwind v4, React 19.

## 1. Principles

1. **Measure before optimizing.** Every heavy optimization (adding a cache layer, changing the pagination method, splitting tables) must come with real measurements: how much before, how much after.
2. **The simplest solution that meets the budget is enough (YAGNI).** Design for the real scale. Anything marked "later, once there are real numbers" is not done in advance.
3. **Less JavaScript is the cheapest optimization.** Public pages render on the server; the browser runs only what must be interactive.
4. **Every round trip costs money.** One Worker → Hyperdrive → DB trip takes tens of milliseconds. Reduce the number of **sequential** trips, not only the number of queries.
5. **Do not trade safety for speed.** Do not cache sensitive responses, do not read sensitive data through the cached binding.

## 2. Budgets

Measured on public pages, a mid-range phone, slow 4G (Lighthouse mobile defaults). Real numbers are taken at **p75** from RUM (for example Cloudflare Web Analytics) once there are users. Adjust the numbers per project; the frame below is the default.

### 2.1 Core Web Vitals

| Metric   | Budget (p75) | Target               |
| -------- | ------------ | -------------------- |
| **LCP**  | ≤ 2.5 s      | ≤ 2.0 s              |
| **INP**  | ≤ 200 ms     | ≤ 150 ms             |
| **CLS**  | ≤ 0.1        | ≤ 0.05               |
| **TTFB** | ≤ 800 ms     | ≤ 200 ms (cache hit) |

### 2.2 Downloaded resources (first load, compressed)

| Type                       | Budget                                                                    |
| -------------------------- | ------------------------------------------------------------------------- |
| **JavaScript**             | ≤ 100 KB gzip total; **each PR adds no more than 5 KB** over the baseline |
| The app's own JS           | ≤ 25 KB gzip (excluding the React and vinext runtime)                     |
| CSS                        | ≤ 20 KB gzip                                                              |
| Font                       | ≤ 3 weights, ≤ 100 KB woff2 total                                         |
| Images on one page         | ≤ 200 KB total; each image ≤ 100 KB                                       |
| HTML (with RSC payload)    | ≤ 60 KB gzip                                                              |
| Requests on first load     | ≤ 25                                                                      |
| Third parties at page load | None by default. Adding one must be discussed and the reason recorded     |

> The React + vinext runtime may already exceed 100 KB (for example, one project measured about 180 KB gzip per page, of which react-dom was about 68 KB and the vinext/RSC runtime about 90 KB). In that case the rule that applies is **"no more than 5 KB/PR over the baseline"**, blocked automatically by a test (section 6.3).

### 2.3 Server and database

| What is measured                                                     | Budget (p95)                                  |
| -------------------------------------------------------------------- | --------------------------------------------- |
| Rendering a public page without cache                                | ≤ 600 ms on the server                        |
| One query of a public page                                           | ≤ 50 ms in the DB                             |
| One query of an admin page                                           | ≤ 200 ms                                      |
| Number of **sequential DB round trips** when rendering a public page | ≤ 2 (parallel queries in one trip count as 1) |
| Number of queries when rendering a public page                       | ≤ 6                                           |
| Worker CPU time per request                                          | ≤ 50 ms (p99)                                 |
| Worker size after build                                              | Track it; warn when > 3 MB gzip               |

### 2.4 Admin

Few users, good network: looser (TTFB ≤ 1.5 s, queries ≤ 200 ms), and page navigation gives instant feedback (`loading.tsx`, progress bar). Do **not** optimize admin before public pages.

## 3. Frontend

### 3.1 Server first, client at the leaves

- Each `"use client"` file pulls **everything it imports** into the browser bundle. Before importing in a client file, ask: does this need to run in the browser?
- Adding a new client file to a public page must be justified in the PR.
- A filter form is a plain `<form method="get">` and needs no JavaScript.

### 3.2 Libraries on public pages

| Allowed                                                 | Not allowed                                                                                                     |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `lucide-react`, importing icons one by one              | Radix / shadcn with client behavior (Dialog, Select…). Use native HTML: `<details>`, `<dialog>`, `<select>`     |
| `class-variance-authority`, `clsx`, `tailwind-merge`    | Date/time libraries (`date-fns`, `dayjs`): use `Intl.DateTimeFormat`                                            |
| Small constants and pure functions from `packages/core` | `zod` in the browser bundle. Validate on the server; the client uses only HTML checks (`required`, `maxLength`) |
|                                                         | Global state libraries, animation libraries, the whole lodash package                                           |

- A button that looks like a link: use `buttonVariants()` on `<Link>` instead of Radix `Slot`.
- **A shared package that the client imports from declares `"sideEffects": false`** in `package.json` (correct when the package is pure, with no side effects at module level). Without this declaration the bundler must keep every module that the barrel re-exports with `export *`, pulling in heavy libraries (for example zod) even though the client takes only one constant (`docs/stack/known-issues.md` R20).
- Client files import only the text groups they use, not the whole `TEXT` (`docs/stack/frontend-standards.md` section 12).
- Constants the client needs can be passed down from a Server Component through props instead of being imported.

### 3.3 Dynamic loading

- Heavy parts that appear only after a click (forms, dialogs): **mount only when opened**.
- Heavy library used in one place: `dynamic(() => import(...))` or `await import()` in the event handler.
- Third-party scripts (bot protection, widgets) load only on pages that need them, once per page, ideally on the first interaction. Do not load them in the layout.

### 3.4 Fonts

- **Self-host with `next/font/google`** (`apps/<app>/lib/font.ts`, attach `font.variable` to `<html>`). vinext downloads the woff2 files at build time, serves them from the site's own domain, creates a fallback font with `size-adjust` (less text shift) and preloads. There is no need to open the CSP for Google Fonts.
- **Commit the cache folder `.vinext/fonts/`** of each app (`.gitignore` has `!.vinext/fonts/`). Reason: on a network error during the build, vinext **silently** falls back to inserting a `<link>` to the Google CDN instead of reporting an error (`docs/stack/known-issues.md` R19). When changing weights or subsets, build once locally, then commit the new cache and delete the old one.
- Limit the number of weights (for example 400, 600, 800) and block classes for weights that are not loaded with ESLint: when a weight is not loaded, the browser shows the nearest one, so the code says one thing and the screen shows another.
- Do not add font packages, do not load fonts with a `<link>` to another domain.
- There is an e2e test "fonts and CSS load only from the page itself".

### 3.5 Images

- **WebP** scaled down to the exact display size (accounting for 2x/3x screens). PNG only for the favicon, `apple-touch-icon`, OG image.
- Every `<img>` has `width`, `height` (or `aspect-*`), `alt`. Below the first screen: `loading="lazy" decoding="async"`. LCP image: `fetchpriority="high"`, not lazy, `decoding="async"`.
- `sizes` matches the real display size.
- User-uploaded images: resize on the server or through an image service, do not serve the original.

### 3.6 No layout shift

- The loading skeleton (`loading.tsx`) has the **same layout** as the real page.
- Put `loading.tsx` only on routes that **never call `notFound()`**.
- Areas whose content appears later (widgets, results, error messages) must reserve their space or appear **below** the point the user is looking at.

### 3.7 Recording metrics from the browser

- Counting views, events: **`navigator.sendBeacon`** after the page is shown, the API returns 204. Do not block display.
- `fetch` from the browser has a timeout: `signal: AbortSignal.timeout(...)`; on timeout, show a friendly error.

### 3.8 Lists, `<Link>`, CSS

- Lists are **paginated on the server**; virtualization is not needed.
- vinext's `<Link>` prefetches when the link enters the screen (production build). For pages with many detail links: **measure** the number of extra RSC requests; if it is costly, set `prefetch={false}` for links in the list.
- Tailwind v4 only. No runtime CSS-in-JS, no loading a library's whole CSS. Animate only `transform` and `opacity`, wrapped in `motion-safe:`.
- No `backdrop-blur` on sticky bars on phone screens (repainted on every scroll).
- The LCP element does not start from `opacity: 0`.

## 4. Backend (Workers)

### 4.1 Life cycle of a request

```
Request → Worker (vinext) → [ISR page cache?] → render Server Components
        → getReadDb() (one client per request, React cache) → Hyperdrive → Postgres
        → HTML + RSC payload (stream) → browser
```

Everything on this path adds to TTFB. Work that does not affect the response moves off the main path (section 4.4).

### 4.2 Avoid waterfalls

Wrong: Three sequential trips:

```ts
const latest = await listLatestItems(db, now);
const categories = await listCategoriesWithCounts(db, now);
const stats = await getStats(db, now);
```

Right: One trip:

```ts
const [latest, categories, stats] = await Promise.all([
  listLatestItems(db, now),
  listCategoriesWithCounts(db, now),
  getStats(db, now),
]);
```

- Real dependencies may be sequential, but **at most 2 trips** for a public page.
- APIs and server actions follow this rule too. Cheap checks run before expensive ones: Zod → bot protection → limit counting → read → write.

### 4.3 Database connection

- **One client per request**, no global pool. The read client is wrapped in React `cache()` so every Server Component in the same request shares it; the write client is created once per request and passed down.
- `createDb`: small `max` (for example 5, enough for `Promise.all`), `fetch_types: false` (skips one type lookup trip on connect), `prepare: true` (Hyperdrive supports prepared statements). Do not change these without measuring.
- Do **not** use the cached binding for writes, reads right before a write, admin or authentication.

### 4.4 Move side work off the main path

- Notifications, email, webhooks: `ctx.waitUntil(...)` / `after()` or Queues. Errors in side work are only logged.
- Scheduled work: Cron Trigger; do not do it "while at it" in a user's request.

### 4.5 Cache

| Layer                     | Used for                            | Rules                                                                                                                             |
| ------------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Page ISR (`revalidate`)   | Public pages, sitemap               | `export const revalidate = 60`. Dynamic routes need `generateStaticParams` (return `[]`). Reading `searchParams` makes it dynamic |
| Cached Hyperdrive (~60 s) | Public read queries                 | **Parameters must be stable** within the cache period                                                                             |
| Cache in the isolate      | Data that rarely changes (settings) | Cache only **data**, not promises or clients; with a TTL and a `generation` counter                                               |
| `Cache-Control`           | API                                 | Sensitive responses and write APIs: `no-store`. Hashed static assets: long-term cache                                             |

**Stable parameters for Hyperdrive.** Hyperdrive caches by the query text **and the parameter values**. Passing the current time with millisecond precision makes every query different, so the cache never hits.

```ts
// Wrong
sql`... ${items.expiresAt} > ${now.toISOString()}::timestamptz ...`;
// Right: round down to the minute (pure function in core, tested)
const at = toCacheMinute(now);
sql`... ${items.expiresAt} > ${at.toISOString()}::timestamptz ...`;
```

**ISR on Workers.** By default vinext keeps the page cache in isolate memory; a new isolate has an empty cache. The `s-maxage` header does **not** by itself make the CDN cache the Worker's response. Configure vinext's KV/CDN adapter only when there are real TTFB measurements and the hit rate is low.

### 4.6 Outbound calls

Every `fetch` to an external service **must have a timeout**, and errors "fail closed":

```ts
/** The service usually responds within a few hundred ms; past the timeout, treat it as not passed. */
const VERIFY_TIMEOUT_MS = 5_000;
const response = await fetch(VERIFY_URL, { method: "POST", body, signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS) });
```

### 4.7 Worker size, cold start, CPU

- The larger the Worker, the longer the cold start. Do not import a library used only in one app into another app.
- Module-level code must be cheap: no heavy computation, no I/O.
- CPU-heavy work (hashing, regexes on long text) runs once per request.

### 4.8 Rate limits and payload

- Limit counting is a query on every public request: it **must have an index**, and combine several windows in one query (`count(*) filter (where ...)`).
- Select only the columns needed. No `select()` of the whole table for public pages: it wastes bandwidth and may leak data into the RSC payload.
- The number of queries does not depend on the number of rows shown (no N+1).

## 5. Database

The base rules are in `docs/stack/database-standards.md`. This section goes deeper into performance.

### 5.1 Scale

Estimate the number of rows per table for the first year and record it in the project docs. Test queries with data **several times** the expected scale. Do not design for an imagined scale.

### 5.2 Indexes

- Multi-column indexes match `WHERE` + `ORDER BY`.
- Add a **partial index** only when `EXPLAIN` shows it is needed.
- Trigram (`pg_trgm`, GIN `gin_trgm_ops`) for `ILIKE '%word%'`. Keywords under 3 characters cannot form a trigram. Limit the keyword length.
- Write-heavy tables keep only indexes that are really read. Periodically look at `pg_stat_user_indexes.idx_scan = 0`.

### 5.3 `EXPLAIN ANALYZE` process

Open psql in the local Postgres (`docker exec -it <container> psql -U <user> -d <db>`). Run the real query, always with `BUFFERS`. With little local data the planner chooses a sequential scan, so test with fake data **in a transaction, then `ROLLBACK`**:

```sql
BEGIN;
INSERT INTO items (slug, title, status, created_at)
SELECT 'gia-lap-' || g, 'Sản phẩm ' || g, 'published', now() - g * interval '1 minute'
FROM generate_series(1, 100000) g;
ANALYZE items;
EXPLAIN (ANALYZE, BUFFERS) /* the query to check */ ...;
ROLLBACK;
```

| You see                                | It means                                                         |
| -------------------------------------- | ---------------------------------------------------------------- |
| `Seq Scan` on a large table            | Missing index, or the condition cannot use the index             |
| Large `Rows Removed by Filter`         | The index is not selective enough, consider a multi-column index |
| `Sort` with `external merge`           | The sort spills to disk: an index matching `ORDER BY` is needed  |
| `Execution Time` > 50 ms (public page) | Over budget, must be handled before merging                      |

Do not run `EXPLAIN ANALYZE` for `INSERT/UPDATE/DELETE` outside a transaction with `ROLLBACK`: `ANALYZE` really executes the statement.

### 5.4 Pagination and `COUNT(*)`

- Default: `LIMIT/OFFSET` (with a maximum page number) and the total count in parallel. Keep it while measurements are far from the budget: keyset loses page-number URLs (`?trang=3`).
- **Switch to keyset only when measurements show the need**: `EXPLAIN` of a deep page exceeds 50 ms. For example, one project measured with 25,000 records: page 1 about 9 ms, last page about 10 ms, `count()` about 6 ms, so it kept OFFSET.
- Large tables: count only up to a threshold (`SELECT count(*) FROM (SELECT 1 ... LIMIT 1001) t`, show "hơn 1.000").
- `ORDER BY` always ends with `id`.

### 5.5 Counters, growth, `jsonb`

- Increment counters in SQL; aggregate statistics by day (`ON CONFLICT DO UPDATE`). Combine several writes into one statement where possible (CTE `WITH ins AS (INSERT ... RETURNING ...) UPDATE ...`).
- Fast-growing tables (logs, events) need a retention policy: a Cron deletes in small batches (`DELETE ... WHERE id IN (SELECT id ... LIMIT 5000)`). Do not partition until it is needed.
- After bulk deletes or loads: `ANALYZE <table>`.
- `jsonb` is for storing and displaying, not for filtering on public pages. Do not select large `jsonb` columns into lists.
- `statement_timeout` (and `idle_in_transaction_session_timeout`) is set on the production role.

## 6. Measurement and monitoring

### 6.1 Locally

| Task               | How                                                                                                                  |
| ------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Production build   | `pnpm --filter <app> build` then `pnpm --filter <app> start` (vite preview). Do **not** measure on the dev server    |
| JS size            | DevTools → Network → JS → "Transferred", with "Disable cache" on                                                     |
| Lighthouse         | DevTools → Lighthouse → Mobile, or `npx lighthouse <url> --form-factor=mobile` (run ad hoc, do not add a dependency) |
| Bundle analysis    | Optional: run `npx vite-bundle-visualizer` ad hoc                                                                    |
| Server render time | `curl -w "%{time_starttransfer}\n" -o /dev/null -s <url>`                                                            |
| Page cache         | `curl -sI <url> \| grep -i cache-control`: an ISR page has `s-maxage`; dynamic is `no-store`                         |

- Local Lighthouse: SEO, accessibility and best practices are accurate; **performance is only a reference** (headless Chrome paints with the CPU). Put a compressing proxy (brotli) in front of the production build to resemble Cloudflare, otherwise the JS is many times heavier.

### 6.2 In production

| Source                       | What to look at                          |
| ---------------------------- | ---------------------------------------- |
| RUM (Web Analytics)          | LCP, INP, CLS p75 per page               |
| Workers Observability / Logs | Response time, CPU, error rate per route |
| Hyperdrive dashboard         | Cache hit rate, latency                  |
| `pg_stat_statements`         | Most expensive queries by total time     |

### 6.3 Preventing regressions: the JS budget test

- Not in the skeleton: add it once the main pages exist and the baseline is measured.
- E2e test "downloaded JS of the main pages does not exceed the budget": open each page in a new context, add up the gzip size of every same-origin JS file, and compare with the constant `JS_BUDGET_GZIP_BYTES` (baseline + 5 KB).
- Measure only on the production build, which is what `pnpm e2e` runs. The dev server does not bundle, so its JS is much larger.
- When the threshold is exceeded, find the cause first (print each file, grep the chunks in the output folder). If the increase is justified, raise the threshold in the same PR and record the new number.

## 7. Checklist for every PR

**Frontend**

- [ ] Adding a `"use client"` file? Is there a reason? Has it been pushed down to the leaf?
- [ ] Does a new import in a client file pull in a heavy library (zod, date/time, Radix)?
- [ ] Adding a client dependency: has the JS been measured before/after, with the numbers in the PR?
- [ ] Are new images WebP, the right size, with `width`/`height`, and lazy if below the first screen?
- [ ] Does the loading skeleton have the same layout; no `loading.tsx` on a route that calls `notFound()`?
- [ ] New third-party script? (default is no)
- [ ] Does `fetch` from the browser have `AbortSignal.timeout`?

**Backend**

- [ ] Do independent queries run in `Promise.all`? Does a public page have no more than 2 sequential DB round trips?
- [ ] Does a new public page have a suitable `revalidate` (or a stated reason for being dynamic)?
- [ ] Do queries through the cached binding have stable parameters?
- [ ] Does outbound `fetch` have a timeout? Does side work go through `waitUntil`?
- [ ] Are only the needed columns selected; do props to the client contain only what the client needs?

**Database**

- [ ] Have new queries on public pages been run through `EXPLAIN (ANALYZE, BUFFERS)` with large fake data, under 50 ms?
- [ ] Is there a suitable index for new `WHERE`/`ORDER BY`; do foreign keys have an index?
- [ ] No N+1; are counters incremented in SQL?
- [ ] Do new fast-growing tables have a retention plan?

## 8. When the budget may be broken

Only when: (1) a mandatory feature has no lighter way, (2) the before/after measurements are recorded in the PR, (3) it is recorded in the docs and there is a tracked task to bring it back down. Valid example: a bot protection script on a page with data that needs protecting.
