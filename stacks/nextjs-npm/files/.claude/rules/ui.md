---
paths:
  - "app/**"
  - "components/**"
  - "styles/**"
---

# When changing UI

Details: `docs/stack/frontend-standards.md`, `docs/stack/seo-standards.md`, `docs/stack/performance-standards.md`.

- Server Component is the default. Put `"use client"` only on leaves, when state, events or browser APIs are needed.
- User-facing text lives in `content/`, not written directly in JSX, `alt`, `aria-label`, `placeholder`. Client files import only the text group they use.
- Images go through `next/image` (with `sizes`, the LCP image loads with priority). Declare external image hosts in `images.remotePatterns`.
- Motion respects `prefers-reduced-motion`: only `transform` and `opacity`. Motion libraries run in client leaves and clean up fully on unmount.
- Use only the color tokens of the brand identity, no hex codes or Tailwind default colors.
- UI that depends on time (open now, today's date) renders after mount, so the prerendered HTML matches the first render.
- Every screen has all states: loading, empty, error, with data.
- Public pages have `title`, `description`, `canonical` and exactly one `h1` through `generateMetadata`. Absolute URLs are built from one `SITE_URL` constant (reads `NEXT_PUBLIC_SITE_URL`). JSON-LD goes through a single component that escapes `<`.
- Do not unit test components with a fake DOM: check UI and its states with Playwright; extract logic into `lib/` and unit test it.
