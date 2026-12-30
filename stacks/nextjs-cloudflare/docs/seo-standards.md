# SEO and GEO standards (stack nextjs-cloudflare)

Mandatory when adding or changing a public page. Goal: users who search Google for the project's phrases see our page; when they ask ChatGPT, Perplexity, Gemini or Claude, the assistant quotes and links to our page.

- **SEO**: optimizing for search engines.
- **GEO** (Generative Engine Optimization): optimizing so that AI assistants understand correctly and cite.

The two mostly overlap: clear content, real facts, standard structure.

## 1. Strategy

- Identify the project's real advantage over competitors on the main phrases, and make every SEO decision amplify that advantage (for example: if the scope is narrower, put the scope in the title, H1, JSON-LD; if the data is fresher, show the publish date and keep only still-valid items in the sitemap).
- Record the strategy and the keyword → landing page table in the project's own docs.

## 2. Technical rules (mandatory)

1. **Every public page has**: its own `title`, its own `description`, an absolute `canonical`, exactly one `h1`. Use the Metadata API (`generateMetadata`).
2. **Metadata is always in `<head>`** for every user agent: `htmlLimitedBots: /.*/` in `next.config.ts`. By default vinext (like Next 15.2+) pushes metadata to the end of `<body>`, and AI bots that do not run JS will not see it (`docs/stack/known-issues.md` R9). This setting must not be removed.
3. **Canonical**:
   - List pages from page 2 on: canonical points to the page itself (`?trang=2`), not to page 1.
   - Pages with filters or search (`?q=`, `?loai=`…): `noindex, follow`. Each topic has only ONE indexed URL (its own landing page).
4. **Do not index thin pages**:
   - A landing page with no content left: `noindex, follow`, and not in the sitemap.
   - The "Khác" category (catch-all) is never indexed.
   - Non-public content returns a **real 404**. Do not wrap a route that has `notFound()` in `loading.tsx`, otherwise the page returns 200 (`docs/stack/known-issues.md` R5). App Router cannot set a 410 from a page.
   - Content that is no longer valid but whose page is kept (so people with an old link know it is closed): remove the JSON-LD, set `noindex, follow`.
5. **Sitemap** (`app/sitemap.ts`) and **noindex** share one rule (one function). When adding a new type of page, change both.
6. **Structured data (JSON-LD)**: pure functions in `packages/core/src/seo.ts`, tested, always output through the single `<JsonLd>` component (it escapes `<` so that `</script>` in the content cannot break out of the tag). This is the only place allowed to use `dangerouslySetInnerHTML`.

   | Page          | Suggested JSON-LD                                                                                |
   | ------------- | ------------------------------------------------------------------------------------------------ |
   | Home page     | `WebSite` (with `SearchAction` if there is search), `Organization`, `FAQPage`                    |
   | Detail        | The schema that matches the content type (`Product`, `Article`, `JobPosting`…), `BreadcrumbList` |
   | Category page | `BreadcrumbList`                                                                                 |
   - JSON-LD **never** contains personal data.
   - JSON-LD content must match the text shown on the page. Do not mark up things the viewer cannot see.

7. **robots.txt** (`app/robots.ts`): block `/api/` and private areas (login, admin if on the same domain). The search bots of AI assistants are named explicitly and allowed (section 6).
8. **URL**: Vietnamese without diacritics, lowercase, hyphenated. When changing an existing URL, redirect with 301.
9. **Cache**: public pages use ISR (`revalidate`). A landing page that needs caching does not read `searchParams` (reading it makes the page dynamic); deep pagination moves to the filtered list page.

## 3. On-page content rules

