# Frontend standards (stack nextjs-cloudflare)

> Extends `docs/06-coding-standards.md`, applies to every app in `apps/` (Next.js App Router on vinext, React 19, Tailwind v4, shadcn/ui).

Frontends usually get messy as they grow for 4 reasons: **state in the wrong place**, **bloated components**, **logic mixed into the UI**, and **a different style everywhere**. Each section below blocks one cause.

## 1. Server first, client only when truly needed

| Type                                  | Default                                 | Use only when                                                                  |
| ------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------ |
| **Server Component**                  | Every page, layout, list, table, detail |                                                                                |
| **Client Component** (`"use client"`) | No                                      | It needs state, events (onClick, onChange), browser hooks, interactive effects |

- Put `"use client"` at the **leaves** of the component tree, as small as possible. Example: only the "Add to cart" button is client, the whole product card stays server.
- Client Components do **not** import server-only code (`@app/db`, `lib/session`, `cloudflare:workers`).
- Data passed from server to client must be **serializable**: do not pass functions, classes or unconverted Dates. Pass only the fields needed, not the whole DB object.
- **Props of a Server Component may end up in the RSC payload** sent to the browser. Sensitive data must be filtered/masked right after it is read from the DB, before it reaches any component.

## 2. State in the right place

| #   | Where                                         | Used for                                                       | Example                                |
| --- | --------------------------------------------- | -------------------------------------------------------------- | -------------------------------------- |
| 1   | **Server** (DB, read in a Server Component)   | Business data                                                  | Order list, statistics                 |
| 2   | **URL** (`searchParams`)                      | Filters, search, pagination, selected tab                      | `/don-hang?trang-thai=pending&trang=2` |
| 3   | **Form and server action** (`useActionState`) | Form submit result, per-field errors                           | Order creation form                    |
| 4   | **Local state** (`useState`)                  | Temporary UI state                                             | Open/close a dialog                    |
| 5   | **Context**                                   | Very rare: values used at many levels that do not change often | Theme                                  |

- **Do not use a global state library** (Redux, Zustand…) without a real need.
- **Do not fetch data in `useEffect`.** Read in a Server Component, write through a server action. One-way writes after the page is shown (analytics beacons) are fine.
- With filters in the URL: a reload does not lose them, links can be shared, the back button works correctly. A filter form should be a plain `<form method="get">` that works before JavaScript is available.
- Do not copy props into state (`useState(props.value)`). Compute directly during render.

## 3. Component layers

```
components/ui/          Layer 1. Primitives (shadcn): Button, Input, Dialog…
                        Know nothing about the business. Change only when the brand identity changes.
components/             Layer 2. Shared components that know the business:
                        OrderStatusBadge, PageHeader…
features/<x>/components Layer 3. Components specific to one feature:
                        OrderForm, ReviewQueue…
app/**/page.tsx         Layer 4. Page assembly: get data, arrange the components
```

- A lower layer does **not import** a higher layer. ESLint blocks it.
- A component used in only one feature stays in that feature. Move it up to `components/` only when a second feature needs it.

## 4. Component size and design

| Rule               | Limit                                                                |
| ------------------ | -------------------------------------------------------------------- |
| One component file | About **200 lines**. Split it if longer                              |
| Number of props    | About **7**. If more, group them or use composition                  |
| JSX nesting depth  | About **4 levels**. If deeper, extract child components              |
| One component      | **One responsibility**: display, _or_ orchestration, _or_ data entry |

- **Composition over configuration:**
  ```tsx
  // Wrong: <Card title="..." showFooter showIcon iconColor="red" footerAlign="right" />
  // Right: <Card><CardHeader>…</CardHeader><CardFooter>…</CardFooter></Card>
  ```
- **Variants use `cva`**, not many boolean props: `variant="danger"` instead of `isDanger isLarge`.
- Props use **narrow** types: `order: Pick<Order, "code" | "status">`.
- Do not define a component inside another component. `key` uses a stable id.
- Full-screen floating layers (progress bar, toast, overlay) attach to `<body>` with `createPortal`: a `sticky` element creates its own stacking context, and z-index inside it cannot escape.

