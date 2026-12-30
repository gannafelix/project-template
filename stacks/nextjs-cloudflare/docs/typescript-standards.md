# TypeScript, ESLint, React standards (stack nextjs-cloudflare)

> Extends `docs/06-coding-standards.md` (general principles, naming, functions, error handling, comments). This document covers the part specific to TypeScript and the tools.
> What machines can check, let machines check (ESLint, Prettier, TypeScript, tests, CI).

## 1. TypeScript

- `strict: true`. Do not turn off the safety flags.
- **`any` is forbidden.** For data of unknown type use `unknown`, then narrow it with Zod or a type guard.
- Do not use `as` to cast an error away. Use `as` only at the edges, with a reason.
- Do not use `!` (non-null assertion), unless the value is proven to exist. Prefer checking and then `throw`.
- Fixed values use a **union literal** or `as const` (for example `ORDER_STATUSES`). Do not scatter loose strings across the code.
- Exported functions must have explicit types. Let TypeScript infer the types of internal functions.
- Get data types from the DB with `typeof table.$inferSelect`. Do not redefine them by hand.
- Functions take narrow types (`Pick<Order, "id" | "status">`) instead of the whole object.
- The Worker's `env` type is generated automatically with `cf workers types` (the `typegen` script). Do not cast `env as unknown as X`.
- `packages/core` uses only types that exist in both Node and Workers. Declare DOM-specific types (`JsonWebKey`…) yourself, because other packages typecheck the core source without enabling the DOM library.

## 2. Versions

- **Pin the TypeScript version** to what typescript-eslint supports (for example `~6.0.x` while typescript-eslint does not support the new major version). Upgrade only when typescript-eslint supports it.
- Look at `peerDependencies` before adding an ESLint plugin: if the plugin does not support the ESLint version in use, do not add it.

## 3. ESLint

Flat config (`eslint.config.js`) with `typescript-eslint` `strictTypeChecked` + `stylisticTypeChecked`, `eslint-plugin-react-hooks`, `eslint-config-prettier`.

### 3.1 Important rules that are on