1. **Title** about 50–60 characters, **main keyword phrase first**, brand name last (template `%s | <brand>`).
2. **Meta description** about 150 characters, cut at a word boundary (pure function in core). Information users compare right on the results page (price, name) comes first.
3. **H1** describes the page correctly, reads naturally, no keyword stuffing. **Headings in the correct hierarchy** h1 → h2 → h3, no skipped levels.
4. **Real text in the HTML**: the main content is in the server-rendered HTML, not hidden behind a button or loaded by JS.
5. **Images**: `alt` truly describes the image content, no keyword stuffing.
6. **Do not make up figures.** Counts must come from real data.

## 4. Keywords and landing pages

- Each major keyword phrase has **one** landing page of its own, with its own title, H1 and introduction. The content lives in `apps/<app>/content/seo.ts`.
- The introduction is 2–4 sentences, unique to each page, giving the real context and the names of the items users often look for.
- When adding a new category to the seed, add the matching landing page content; if it is missing, the default content is used (it works but is weaker).
- Combined pages (category × area…) are indexed and put in the sitemap only when they reach the content threshold; below it, `noindex, follow`.
- Once Search Console is available: adjust titles and introductions based on phrases with many impressions but few clicks.

## 5. Internal links

- The footer has a block of links to the popular landing pages, with the keyword phrase as the link text.
- Detail pages link to their category (breadcrumb) and to similar items. Category pages link to the combined pages that reach the threshold.
- Leave no orphan pages: every public page has at least one internal link to it, and is in the sitemap when it is indexed.

## 6. GEO: getting cited by AI assistants

1. **AI bots are allowed** in `robots.ts`: `OAI-SearchBot`, `ChatGPT-User`, `GPTBot`, `PerplexityBot`, `ClaudeBot`, `Claude-SearchBot`, `Google-Extended`, `Applebot-Extended`. Blocking one requires an explicit decision, recorded in the request log.
2. **`/llms.txt`** (`app/llms.txt/route.ts`): a Markdown summary following llmstxt.org: what the site is, key facts, landing page links with real figures. It shares the index rule with the sitemap. It contains no personal data.
3. **Write to be quoted verbatim**: the first sentence of each paragraph answers the question directly; sentences stand on their own when cut out of the page (they have a subject, no "as above").
4. **Frequently asked questions** on the home page: always visible (no accordion), with `FAQPage`. The questions come from what users really worry about.
5. **Consistent facts**: the same fact is stated the same way on the home page, in `llms.txt` and in the terms.
6. **Clear dates** on the page and in the JSON-LD.

## 7. Performance (Core Web Vitals are a ranking factor)

Apply `docs/stack/performance-standards.md`. Specific to SEO:

1. **The LCP element shows in the very first frame**: no effect starting from `opacity: 0` on the H1 or the banner image.
2. **Images at the right size**: a few fixed sizes (for example 200, 400, 800, 1600), with `sizes` matching the real display size.
3. **The LCP image** loads with priority; images below the first screen are lazy. `decoding="async"` for every image, including the LCP image (`sync` increases TBT).
4. **No `backdrop-blur`** on sticky bars on phone screens.
5. **Third-party scripts load when needed** (first interaction), not when the page opens.
6. **Lighthouse mobile thresholds**: SEO 100, accessibility ≥ 95, best practices ≥ 95, performance ≥ 85.

## 8. Checking

**Automated** (before a release):

- `pnpm check`: core tests for JSON-LD, meta description.
- `pnpm e2e`: canonical, noindex, JSON-LD, metadata in `<head>`, `llms.txt`, robots, sitemap.
- Lighthouse on the production build locally (script `seo:audit` if the project has it), with a brotli compressing proxy in front to resemble Cloudflare. Local performance is only a reference.

**After every deploy to the real environment:**

1. Lighthouse / PageSpeed Insights for the home page and one real detail page.
2. Rich Results Test for one detail page: no schema errors.
3. Open `/robots.txt`, `/sitemap.xml`, `/llms.txt` on the real domain.

**Once at launch:**

- Google Search Console (verified through DNS at Cloudflare), submit `sitemap.xml`.
- Bing Webmaster Tools (ChatGPT search relies partly on Bing's index).
