---
paths:
  - "apps/*/app/**"
  - "apps/*/components/**"
  - "apps/*/features/**/components/**"
  - "packages/theme/**"
---

# When changing the UI

Details: `docs/stack/frontend-standards.md`, `docs/stack/seo-standards.md`, `docs/stack/performance-standards.md`.

- Server Components are the default. Put `"use client"` only at the leaves. `"use client"` files export only components.
- Do not fetch in `useEffect`. Read in Server Components, write through server actions.
- Filters, search, pagination live in the URL. Do not use a global state library.
- Layers: `components/ui` (shadcn) → `components/` → `features/*/components` → `app/**/page.tsx`. A lower layer does not import a higher layer.
- Components are about 200 lines, about 7 props. Use `cva` for variants, not many boolean props. Prefer composition.
- Forms: `useActionState` + server action + Zod, show errors per field, the button has a submitting state. Dangerous operations have a confirmation dialog.
- Use only color tokens (`bg-brand`, `text-ink-muted`…). ESLint blocks Tailwind's default colors and hex codes.
- Every screen has all 4 states: loading, empty, error, with data.
- User-facing text lives in `apps/<app>/content/vi.ts` (`TEXT`). Client files import only the text groups they use, not the whole `TEXT`.
- No `dangerouslySetInnerHTML` (except an escaped JSON-LD component).
