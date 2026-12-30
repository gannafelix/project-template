// Standards enforced automatically (docs/stack/typescript-standards.md, docs/stack/frontend-standards.md).
// When adding a rule, write the reason in a comment; do not turn off a rule to get past it (AGENTS.md).
import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

const BOUNDARY_PATTERNS = [
  { group: ["@app/*/src/*"], message: "Import only what the package exports (@app/db, @app/core)." },
];

const TAILWIND_PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
const COLOR_UTILITIES =
  "bg|text|border|ring|fill|stroke|from|to|via|divide|outline|shadow|accent|placeholder|decoration|caret";

/** Blocks raw colors in both plain strings and template literals (cva, cn(`…`)): use only brand tokens. */
function rawColorRules(open, close) {
  return [
    {
      selector: `${open}/(^|[\\s:])(${COLOR_UTILITIES})-((${TAILWIND_PALETTE})-\\d{2,3}|white|black)\\b/${close}`,
      message: "Use brand tokens (bg-brand, text-ink-muted…), not Tailwind's default colors.",
    },
    {
      selector: `${open}/\\[[^\\]]*(#[0-9a-fA-F]{3,8}|rgba?\\(|hsla?\\()/${close}`,
      message: "Do not write color codes directly in classes. Add a token to packages/theme/tokens.css if missing.",
    },
  ];
}

// User-facing text lives in content/vi.ts (docs/stack/frontend-standards.md). À-ỹ covers accented Vietnamese letters.
const HARDCODED_TEXT_RULES = [
  {
    selector: "JSXText[value=/[A-Za-zÀ-ỹ]/]",
    message: "Do not hardcode text in JSX. Add it to content/vi.ts, then use TEXT.<group>.<key>.",
  },
  {
    selector:
      "JSXAttribute[name.name=/^(placeholder|title|alt|aria-label|label|description)$/] > Literal[value=/[A-Za-zÀ-ỹ]/]",
    message: "Do not hardcode text in user-facing attributes. Add it to content/vi.ts, then use TEXT.<group>.<key>.",
  },
];

/** Blocks inserting raw HTML: one forgotten escape is an XSS (docs/stack/security.md). */
const NO_DANGEROUS_HTML = {
  selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
  message:
    "Do not use dangerouslySetInnerHTML. For JSON-LD, make a separate escaped component and exempt only that file.",
};

const APP_SYNTAX_RULES = [
  ...rawColorRules("Literal[value=", "]"),
  ...rawColorRules("TemplateElement[value.raw=", "]"),
  ...HARDCODED_TEXT_RULES,
  NO_DANGEROUS_HTML,
];

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/.vinext/**",
      "**/.next/**",
      "**/.cloudflare/**",
      "**/drizzle/**",
      "**/next-env.d.ts",
      "docs/**",
      ".screenshots/**",
      "**/.stryker-tmp/**",
      "**/reports/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
      globals: { ...globals.node, ...globals.browser },
    },
    rules: {
      eqeqeq: ["error", "always"],
      "no-console": ["warn", { allow: ["warn", "error"] }],
      "max-params": ["error", 3],
      "max-depth": ["warn", 3],
      "no-restricted-imports": ["error", { patterns: BOUNDARY_PATTERNS }],
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
    },
  },
  {
    // packages/core is pure: no I/O, no framework, no dependency on the project's other packages.
    files: ["packages/core/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...BOUNDARY_PATTERNS,
            { group: ["@app/*"], message: "packages/core must not depend on the project's other packages." },
            {
              group: ["cloudflare:*", "react", "react-dom", "drizzle-orm*", "postgres"],
              message: "packages/core must be pure: no I/O, no framework.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["packages/db/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...BOUNDARY_PATTERNS,
            {
              group: ["react", "react-dom", "cloudflare:*"],
              message: "packages/db does not depend on apps or frameworks.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["apps/**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks },
    rules: { ...reactHooks.configs.recommended.rules },
  },
  {
    // components/ui is shadcn code, so it is exempt; content/ is the only place that holds user-facing text.
    files: ["apps/**/*.{ts,tsx}"],
    ignores: ["apps/**/components/ui/**", "apps/**/content/**"],
    rules: {
      "max-lines": ["warn", { max: 250, skipBlankLines: true, skipComments: true }],
      "no-restricted-syntax": ["error", ...APP_SYNTAX_RULES],
    },
  },
  {
    // Layers: components/ui → components → features → app. A lower layer does not import a higher layer.
    files: ["apps/*/components/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...BOUNDARY_PATTERNS,
            { group: ["@/features/*", "@/app/*"], message: "components/ does not import features/ or app/." },
          ],
        },
      ],
    },
  },
  {
    files: ["apps/*/components/ui/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...BOUNDARY_PATTERNS,
            {
              group: ["@/features/*", "@/app/*", "@/components/*", "!@/components/ui"],
              message: "components/ui files import only each other and lib/.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["apps/*/features/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [...BOUNDARY_PATTERNS, { group: ["@/app/*"], message: "features/ does not import app/." }] },
      ],
    },
  },
  {
    files: ["**/scripts/**", "**/*.config.{ts,js,mjs}"],
    rules: { "no-console": "off" },
  },
  {
    files: ["**/*.test.ts"],
    rules: { "max-params": "off", "@typescript-eslint/no-non-null-assertion": "off" },
  },
  {
    files: ["**/*.js", "**/*.mjs"],
    ...tseslint.configs.disableTypeChecked,
  },
  prettier,
);
