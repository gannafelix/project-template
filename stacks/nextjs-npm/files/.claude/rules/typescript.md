---
paths:
  - "**/*.ts"
  - "**/*.tsx"
---

# When writing TypeScript

Details: `docs/stack/typescript-standards.md`.

- `any` is forbidden: use `unknown`, then narrow with Zod or a type guard. Do not cast with `as` or `!` to get past an error.
- Fixed values use union literals or `as const`. Content in `content/` declares its types from `types/`.
- Data from the backend API is `unknown` until validated at the edge (Zod). Functions that call the API take `fetch` as a parameter so they can be tested.
- Functions have at most 3 parameters (ESLint blocks more), no boolean flag parameters, early return, "magic" numbers must have names.