## 5. Separate logic from the UI

- **Business logic** (state transitions, money formatting, content checks) lives in `packages/core`. Components only call those functions.
- **Complex interaction logic** on the client goes into a custom hook `useXxx`. The component keeps only the display part.
- **Reads** in `features/*/queries.ts`, **writes** in `features/*/actions.ts`. Do not write queries directly in `page.tsx`.
- Display labels of enums (status, type…) come from `packages/core`. Do not rewrite them in each component.

## 6. Forms

```
Client:  <form action={formAction}>  ←  useActionState(serverAction, null)
Server:  check permissions → schema.safeParse(formToObject(formData)) → core → DB → audit → revalidatePath
Returns: ActionResult { ok, error, fieldErrors }  →  show errors under each field + toast
```

- **One Zod schema per form**, in `features/<x>/schemas.ts`. The schema is the single source of truth for input rules.
- The form can still be submitted before JavaScript has loaded: use the `action` of `<form>`, do not rely only on `onClick`.
- Each field has a `<Label htmlFor>`, and errors show right under the field (`aria-invalid`, `aria-describedby`).
- The submit button is disabled and shows "Đang lưu…" while submitting (`useFormStatus` or `isPending`).
- Dangerous operations (delete, lock, cancel) must have a **confirmation dialog** that states the consequences clearly.

## 7. Style

- **Use only brand identity tokens** through Tailwind classes: `bg-brand`, `text-ink-muted`, `bg-success-tint`… Direct color codes (`#0a4f8f`, `bg-[#...]`) and Tailwind default colors (`bg-blue-600`, `text-slate-500`) are **forbidden**. ESLint blocks them.
- Tokens are declared in `packages/theme`, and each color token must have a `--color-<name>: var(--<name>)` line in the `@theme inline` of `globals.css`, otherwise the class has no effect.
- Merge classes with `cn()`. Do not concatenate class strings by hand.
- Do not use `style={{…}}`, except for truly dynamic values (progress bar percentage).
- Arbitrary values (`w-[37px]`) only when there is no token. If repeated 2 times or more, add a token.
- Class order is sorted by `prettier-plugin-tailwindcss`.
- **Mobile-first:** write for small screens first, add `md:`, `lg:` for large screens. Public pages work well at a width of 360px.
- A `<fieldset>` or flex/grid item that contains a horizontally scrolling row needs `min-w-0`. A `position: absolute` element (including `sr-only`) in a scrolling row needs a `relative` parent. Otherwise the page overflows horizontally on phones.
- Motion uses only `transform` and `opacity`, wrapped in `motion-safe:`, and respects `prefers-reduced-motion`.

## 8. Screen states (all 4 are required)

| State        | How                                                                                      |
| ------------ | ---------------------------------------------------------------------------------------- |
| **Loading**  | The route's `loading.tsx`, or `<Suspense fallback>` with a skeleton of the same layout   |
| **Empty**    | `EmptyState` with a clear message and the next action                                    |
| **Error**    | The route's `error.tsx`: friendly message, a retry button, no technical details revealed |
| **Has data** | Normal. Long lists are paginated on the server                                           |

- Add `not-found.tsx` for details that do not exist (use `notFound()`).
- **Do not put `loading.tsx` on a route that calls `notFound()`**: the page starts streaming with status 200 before `notFound()` runs. Use a route group to wrap only the safe routes.

## 9. Performance

Details in `docs/stack/performance-standards.md`. Summary:

- A JavaScript budget for public pages, with an e2e test that blocks increases (not in the skeleton, `docs/stack/performance-standards.md` section 6.3).
- Load a heavy library used in only one place dynamically (`dynamic(() => import(...))`).
- Long lists are paginated on the server. Do not load everything and then filter on the client.
- Images have `width` and `height`; lazy load images below the first screen.
- Import icons one by one (`import { Phone } from "lucide-react"`).

## 10. Accessibility

