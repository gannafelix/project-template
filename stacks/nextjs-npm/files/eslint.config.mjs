// Standards enforced automatically (docs/stack/typescript-standards.md, docs/stack/frontend-standards.md).
// When adding a rule, write the reason in a comment; do not disable rules to get past them (AGENTS.md).
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";
import tseslint from "typescript-eslint";

/** Blocks raw HTML: one missed escape is an XSS (docs/stack/security.md). Only JSON_LD_COMPONENT is exempt. */
const JSON_LD_COMPONENT = "components/ui/JsonLd.tsx";
const NO_DANGEROUS_HTML = {
  selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
  message: "Do not use dangerouslySetInnerHTML. For JSON-LD, use <JsonLd> (components/ui/JsonLd.tsx).",
};

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      eqeqeq: ["error", "always"],
      "no-console": ["warn", { allow: ["warn", "error"] }],
      "max-params": ["error", 3],
      "max-depth": ["warn", 3],
      "no-restricted-syntax": ["error", NO_DANGEROUS_HTML],
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
    },
  },
  {
    // Layers: components/ui → components/<area> → app. A lower layer does not import a higher one.
    files: ["components/ui/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/app/*", "@/components/*", "!@/components/ui"],
              message: "components/ui may only import from itself, lib/, types/, content/.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["components/**/*.{ts,tsx}", "content/**/*.ts", "types/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [{ group: ["@/app/*"], message: "Only app/ may import app/." }] }],
    },
  },
  {
    // Pure logic in lib/ does not depend on the UI. React hooks (lib/use-*.ts) may.
    files: ["lib/**/*.ts"],
    ignores: ["lib/use-*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [{ group: ["@/app/*", "@/components/*"], message: "lib/ must not import app/ or components/." }] },
      ],
    },
  },
  {
    // The only place allowed to insert raw HTML: JSON-LD with "<" escaped (docs/stack/security.md).
    files: [JSON_LD_COMPONENT],
    rules: { "no-restricted-syntax": "off" },
  },
  {
    files: ["**/*.test.ts", "e2e/**/*.ts"],
    rules: { "max-params": "off", "@typescript-eslint/no-non-null-assertion": "off" },
  },
  {
    files: ["**/*.js", "**/*.mjs"],
    ...tseslint.configs.disableTypeChecked,
  },
  {
    // Command-line tools (git-flow, hooks): printing to the terminal is their main job.
    files: ["scripts/**/*.mjs"],
    rules: { "no-console": "off" },
  },
  // Last: turn off formatting rules that overlap with Prettier.
  prettier,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "public/**",
    ".screenshots/**",
    ".playwright-mcp/**",
    ".stryker-tmp/**",
    "reports/**",
  ]),
]);
