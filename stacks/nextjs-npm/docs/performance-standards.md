# Performance standards (stack nextjs-npm)

> Mandatory **when adding a page, a library, images/effects, a new API call, or when optimizing**. `docs/stack/frontend-standards.md` points here.

## 1. Principles

1. **Measure before optimizing.** Every heavy optimization (adding a cache layer, changing how pages render, replacing a library) must come with real measurements: how much before, how much after.
2. **The simplest solution that meets the budget is enough (YAGNI).**
3. **Less JavaScript is the cheapest optimization.** Pages render on the server; the browser runs only the parts that must be interactive.
4. **Prerender whatever can be prerendered.** Pages from `content/` do not need to render per request.
5. **Do not trade safety for speed.** Do not cache responses that contain a user's private data.

## 2. Budgets

Measured on public pages, mid-range phone, slow 4G (Lighthouse mobile defaults), **on the build**. Real figures are taken at **p75** from RUM once there are users. Adjust the numbers per project; the ones below are the defaults.

### 2.1 Core Web Vitals

| Metric   | Budget (p75) | Target                      |
| -------- | ------------ | --------------------------- |
| **LCP**  | ≤ 2.5 s      | ≤ 2.0 s                     |
| **INP**  | ≤ 200 ms     | ≤ 150 ms                    |
| **CLS**  | ≤ 0.1        | ≤ 0.05                      |
| **TTFB** | ≤ 800 ms     | ≤ 200 ms (prerendered page) |

### 2.2 Downloaded resources (first load, compressed)

| Kind                       | Budget                                                                     |
| -------------------------- | -------------------------------------------------------------------------- |
| **JavaScript**             | Measure a baseline when setting up the project; **no PR adds > 5 KB gzip** |
| CSS                        | ≤ 30 KB gzip                                                               |
| Fonts                      | ≤ 3 font families, ≤ 4 weights each; prefer variable fonts                 |
| First-screen images        | LCP image at the exact display size, modern format (AVIF/WebP)             |
| Third parties at page load | None by default. Adding one requires discussion and a recorded reason      |

> The React + Next runtime alone already takes up most of the JS. So the main rule is **"no more than 5 KB/PR over the baseline"**, blocked automatically by a test (section 6.2).

### 2.3 Server

| What is measured                                    | Budget (p95)                                      |
| --------------------------------------------------- | ------------------------------------------------- |
| Rendering a page without cache                      | ≤ 600 ms on the server                            |
| Number of **sequential API round trips** per render | ≤ 2 (parallel calls in one round trip count as 1) |
| Each backend API call                               | Has a timeout (section 4.2)                       |

## 3. Frontend

### 3.1 Server first, client on leaves

- Each `"use client"` file pulls **everything it imports** into the browser bundle. Before importing in a client file, ask: does this need to run in the browser?
- Adding a new client file requires a reason in the PR.
- Data the client needs can be passed down from a Server Component through props instead of importing a whole content module.

### 3.2 Libraries

| Allowed                                              | Not allowed (without discussion)                                                                                    |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Icons imported one by one                            | Importing a whole icon package                                                                                      |
| `clsx`, `tailwind-merge`, `class-variance-authority` | Date/time libraries: use `Intl.DateTimeFormat`                                                                      |
| Small pure functions from `lib/`                     | `zod` in the browser bundle: validate on the server, the client only uses HTML validation (`required`, `maxLength`) |
| Native HTML: `<details>`, `<dialog>`, `<select>`     | Component libraries with heavy client behavior for things native HTML can do                                        |
|                                                      | Global state libraries, the whole lodash package                                                                    |

- **Motion libraries** are a large JS cost: add one only when CSS cannot do it, state the reason, record the JS size before/after in the PR. Import it only into the leaf Client Component that needs it.

### 3.3 Dynamic loading

- Heavy components that only appear after a click (dialogs, maps, long forms): **mount only when opened**, or `dynamic(() => import(...))`.
- Third-party scripts (maps, widgets, analytics): `next/script` with a late loading strategy, only on pages that need them. Do not load them in the root layout.

### 3.4 Fonts

- **Self-host with `next/font`** in `app/layout.tsx`, attach `font.variable` to `<html>`. Do not load fonts with a `<link>` to another domain, do not add font packages.
- Load only the subsets and weights actually used. For a weight that is not loaded, the browser shows the nearest one: the code says one thing, the screen shows another.

### 3.5 Images

- `next/image` handles resizing and formats: configure `images.formats` (AVIF/WebP), and a long `minimumCacheTTL` when source images do not change.
- `sizes` matches the real display size; `fill` images always have `sizes`, otherwise the browser downloads an image as wide as the screen.
- The LCP image loads with priority; images below the first screen are lazy (the `next/image` default).
- Images in `public/` are scaled down beforehand; PNG only for icons and OG images.

### 3.6 No layout shift

