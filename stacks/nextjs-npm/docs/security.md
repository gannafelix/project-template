# Security in practice (stack nextjs-npm)

> General principles (do not trust the client, deny by default, least privilege, fail closed, personal data, incident response) are in `docs/13-security-standards.md`. This document covers the concrete practice for a Next.js app with no database and data from `content/` or a backend API.

## 1. Environment variables and secrets

- **`NEXT_PUBLIC_*` is public.** The value is inlined into the JS sent to the browser at build time; anyone can read it. Use it only for harmless values (site URL, public keys of services designed to be exposed).
- **Never** put a secret (backend API key, token, signing key) in a `NEXT_PUBLIC_*` variable, not even "temporarily".
- Secrets are read only on the server: Server Component, route handler, server action, `proxy.ts`. A module that reads a secret starts with `import "server-only"` so the build fails if it is accidentally imported into a Client Component.
- Local: `.env.local` (gitignored). Production: environment variables of the hosting. `.gitignore` blocks `.env*` except `.env.example` (which holds only fake values).
- **Never** put secrets in code, comments, logs, query strings, error messages, screenshots or commits.
- New secret: add it to `.env.example` with a fake value in the same PR.
- Leaked secret: replace the secret at its issuer, then redeploy. If it leaked in a commit, replacing the secret is mandatory; removing it from Git history is not a substitute.

## 2. Calling the backend API

- Call APIs that need a key **only from the server**. If the browser needs the data, go through a Server Component or the app's route handler (backend-for-frontend); do not call the API directly with the key.
- A route handler that proxies to the backend: forward only the allowed paths and parameters (a fixed list), never the raw URL or headers sent by the client.
- Validate API results with Zod; pick only the fields needed to pass down to components. **Client Component props are in the RSC payload**: non-public fields must not get there.
- Every `fetch` has a timeout; on error, show a generic error state and do not reveal the backend's error message.

## 3. Input (forms, route handlers, URL parameters)

- **Every input goes through Zod** on the server: forms, JSON bodies, server action parameters. Client-side checks (`required`, `maxLength`) are only for convenience and do not replace server checks.
- **Every string has `.max(...)`** with a named constant.
- **URL parameters** are read safely; for unknown values, ignore them or call `notFound()`, no 500 errors:

```ts
// Wrong
const page = Number(searchParams.trang);
// Right
const page = parsePage(searchParams.trang); // pure function in lib/, limited to 1..MAX_PAGE
```

- Look slugs up in the list of known content; do not use a slug to build file paths or outgoing URLs.
- A server action can be called directly over HTTP like a public endpoint: always validate and limit it like a public route. Next checks `Origin` for server actions; a **handwritten route handler** that accepts `POST` from the browser must check `Origin` itself or use an anti-bot service.
- Public forms (contact, sign-up) have a rate limit. If the app runs multiple instances, do not count in memory: use limits in the backend, in the proxy in front, or a shared store.

## 4. Output and XSS

- React escapes JSX by itself. **No `dangerouslySetInnerHTML`** (ESLint blocks it), except in the single JSON-LD component (escapes `<`).
- Rich text from `content/` or an API: parse the limited syntax with a pure function and render it as React elements. Do not render raw HTML.
- URLs from content or an API rendered as `href`/`src` must go through a normalization function in `lib/` (only `http:`/`https:` or internal paths). Never let `javascript:` through. User-created external links carry `rel="nofollow ugc noopener noreferrer"`.
- `images.remotePatterns` lists the exact image hosts, never `**`: Next's image optimization endpoint will fetch any allowed host.

## 5. Security headers and CSP

Headers are set through `headers()` in `next.config.ts` (changing this file requires restarting the dev server). With static export these headers do not apply: set them on the static server.

