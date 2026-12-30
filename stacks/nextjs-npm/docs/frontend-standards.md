# Frontend standards (stack nextjs-npm)

> Adds to `docs/06-coding-standards.md`, applies to the whole app (Next.js App Router, React 19, Tailwind, handwritten CSS in `styles/`).

Frontends usually get messy as they grow for 4 reasons: **state in the wrong place**, **bloated components**, **content and logic mixed into the UI**, **styles done differently everywhere**. Each section below blocks one of these causes.

## 1. Server first, client only when really needed

| Kind                                  | Default                                 | Use only when                                                      |
| ------------------------------------- | --------------------------------------- | ------------------------------------------------------------------ |
| **Server Component**                  | Every page, layout, content block, list |                                                                    |
| **Client Component** (`"use client"`) | No                                      | State, events (onClick, onChange), browser APIs, motion are needed |

- Put `"use client"` on **leaves**, as small as possible. Example: only the "Copy code" button is client, the whole offer card stays server.
- Client Components do **not** import server-only code (helpers that read secrets or call APIs with a key). Mark such modules with `import "server-only"`.
- Data passed from server to client must be **serializable** (no functions, classes, unconverted `Date`). Pass only the fields needed.
- **Client Component props are in the RSC payload** sent to the browser. Data that must not be public has to be filtered on the server before it reaches the component.

## 2. State in the right place

| #   | Where                                            | Use for                                                  | Example                         |
| --- | ------------------------------------------------ | -------------------------------------------------------- | ------------------------------- |
| 1   | **Server** (`content/`, API, read on the server) | Page data                                                | List of posts                   |
| 2   | **URL** (`searchParams`, hash)                   | Filters, search, pagination, selected tab                | `/bai-viet?chu-de=an-uong`      |
| 3   | **Forms and server actions**                     | Form submission result, per-field errors                 | Contact form                    |
| 4   | **Local state** (`useState`)                     | Temporary UI state                                       | Menu open/closed, current slide |
| 5   | **Context**                                      | Very rare: values used at many levels that seldom change | Motion flag for the whole page  |

- **Do not use a global state library** without a real need.
- **Do not fetch data in `useEffect`.** Read it in a Server Component. One-way writes after the page is shown (an analytics beacon) are fine.
- Filters in the URL: survive a reload, links can be shared, the back button works correctly. The filter form is a `<form method="get">` and works before JavaScript is available.
- Do not copy props into state (`useState(props.value)`). Compute directly while rendering.

## 3. Component layers

```
components/ui/       Layer 1. Shared building blocks: Photo, Section, Breadcrumb, Button…
                     Know nothing about any page's content, receive everything through props
components/<area>/   Layer 2. Blocks by area: layout/ (Header, Footer), home/, post/…
                     One file per block, receive data from content/ through props
app/**/page.tsx      Layer 3. Composes the page: gets data, arranges blocks, metadata
```

- A lower layer **does not import** a higher one. ESLint blocks it.
- A page's blocks are ordered top to bottom, one file per block in `components/<area>/`.

## 4. Component size and design

| Rule               | Limit                                                                |
| ------------------ | -------------------------------------------------------------------- |
| One component file | About **200 lines**. Longer: split                                   |
| Number of props    | About **7**. More: group them or use composition                     |
| JSX nesting depth  | About **4 levels**. Deeper: extract child components                 |
| One component      | **One responsibility**: display, _or_ orchestration, _or_ data entry |

- **Composition over configuration:** `<Card><CardHeader>…</CardHeader></Card>` instead of `<Card title showFooter showIcon …/>`.
- **Variants use `cva`** (or a map from variant name → class), not many boolean props: `variant="dark"` instead of `isDark isLarge`.
- Props are **narrow** types: `post: Pick<Post, "title" | "slug" | "cover">`.
- Do not define a component inside another component. `key` uses a stable id.
- Full-screen floating layers (mobile menu, dialog, toast) attach to `<body>` with `createPortal` or use `<dialog>`: a `sticky` element creates its own stacking context, and z-index inside it cannot get out.

## 5. Content and logic separate from UI

- **Logic** (formatting prices and dates, building URLs, looking up content, parsing text) is pure functions in `lib/`, with tests. Components only call them.
- **Complex interaction logic** on the client goes into a custom hook `useXxx` in `lib/`. The component keeps only the display part.
- Build internal paths through a route module in `lib/` (for example `postPath(post)`), do not concatenate URL strings in components.
- When replacing `content/` with a CMS/API, replace only the modules in `lib/`; the types in `types/` and the component props stay the same.

## 6. User-facing text (no hardcoding)

- **All user-facing text** lives in `content/`: page data in the page's file (`content/home.ts`), shared UI text (buttons, labels, error messages) in one shared file (for example `content/ui.ts`). Do not write text in JSX, `placeholder`, `alt`, `aria-label`, toasts, or error messages of server actions or Zod.
- **`"use client"` files** import exactly the text **group** they use (a small constant), not the whole large file: everything a client file imports goes into the browser's JS.
- Text with changing numbers or names is written as a function: `readingTime: (n: number) => \`${n} phút đọc\``.
- The brand name and domain come from a single constant (for example `BRAND` in `content/`, `SITE_URL` in `lib/site.ts`).
- Sample figures that are not real yet must be clearly labeled ("Sample data") on the page and in the pre-launch task list. Do not let made-up numbers reach the real environment.
- Not needed for: comments, logs, error messages for developers.

## 7. Style

