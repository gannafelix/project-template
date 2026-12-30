// Security headers for every page (docs/stack/security.md section 5), attached in next.config.ts.
//
// Static CSP, no nonce: a nonce must differ per request, which forces every page to render dynamically and loses
// prerendering. So inline scripts are allowed, but only from the site's own domain and the hosts declared in `hosts`.
// Still blocked: unknown scripts, plugins (object-src), changing <base>, submitting forms to other sites, API calls to
// unknown hosts, being embedded by other sites (frame-ancestors).

export type Mode = "development" | "production";

/** Directives that accept external hosts. When adding an external service, add its host here in the same PR. */
const DIRECTIVES = ["script-src", "style-src", "img-src", "font-src", "connect-src", "frame-src"] as const;
export type CspDirective = (typeof DIRECTIVES)[number];

export interface CspOptions {
  mode: Mode;
  hosts?: Partial<Record<CspDirective, readonly string[]>>;
}

const BASE_SOURCES: Record<CspDirective, readonly string[]> = {
  "script-src": ["'self'", "'unsafe-inline'"],
  "style-src": ["'self'", "'unsafe-inline'"],
  // data:/blob: for next/image blur placeholders and images created in the browser.
  "img-src": ["'self'", "data:", "blob:"],
  "font-src": ["'self'"],
  "connect-src": ["'self'"],
  "frame-src": ["'none'"],
};

export function buildCsp({ mode, hosts = {} }: CspOptions): string {
  const directives = DIRECTIVES.map((directive) => {
    const extra = hosts[directive] ?? [];
    // With an external host, 'none' is no longer correct: drop it.
    const base = BASE_SOURCES[directive].filter((source) => !(source === "'none'" && extra.length > 0));
    // Next's dev server needs eval for hot reload.
    const devOnly = mode === "development" && directive === "script-src" ? ["'unsafe-eval'"] : [];
    return `${directive} ${[...base, ...devOnly, ...extra].join(" ")}`;
  });
  return [
    "default-src 'self'",
    ...directives,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join("; ");
}

const ONE_YEAR_SECONDS = 31_536_000;

export function securityHeaders(options: CspOptions): { key: string; value: string }[] {
  return [
    { key: "Content-Security-Policy", value: buildCsp(options) },
    { key: "Strict-Transport-Security", value: `max-age=${ONE_YEAR_SECONDS}; includeSubDomains` },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "SAMEORIGIN" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ];
}