| Header                      | Suggested value                                               | Notes                               |
| --------------------------- | ------------------------------------------------------------- | ----------------------------------- |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains`                         | Or set it on the proxy/CDN in front |
| `X-Content-Type-Options`    | `nosniff`                                                     |                                     |
| `Referrer-Policy`           | `strict-origin-when-cross-origin`                             |                                     |
| `X-Frame-Options`           | `SAMEORIGIN` (or `DENY` if the site does not embed itself)    | Prevents clickjacking               |
| `Permissions-Policy`        | `camera=(), microphone=(), geolocation=()`                    | Enable only what the site needs     |
| `Content-Security-Policy`   | Built by a pure function in `lib/security-headers.ts`, tested | See section 5.1                     |

- Turn off the `X-Powered-By` header (`poweredByHeader: false`).
- Already in the skeleton: `lib/security-headers.ts` (+ test), attached in `next.config.ts`; the e2e test `e2e/security-headers.spec.ts` checks headers and CSP violations. Add important new pages to `PAGES` in that test.

### 5.1 CSP

Read `node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md` before starting; how to attach a nonce changes between Next versions.

- **Prerendered/cached pages (most content pages): static CSP, no nonce.** A nonce must differ per request, which forces every page to render dynamically. In that case inline scripts are allowed, but only from the site's own domain and the listed services. Still blocked: unknown external scripts, `object-src`, changing `<base>`, submitting forms to other sites (`form-action`), `connect-src` to unknown hosts, unknown iframes (`frame-src`, `frame-ancestors`).
- **Pages rendered per request with sensitive data: a separate nonce per request**, set in `proxy.ts`: `script-src 'nonce-…' 'strict-dynamic'`, no `unsafe-inline`.
- The dev server also needs `unsafe-eval`; the build adds `upgrade-insecure-requests`. The function that builds the CSP takes the environment as a parameter.
- With self-hosted fonts (`next/font`) there is no need to allow an external font domain. Images through `next/image` are served from the site's own domain.
- When adding an external service (script, map iframe, API called from the browser), add its host to the CSP in the same PR. There is an e2e test that catches CSP violations on the main pages, **run on the build**.

## 6. Logs and error reporting

- **Never write to logs**: personal data (contact form content, phone numbers, emails), raw IPs, tokens, cookies, `Authorization` headers, secrets.
- API call errors: log the error name and HTTP status, not the whole body or URLs with sensitive parameters.
- Report errors to the monitoring service through `onRequestError` in `instrumentation.ts`: send only the error name, the masked message, the stack and the route pattern. The monitoring service's key stays on the server; browser errors are sent to a same-origin route (with size and rate limits) instead of calling the external service directly.
- `error.tsx` shows a generic message and does not print `error.message` to the production UI.

## 7. Dependencies and CI

- `package-lock.json` is always committed and reviewed; CI uses `npm ci`.
- Adding a package: check the exact name (avoid typosquatted packages), maintainers, downloads, release date. Do not accept unknown dependencies added by code-generation tools.
- When an indirect dependency needs a patch, use `overrides` in `package.json` and state the reason in the PR.
- `npm audit` is for reference only; handle critical issues in packages that run in production in a separate PR.
- GitHub Actions: official actions, pinned by commit SHA with a version comment, workflows declare `permissions: contents: read`.
- Scan for secrets in CI (for example gitleaks) on every PR and every push.

## 8. Checklist for every PR (stack-specific part)

- [ ] No secrets in `NEXT_PUBLIC_*` variables, code or commits? Modules that read secrets have `import "server-only"`?
- [ ] APIs with a key are called only from the server? API results validated with Zod, only the needed fields passed to the client?
- [ ] Every input goes through Zod, strings have `.max`, unknown URL parameters do not cause a 500?
- [ ] New `POST` route handlers check `Origin` or have anti-bot? Public forms have a rate limit?
- [ ] No `dangerouslySetInnerHTML` (except `JsonLd`), URLs from content are normalized?
- [ ] New image hosts or external services are added correctly to `remotePatterns` and the CSP?
- [ ] Logs contain no personal data or whole error bodies?