- **Use only the tokens of the brand identity**: CSS variables in `styles/tokens.css`, added to Tailwind's theme (`bg-brand`, `text-ink`…). Direct color codes and Tailwind default colors are **forbidden** (ESLint can block them: `typescript-standards.md` section 3.3).
- **Tailwind for layout and spacing**; handwritten CSS in `styles/` for what is hard to write with utilities (image frames, effects, complex layouts). Files in `styles/` are imported in order in `app/globals.css`, later files refine earlier ones, Tailwind utilities load last.
- Merge classes with `cn()` (`clsx` + `tailwind-merge`). Do not concatenate class strings by hand.
- No `style={{…}}`, except for truly dynamic values (position, progress percentage).
- Arbitrary values (`w-[37px]`) only when there is no token. If repeated 2 or more times, add a token.
- **Mobile-first:** write for small screens first, add `md:`, `lg:` for large screens. Works well at 360px width.
- A flex/grid item or `<fieldset>` that contains a horizontally scrolling row needs `min-w-0`. A `position: absolute` element (including `sr-only`) in a scrolling row needs a `relative` parent. Otherwise the page overflows horizontally on phones.
- Fonts go through `next/font` (self-hosted), with the CSS variable attached to `<html>`; subsets include `vietnamese` when the page has Vietnamese text.

## 8. Images

- Every image goes through **`next/image`**: with `alt` (from `content/`; decorative images use `alt=""`), `width`/`height` or `fill` inside a frame with a fixed aspect ratio, and `sizes` matching the real display size.
- The LCP image (top banner) loads with priority, using the API of the Next version in use (look it up in `node_modules/next/dist/docs/01-app/03-api-reference/02-components/image.md`); images below the first screen keep the default lazy loading.
- Images from external hosts must be declared in `images.remotePatterns` (exact `protocol` and `hostname`, no broad wildcards).
- Images in `public/` are already scaled down to the largest size that needs to be displayed.

## 9. Motion

- **Respect `prefers-reduced-motion`.** People who choose reduced motion see a static page they can read in full: no content appears only thanks to an effect.
- Prefer CSS transitions and the browser's native scrolling. Animate only `transform` and `opacity`; wrap Tailwind classes in `motion-safe:`.
- Site-wide effects (smooth scrolling, custom cursor) are set up **once** in the shared layout; a block's effect lives in that block's component. Do not scatter effects around.
- Motion libraries (if the project has chosen to use one): only in leaf Client Components; all setup runs under the media condition `prefers-reduced-motion: no-preference` and is **cleaned up fully on unmount** (client-side navigation does not reload the page, so anything not cleaned up piles up). Adding a library requires a reason and JS measurements (`docs/stack/performance-standards.md`). Common error: `docs/stack/known-issues.md` R15.
- LCP elements (H1, banner image) do **not** start from `opacity: 0`.
- Page entry effects do not block reading: the content is in the server-rendered HTML, the effect is only a layer on top.

## 10. Screen states

| State         | How                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------ |
| **Loading**   | `loading.tsx` or `<Suspense fallback>` with a skeleton of the same layout                  |
| **Empty**     | A clear message and the next action (for example "Coming soon", a link to another section) |
| **Error**     | The route's `error.tsx`: friendly message, retry button, no technical details revealed     |
| **With data** | Normal                                                                                     |

- `not-found.tsx` for URLs that do not exist and content items that are not there (call `notFound()`).
- **Do not put `loading.tsx` on a route that calls `notFound()`**: the page starts streaming with status 200 before `notFound()` runs. Use `<Suspense>` inside the page or a route group.

## 11. Accessibility

- Semantically correct HTML tags: `<button>` for clicking, `<a>`/`<Link>` for navigation, `<table>` for tabular data. `<html lang>` matches the language.
- Icon-only buttons must have an `aria-label` (text from `content/`).
- The focus ring is always visible. There is a "Skip to content" link pointing to `<main id>`.
- Text contrast is at least 4.5:1 (use the right token pairs). Touch targets are at least 44×44px on phones.
- E2E tests check automatically with axe (`@axe-core/playwright`) on the main pages.

## 12. Naming in the frontend

| Kind                       | Convention                    | Example              |
| -------------------------- | ----------------------------- | -------------------- |
| Component file             | `kebab-case.tsx`              | `post-hero.tsx`      |
| Component name             | `PascalCase`, a noun          | `PostHero`           |
| Hook                       | `useXxx`                      | `useHour`            |
| Server action              | verb + `Action`               | `sendContactAction`  |
| Event props                | `onXxx`                       | `onSelect`           |
| Boolean variables          | `is/has/can`                  | `isOpen`, `hasCover` |
| Routes (folders in `app/`) | Vietnamese without diacritics | `bai-viet/[slug]/`   |

## 13. Frontend PR review checklist

- [ ] Have you read the matching Next docs in `node_modules/next/dist/docs/` for the API you just used?
- [ ] Does the new component need to be a Client Component? Is `"use client"` pushed down to the leaves?
- [ ] Is state in the right place? Are filters in the URL? No fetching in `useEffect`?
- [ ] Is the file under about 200 lines? Should any boolean props become a `variant`?
- [ ] Only color tokens used? New text in `content/`? Client files import only the text groups they need?
- [ ] Images go through `next/image`, with `alt`, `sizes`; new hosts added to `remotePatterns`?
- [ ] Can motion be turned off with `prefers-reduced-motion`, and is it cleaned up fully on unmount?
- [ ] All states present: loading, empty, error, with data?
- [ ] Usable at 360px? Operable by keyboard? axe green?