- Semantically correct HTML tags: `<button>` for pressing, `<a>` for navigating, `<table>` for tabular data.
- Icon-only buttons must have an `aria-label`.
- The focus ring is always visible. Do not remove `outline` without a replacement.
- Minimum text contrast 4.5:1 (use the correct token pairs).
- Minimum tap target 44×44px on phones.
- E2e tests include an automated check with axe (`@axe-core/playwright`) for the main pages.

## 11. Naming in the frontend

| Kind                     | Convention                    | Example                               |
| ------------------------ | ----------------------------- | ------------------------------------- |
| Component file           | `kebab-case.tsx`              | `order-form.tsx`                      |
| Component name           | `PascalCase`, a noun          | `OrderForm`, `ReviewQueue`            |
| Hook                     | `useXxx`                      | `useCart`                             |
| Server action            | verb + `Action`               | `approveOrderAction`                  |
| Query function           | `get/list/count` + noun       | `listPendingOrders`, `countOpenItems` |
| Event props              | `onXxx`                       | `onApprove`                           |
| Boolean variable         | `is/has/can`                  | `isPending`, `canEdit`                |
| Route (folder in `app/`) | Vietnamese without diacritics | `don-hang/`, `san-pham/[id]/`         |

## 12. User-facing text (no hardcoding)

- **All user-facing text** of an app lives in **one file**: `apps/<app>/content/vi.ts` (`TEXT`). Components use `TEXT.<group>.<key>`; do not write text directly in JSX, placeholders, aria-labels, toasts, or error messages of server actions or Zod.
- **Code that runs in the browser** (`"use client"` files and every module they import): import the exact **group** (`CART_TEXT`, `CONTACT_TEXT`…), do **not** import `TEXT`. Importing `TEXT` pulls the whole text file into the JS of every page. Server Components still use `TEXT`. When the client needs a new group, `export` that group's constant separately in `content/vi.ts`.
- Text with changing numbers or names is written as a function: ``pendingCount: (n: number) => `${n} đơn chờ duyệt` ``.
- The brand name and domain come from a single `BRAND` constant in `packages/core`, shared by all apps.
- Business labels shared between apps live in `packages/core`.
- Not needed for: comments, logs, error messages for developers (CLI scripts, configuration).
- ESLint blocks text written directly in JSX (`no-restricted-syntax`).

## 13. Public website UI

When building the UI of public pages:

1. **Review** the current page with screenshots at 390px and 1440px, and list the problems.
2. **Real images first, code later.** Do not build "fake images" from color blocks. Images have a clear source and license.
3. **Sketch several directions** as real pages with real data, and take screenshots for the project owner to choose from. Do not build the whole site in a direction that has not been approved.
4. **Build the frame first** (header, footer, cards, buttons, blocks), then assemble the pages.
5. **Review it yourself** with screenshots at both screen sizes before showing the project owner: no horizontal overflow at 390px, contrast passes (axe green), performance budget met.

General rules:

- One color palette for the whole site, tokens only. If a new color is needed, add it to the brand identity, and put it in `packages/theme` only after the project owner agrees.
- One corner radius system, one spacing system. Shadows only for floating layers.
- Motion is short (about 200ms), no loops, no scroll effects, no effects library.
- Amounts of money and times: `tabular-nums`.
- No made-up figures, reviews or praise. Use only real counts from the DB.

## 14. Frontend PR review checklist

- [ ] Does the new component need to be a Client Component? Has `"use client"` been pushed down to the leaf?
- [ ] Is state in the right place (section 2)? Are filters in the URL?
- [ ] Is there any fetch in `useEffect`? (not allowed)
- [ ] Is the file under about 200 lines? Are there boolean props that should become a `variant`?
- [ ] Are only color tokens used?
- [ ] Is new text in `content/vi.ts`? Do client files import only the text groups they need?
- [ ] Are all 4 states there: loading, empty, error, has data?
- [ ] Does the form have Zod on the server, per-field errors, a button with a submitting state?
- [ ] Do dangerous operations have a confirmation dialog?
- [ ] Does it work at 360px? Can it be operated with the keyboard?