- Skeletons (`loading.tsx`, `<Suspense>` fallback) have the **same layout** as the real page.
- Images have dimensions or sit in a frame with a fixed aspect ratio.
- Content that appears later (widgets, notices) has its space reserved or appears **below** the point the user is looking at.

### 3.7 Motion and scrolling

- Animate only `transform` and `opacity`. Do not animate `width`, `height`, `top`, `box-shadow` on large elements.
- `scroll`/`resize` listeners use `{ passive: true }` or `IntersectionObserver`; do not repeatedly read then write layout within the same frame.
- No `backdrop-blur` on sticky bars on phone screens (repaints on every scroll).
- LCP elements do not start from `opacity: 0`.

### 3.8 `<Link>` and prefetch

- `<Link>` prefetches the target page when the link enters the screen (on the build). For pages with many links: **measure** the number of requests it causes; if costly, use `prefetch={false}` for links in long lists.
- A link to a route that does not exist yet makes prefetch report 404 in the console: create the route first, or do not link yet.

## 4. Server

### 4.1 Avoid waterfalls

Wrong: Three sequential round trips:

```ts
const posts = await listPosts();
const places = await listPlaces();
const stats = await getStats();
```

Right: One round trip:

```ts
const [posts, places, stats] = await Promise.all([listPosts(), listPlaces(), getStats()]);
```

- Real dependencies may be sequential, but **at most 2 round trips** for public pages.
- Wrap slow blocks in their own `<Suspense>` so the rest of the page shows first.

### 4.2 Calling the backend API

Every `fetch` to an external service **must have a timeout**:

```ts
/** The API usually responds within a few hundred ms; past the timeout, show an error state instead of hanging the page. */
const API_TIMEOUT_MS = 5_000;
const response = await fetch(url, {
  signal: AbortSignal.timeout(API_TIMEOUT_MS),
});
```

- Fetch only the fields needed (if the API supports it). Do not pass whole API results down to a Client Component.
- Cache using the mechanism of the Next version in use (`docs/stack/architecture.md` section 5), with an explicit expiry.

### 4.3 Module-level code

- Module-level code must be cheap: no heavy computation, no I/O.
- Side work after the response (logging, sending notifications) uses `after()` instead of an `await` before returning.

## 5. Cache

| Layer                   | Use for                                         | Rule                                                                            |
| ----------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------- |
| Prerender at build time | Pages from `content/`, detail pages with a slug | `generateStaticParams` returns all slugs                                        |
| Next's data cache       | API results that seldom change                  | Has an expiry (`cacheLife` or the equivalent in the version in use)             |
| `Cache-Control`         | Route handlers                                  | User-specific responses: `no-store`. Static assets with a hash: long-term cache |

- A cache in process memory is not shared across instances and is lost on restart: do not rely on it for data that must be consistent.

## 6. Measuring

### 6.1 Locally

| Task                                  | How                                                                                          |
| ------------------------------------- | -------------------------------------------------------------------------------------------- |
| Production build                      | `npm run build` then `npm run start`. Do **not** measure on the dev server                   |
| Which pages are static, which dynamic | Read the route summary table at the end of the `next build` output                           |
| JS size                               | DevTools → Network → JS → "Transferred", with "Disable cache" on                             |
| Lighthouse                            | DevTools → Lighthouse → Mobile, or `npx lighthouse <url> --form-factor=mobile` (one-off run) |
| Server render time                    | `curl -w "%{time_starttransfer}\n" -o /dev/null -s <url>`                                    |

- Local Lighthouse: SEO, accessibility and best practices are accurate; **performance is for reference only**.

### 6.2 Preventing regressions: JS budget test

- Not in the skeleton: add it once the main pages exist and the baseline is measured.
- E2E test "JS downloaded by the main pages does not exceed the budget": open each page in a new context, add up the size of all same-origin JS files, compare with the constant `JS_BUDGET_GZIP_BYTES` (baseline + 5 KB).
- Runs only on the build. When over the threshold, find the cause first; if the increase is justified, raise the threshold in the same PR and record the new number.

## 7. Checklist for every PR

- [ ] Added a `"use client"` file? Is there a reason? Pushed down to the leaves?
- [ ] Do new imports in client files pull in heavy libraries (zod, date/time, motion)?
- [ ] Added a client dependency: JS measured before/after, numbers in the PR?
- [ ] New images go through `next/image`, with `sizes`; the LCP image loads with priority?
- [ ] Skeletons have the same layout; no `loading.tsx` on routes that call `notFound()`?
- [ ] Can the new page be prerendered? (see the route table of `next build`)
- [ ] API calls run in parallel when independent, with timeouts?
- [ ] New third-party script? (the default is no)

## 8. When the budget may be broken

Only when: (1) a mandatory feature has no lighter way, (2) before/after measurements are recorded in the PR, (3) it is recorded in the docs and there is a follow-up task to bring it back down.
