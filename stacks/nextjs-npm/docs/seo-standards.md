# SEO and GEO standards (stack nextjs-npm)

Mandatory when adding or changing a public page. Goal: users who search for the project's key phrases on Google see our site; when they ask ChatGPT, Perplexity, Gemini or Claude, the assistant quotes and links to our site.

- **SEO**: optimizing for search engines.
- **GEO** (Generative Engine Optimization): optimizing so AI assistants understand correctly and cite.

The two mostly overlap: clear content, real facts, standard structure.

## 1. Strategy

- Identify the project's real advantage on its main phrases (narrower scope, fresher information, real experience), and let every SEO decision amplify it: put it in the title, H1, opening paragraph, JSON-LD, update date.
- Record the strategy and the keyword → landing page table in the project's own document.

## 2. Absolute URLs from an environment variable

- **One** module (for example `lib/site.ts`) reads `NEXT_PUBLIC_SITE_URL` once, strips the trailing `/`, defaults to the production domain, and exports `SITE_URL` and the pure function `absUrl(path)`.
- `app/layout.tsx` sets `metadataBase: new URL(SITE_URL)`, so canonical and Open Graph images written as relative paths still become absolute URLs.
- JSON-LD, sitemap, `robots.txt`, `llms.txt` use `absUrl()`. Do not hardcode the domain anywhere else.
- Staging sets its own `NEXT_PUBLIC_SITE_URL` (and `noindex` for the whole site), so share links point to staging and staging is not indexed. `NEXT_PUBLIC_*` variables are inlined at build time: changing a value requires a rebuild.

## 3. Technical rules (mandatory)

1. **Every public page has**: its own `title`, its own `description`, `alternates.canonical`, Open Graph (`title`, `description`, image), exactly one `h1`. Dynamic pages use `generateMetadata`; items that do not exist return the 404 page's metadata.
2. **Metadata is inside `<head>`** for every user agent: set `htmlLimitedBots` in `next.config.ts` to all bots (for example `/.*/`). By default Next streams metadata later and only blocks to wait for some known bots; AI bots that do not run JS may not see the title. Look up `htmlLimitedBots` in `node_modules/next/dist/docs/` for the syntax of the version in use.
3. **Canonical**:
   - List pages from page 2 on: canonical points to the page itself, not to page 1.
   - Pages with filters or search: `noindex, follow`. Each topic has only ONE indexed URL.
4. **Do not index thin pages**:
   - "Coming soon" pages and pages without enough content: `noindex, follow`, not in the sitemap.
   - Items that do not exist return a **real 404** (`notFound()`). Do not wrap a route that has `notFound()` in `loading.tsx`, otherwise the page returns 200 (`docs/stack/known-issues.md` R5).
5. **Sitemap** (`app/sitemap.ts`) reads the same content list as `generateStaticParams` (from `lib/`) and shares the index rules with the `robots` meta. When adding a new page type, change both. `lastModified` uses the content's real update date.
6. **Structured data (JSON-LD)**: a pure function in `lib/` builds the object, with tests; output it through a **single** `<JsonLd>` component, `JSON.stringify(...)` then replace every `<` with its escape `\u003c` (`serializeJsonLd` in `lib/json-ld.ts`) so `</script>` in the content cannot escape the tag. This is the only place allowed to use `dangerouslySetInnerHTML`.

   | Page          | Suggested JSON-LD                                                                               |
   | ------------- | ----------------------------------------------------------------------------------------------- |
   | Home page     | `WebSite`, `Organization`, `FAQPage` if there is a Q&A                                          |
   | Detail        | The schema matching the content type (`Article`, `LocalBusiness`, `Product`…), `BreadcrumbList` |
   | Category page | `BreadcrumbList`, `CollectionPage` when suitable                                                |
   - `BreadcrumbList`: each entry has an `item` that is an absolute URL.
   - JSON-LD **never** contains personal data, and must match the text shown on the page.