| Rule                                                            | Why                                                                      |
| --------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `@typescript-eslint/no-explicit-any`                            | Forbids `any`                                                            |
| `@typescript-eslint/no-floating-promises`                       | A forgotten `await` is a common source of bugs on Workers                |
| `@typescript-eslint/no-non-null-assertion`                      | Limits `!`                                                               |
| `@typescript-eslint/switch-exhaustiveness-check`                | When a new status is added, every `switch` must handle it                |
| `@typescript-eslint/consistent-type-imports`                    | Consistent `import { type X }`                                           |
| `@typescript-eslint/no-unused-vars`                             | Allows the `_` prefix for intentionally unused parameters                |
| `@typescript-eslint/restrict-template-expressions`              | Allows only numbers in template strings                                  |
| `@typescript-eslint/no-deprecated`                              | Catches deprecated APIs (for example React 19's `FormEvent`)             |
| `@typescript-eslint/no-base-to-string`                          | Catches `String(form.get("x"))` (it may be a `File`)                     |
| `max-params: 3`, `max-depth: 3`                                 | Short functions, little nesting (`docs/06`)                              |
| `max-lines` (about 250, files in `apps/`)                       | Components of about 200 lines                                            |
| `no-restricted-imports`                                         | Keeps package boundaries and component layers                            |
| `no-restricted-syntax`                                          | Blocks raw colors, hardcoded user-facing text, `dangerouslySetInnerHTML` |
| `react-hooks/*`                                                 | Correct use of hooks, including `set-state-in-effect`                    |
| `eqeqeq`, `no-console` (allows `warn`, `error`; off in scripts) | Consistency, no leftover junk logs                                       |

### 3.2 Boundaries with `no-restricted-imports`

| Files                     | Blocked                                                                    |
| ------------------------- | -------------------------------------------------------------------------- |
| All files                 | `@app/*/src/*` (deep imports into a package)                               |
| `packages/core/**`        | `@app/*`, `cloudflare:*`, `react`, `react-dom`, `drizzle-orm*`, `postgres` |
| `packages/db/**`          | `react`, `react-dom`, `cloudflare:*`, the apps                             |
| `apps/*/components/**`    | `@/features/*`, `@/app/*`                                                  |
| `apps/*/components/ui/**` | Everything except `components/ui` and `lib/`                               |
| `apps/*/features/**`      | `@/app/*`                                                                  |

Between features: `features/<a>` imports only `index`, `queries`, `actions`, `schemas`, `types` of `features/<b>` (`stack.json` → `boundaries.public`), not `components/` or inner files. This is blocked by `scripts/check-boundaries.mjs` (Stop hook and CI), not by ESLint, because the rule depends on the feature of the importing file itself.

### 3.3 Blocking with `no-restricted-syntax`

- **Raw colors:** Tailwind default color classes (`bg-blue-600`, `text-slate-500`, `text-white`…) and color codes in arbitrary values (`bg-[#...]`, `rgba(`). Checks both plain strings and template literals (`cva`, ``cn(`…`)``).
- **Hardcoded user-facing text:** `JSXText` that contains letters, and strings in `placeholder`, `title`, `alt`, `aria-label`, `label`, `description`. `components/ui/**` and `content/**` are exempt.
- **`dangerouslySetInnerHTML`:** blocked everywhere, only the JSON-LD component is exempt.
- Rules for a single app (for example blocking font weights that are not loaded): `no-restricted-syntax` **overrides, it does not accumulate**, so declare the whole set again for that app.
- ESLint does not know which tokens exist in `@theme`, so a class with an undeclared token passes lint and has no effect (`docs/stack/known-issues.md` R4). The skeleton has no check for this; if it keeps happening, write a script and chain it into `lint`.

### 3.4 Ignoring generated folders

ESLint and Prettier ignore: `node_modules`, `dist`, `.vinext`, `.next`, `.cloudflare`, `drizzle` (migrations), `next-env.d.ts`. When a tool generates a new folder, add it to the ignore list.

### 3.5 Do not turn rules off

No `eslint-disable`, no `@ts-ignore` to get past a check. Test files have `max-params` and `no-non-null-assertion` relaxed. Script/config files may turn off `no-console`.

## 4. React

- **Server Component** by default. Add `"use client"` only when interaction is needed (state, events, browser hooks).
- Forms use `<form action={fn}>` receiving `FormData`, not `onSubmit` + event.
- Read `FormData` with a function that checks `typeof === "string"`, not `String(form.get(...))`.
- No synchronous `setState` in `useEffect`. Handle the result of an action right inside `startTransition`.
- `"use server"` files export only directly declared `async function`s (not `export const x = factory()`).
- `"use client"` files export only components. Shared constants go in `packages/core`: on the server, a value exported from a client module is only a reference.
- If a value read from a `ref` is used after an `await`, read it again after the `await`.
- Do not define a component inside another component. `key` uses a stable id, not the index.
- New web APIs (for example `URLSearchParams.size`) must be checked on caniuse if users have old devices.

## 5. Automated tools

| Command          | What it does                                                                             |
| ---------------- | ---------------------------------------------------------------------------------------- |
| `pnpm format`    | Prettier (with `prettier-plugin-tailwindcss` sorting classes)                            |
| `pnpm typegen`   | Generates the Worker's `env` types. Must run **before** lint on a freshly cloned machine |
| `pnpm lint`      | Type-aware ESLint                                                                        |
| `pnpm typecheck` | `tsc --noEmit` on every package (and e2e)                                                |
| `pnpm test`      | Vitest                                                                                   |
| `pnpm check`     | `format:check` → `typegen` → `lint` → `typecheck` → `test`                               |

- **Pre-commit Git hook (lint-staged):** before each commit, Prettier and `eslint --fix` for changed files.
- **CI:** every PR runs `pnpm install --frozen-lockfile`, `pnpm check`, build, e2e.

## 6. Testing

- `packages/core`: unit tests for every function with branching logic (Vitest). Fast, no network.
- `packages/db`: integration tests on a real Postgres (`*.integration.test.ts`), see `docs/stack/database-standards.md` section 11.
- Main flows: Playwright (`e2e/`), with accessibility checks using `@axe-core/playwright`.
- E2e tests always run on the production build (`pnpm e2e`), which behaves differently from the dev server: `docs/stack/known-issues.md` R18.
