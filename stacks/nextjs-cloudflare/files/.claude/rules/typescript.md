---
paths:
  - "**/*.ts"
  - "**/*.tsx"
---

# When writing TypeScript

Details: `docs/stack/typescript-standards.md`.

- `any` is forbidden: use `unknown`, then narrow with Zod or a type guard.
- Do not cast with `as` or `!` to get past an error. `as` only at the edge, with a reason.
- Fixed values use a union literal or `as const`, not scattered strings.
- Do not import deep package paths (`@app/db/src/...`): ESLint blocks wrong-boundary imports.
- Functions take at most 3 parameters (ESLint blocks more), no boolean flag parameters, return early, "magic" numbers must have names.