7. **robots.txt** (`app/robots.ts`): blocks `/api/` and private areas. The search bots of AI assistants are named explicitly and allowed (section 7).
8. **URLs**: Vietnamese without diacritics, lowercase, hyphens. When changing an existing URL, redirect with 301 (`redirects()` in `next.config.ts`).
9. **Share images**: each detail page has its own Open Graph image (cover image or `opengraph-image`), sized as the platforms recommend.

## 4. On-page content rules

1. **Title** of about 50–60 characters, **main keyword phrase first**, brand name last (template `%s | <brand>` in the root layout).
2. **Meta description** of about 150 characters, cut at a word boundary (pure function in `lib/`). Information users compare right on the results page (price, hours, location) comes first.
3. **H1** describes the page accurately, no keyword stuffing. **Headings in the right hierarchy** h1 → h2 → h3, no skipped levels.
4. **Real text in the HTML**: the main content is in the server-rendered HTML, not hidden behind a button, a tab that renders only on click, or an effect that shows text only through JS.
5. **Images**: `alt` truthfully describes the image content, no keyword stuffing.
6. **Do not make up figures.** Sample figures must be replaced or removed before indexing.

## 5. Keywords and landing pages

- Each major keyword phrase has **one** landing page of its own, with its own title, H1 and intro paragraph. The content lives in `content/`.
- The intro paragraph is 2–4 sentences, unique to each page, giving real context and the names of items users often search for.
- Once Search Console is available: adjust titles and intro paragraphs for phrases with many impressions but few clicks.

## 6. Internal links

- The footer has a block of links to the main landing pages, with the keyword phrase as link text.
- Detail pages link to their category (the visible breadcrumb matches `BreadcrumbList`) and to related posts.
- No orphan pages: every public page has at least one internal link to it, and is in the sitemap when indexed.
- Internal links use `<Link>` with paths built from the route module in `lib/`.

## 7. GEO: getting cited by AI assistants

1. **AI bots are allowed** in `robots.ts`: `OAI-SearchBot`, `ChatGPT-User`, `GPTBot`, `PerplexityBot`, `ClaudeBot`, `Claude-SearchBot`, `Google-Extended`, `Applebot-Extended`. Blocking one requires an explicit decision recorded in the requirements log.
2. **`/llms.txt`** (`app/llms.txt/route.ts`): a Markdown summary following llmstxt.org: what the site is, key facts, landing page links. Shares the list and index rules with the sitemap.
3. **Write to be quoted as whole sentences**: the first sentence of each paragraph answers the question directly; sentences stand on their own when cut from the page.
4. **Frequently asked questions**: the answers are already in the HTML (not rendered only on click), with `FAQPage`.
5. **Consistent facts**: the same fact is stated the same way on every page and in `llms.txt`.
6. **Clear dates**: publish date and update date are shown on the page and in JSON-LD (`datePublished`, `dateModified`), in ISO format in structured data.

## 8. Performance (Core Web Vitals are a ranking factor)

Apply `docs/stack/performance-standards.md`. Specifically for SEO:

1. **LCP elements show in the very first frame**: no effects starting from `opacity: 0` on the H1 or banner image; a page transition overlay (if any) does not cover a bot's first load.
2. **Images at the right size** through `next/image` with `sizes` matching the display size; the LCP image loads with priority.
3. **Third-party scripts load late**, not when the page opens.
4. **Mobile Lighthouse thresholds**: SEO 100, accessibility ≥ 95, best practices ≥ 95, performance ≥ 85.

## 9. Checks

**Automated** (before release):

- `npm run check`: `lib/` tests for JSON-LD, meta description, `absUrl`.
- `npm run e2e` (on the build): canonical, noindex, valid JSON-LD, metadata inside `<head>`, `robots.txt`, `sitemap.xml`, `llms.txt`, a page that does not exist returns 404.

**After every deploy to the real environment:**

1. Lighthouse / PageSpeed Insights for the home page and one detail page.
2. Rich Results Test for one detail page: no schema errors.
3. Open `/robots.txt`, `/sitemap.xml`, `/llms.txt` on the real domain; check that canonical points to the right domain (the correct `NEXT_PUBLIC_SITE_URL`).

**Once at launch:** Google Search Console and Bing Webmaster Tools, submit `sitemap.xml`.
