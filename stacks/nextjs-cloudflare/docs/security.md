# Security in implementation (stack nextjs-cloudflare)

> General principles (do not trust the client, deny by default, least privilege, fail closed, personal data, incident response) are in `docs/13-security-standards.md`. This document covers how to do it concretely on Next.js on vinext + Cloudflare Workers + Drizzle.

## 1. Permission checks in Next.js

- **The permission check function (`requireAdmin()`, `requireUser()`…) is the first line** of every page, server action and route handler that needs login. Even when the layout already calls it: a layout does not protect server actions, and a server action can be called directly over HTTP.
- The permission check function reads the session and checks `role` and the locked status **on every request**, so that locking an account takes effect on the very next request. Do not enable session caching in cookies if it delays the effect of the lock.
- Server actions go in this order: check permissions → Zod → read the DB → pure function in core → write in a transaction → `audit()` → `revalidatePath`.

```ts
// Wrong: Checking permissions after the data has been read
export async function lockAccountAction(_prev: ActionResult | null, formData: FormData) {
  const account = await loadAccount(getDb(), String(formData.get("id")));
  // ...
}

// Right
export async function lockAccountAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = lockSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationFailure(parsed.error);
  // read the DB → core → transaction → audit(tx, { actorId: admin.id, ... }) → revalidatePath
}
```

- **Ownership goes in the SQL write statement** (`WHERE id = ? AND owner_id = ?`), then check the number of rows; if nothing is found, report "does not exist" instead of "no permission" so as not to reveal that the record exists.
- vinext checks the `Origin` of server actions (CSRF protection). A **hand-written route handler** that accepts `POST` from the browser must have its own guard (check `Origin`, or a bot protection service).
- When several apps share the user table: each app has a different auth secret and a different cookie prefix, so that one app's cookie is not valid in another. Turn off automatic linking of OAuth accounts by email.
- Pages with the logged-in user's private data: `force-dynamic`, `noindex`, blocked in robots, read through the uncached DB connection.

## 2. Input

- **Every input goes through Zod**: forms, JSON bodies of routes, server action parameters (including actions that take a `string`).
- **Every string has `.max(...)`** with a named constant. Unbounded strings cost the Worker CPU.
- **URL parameters** are read safely; unexpected values are ignored instead of causing a 500 error:

```ts
// Wrong
const q = searchParams.q as string;
const page = Number(searchParams.trang);

// Right
const q = firstParam(searchParams.q)?.slice(0, MAX_PARAM_LENGTH);
const page = parsePage(searchParams.trang); // limited to 1..MAX_PAGE
```

- Check ids with `z.uuid()` before touching the DB. Do not trust hidden fields: every id, status and price sent from a form is checked again against the DB.

## 3. Output and XSS

- React escapes JSX itself. **No `dangerouslySetInnerHTML`** (ESLint blocks it), except in the single JSON-LD component that uses a serialize function escaping `<`.
- Do not render a user-entered URL as `href`/`src` before it is normalized in core (only `http:`/`https:`, with a domain); display it with `rel="nofollow ugc noopener noreferrer"`. Never let `javascript:` through.
- Uploaded files: check the size and the **real type by the first bytes**, matching the declared Content-Type. Store them in R2 under a random key; the DB keeps only the key. Files only admins may view are never served through the public app, and come with a CSP `sandbox`.
- **Props of a Server Component may end up in the RSC payload.** Sensitive data must not be selected in public page queries; text that needs masking is masked right after it is read from the DB, before it reaches a component.
- Sensitive responses set `Cache-Control: no-store`.

## 4. Security headers and CSP

Headers are set through `headers()` in `apps/<app>/next.config.ts` (changing this file requires restarting the dev server):

| Header                      | Suggested value                                     | Notes                                      |
| --------------------------- | --------------------------------------------------- | ------------------------------------------ |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains`               | Or enable HSTS on the Cloudflare dashboard |
| `X-Content-Type-Options`    | `nosniff`                                           |                                            |
| `Referrer-Policy`           | `strict-origin-when-cross-origin`                   |                                            |
| `X-Frame-Options`           | `DENY` (admin), `SAMEORIGIN` (public)               | Mandatory for admin: prevents clickjacking |
| `Permissions-Policy`        | `camera=(), microphone=(), geolocation=()`          |                                            |
| `Content-Security-Policy`   | Built by a pure function in core (`csp.ts`), tested | See section 4.1                            |

### 4.1 CSP

- **Apps rendered per request (admin, logged-in area): a separate nonce for each request.** Set it in `proxy.ts` (middleware): `script-src 'nonce-…' 'strict-dynamic'`, no `unsafe-inline`. The proxy puts the CSP in the **request headers** so that vinext attaches the correct nonce to all of its scripts, and in the response for the browser.
- **Apps with ISR-cached pages: a static CSP, without a nonce, on purpose.** An ISR page shares one HTML copy between everyone, while a nonce must differ per request, so it cannot be used; enabling nonces would force every page to render dynamically. In that case inline scripts are allowed, but scripts may only come from the site's own domain and the listed services. Still blocked: unknown external scripts, `object`, changing `<base>`, submitting forms to other sites, `connect-src` to unknown hosts, unknown iframes.
- The dev server adds `unsafe-eval` and the HMR websocket; the production build adds `upgrade-insecure-requests`.
- With self-hosted fonts (`next/font`) there is no need to open `fonts.googleapis.com` / `fonts.gstatic.com`.
- When adding an external service (script, iframe, API called from the browser), add its host to the CSP options. The skeleton's e2e tests check only that the CSP header is there; when you add the first external service, add a test that opens the main pages **on the production build** and fails on CSP violations in the console.

## 5. Workers secrets

- Secrets live **only** in `.dev.vars` (local) or `wrangler secret put <NAME>` (production). Declare them in `cloudflare.config.ts` with `bindings.secret()`, read them through `env` of `cloudflare:workers`. Non-secret values use `bindings.text(...)`.
- **Never** put a secret in code, comments, logs, query strings, error messages, screenshots or commits.
- `.gitignore` blocks `.env*` and `.dev.vars*` (except `.env.example`, `.dev.vars.example`, which contain only fake values or public test keys).
- Create salts and keys with `openssl rand -base64 32`. CI creates single-use secrets for each job and stores them nowhere.
- External service keys stored in the DB (if they must change without a redeploy) are encrypted with AES-GCM using a key in env, with the key's name as additional authenticated data (AAD); the admin page shows only `••••1234`.
- New secret: add it to `.dev.vars.example` with a fake value in the same PR.
- Leaked secret: `wrangler secret put` a new value, deploy again. If it leaked in a commit, replacing the secret is mandatory; removing it from Git history is not a substitute.

## 6. Abuse prevention and rate limits

- Take the IP from `cf-connecting-ip`. **Never** trust `X-Forwarded-For` or `X-Real-IP`.
- Store IPs and user agents as **HMAC-SHA256 with a secret salt**. For IPv6, IP-based limits count by **/64 range** (one machine is given the whole range).
- **Do not count in memory** for limits: each request may run in a different isolate. Two ways:

| Way                                        | Use when                                         | Notes                                                                                                                          |
| ------------------------------------------ | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| **Workers Rate Limiting binding**          | Blocking short bursts (per minute), no DB writes | The period is only 10 or 60 seconds, with a fixed window: around the minute boundary up to about 2 × the limit can get through |
| **Counting rows in the DB** (by hashed IP) | Limits per hour, per day                         | Needs an index `(ip_hash, created_at)`; combine several windows in one query `count(*) filter (where ...)`                     |

- Bindings are declared in `cloudflare.config.ts`, one binding per kind of action (for example `VIEW_LIMITER`, `ERROR_REPORT_LIMITER`).
- Auth library: store the login limit counter in the DB, not in memory.
- Public actions that write or reveal data: add a bot protection service that verifies the token **on the server**; tokens are single-use, and a network error counts as not passed. Test keys only locally and in CI.
- Messages to outsiders who hit a blocking rule are generic and do not say which rule.
- A new public endpoint must be able to answer: who can call it, how many times, what happens under a burst of calls, does it need bot protection.
- A test for a time-based limiter checks the range [limit, 2 × limit]; it does not compare with one exact number.

## 7. Logs, monitoring, masking personal data

- **Never log**: personal data, raw IPs, raw user agents, tokens, cookies, `Authorization` headers, secrets.
- **Drizzle error objects** (`DrizzleQueryError`) have the message `Failed query: ... params: ...`, which **contains parameter values**. When logging a DB error, record only the error name and the SQLSTATE code:

```ts
// Wrong
console.error("createOrderAction failed", error);
// Right
console.error("createOrderAction failed", error instanceof Error ? error.name : "unknown");
```

- **Mask logs printed by the framework itself** (for example `[vinext] Server error:`): in `register()` of `instrumentation.ts` (and at the top of `worker/index.ts` for cron), wrap `console.error` / `console.warn` so that every argument goes through a pure function in core: drop SQL parameters, `cause`/`detail`, mask emails, digit sequences, uuids.
- **Report errors to the monitoring service** through `onRequestError` of `instrumentation.ts` (errors in pages, server actions, route handlers). Send only: the error name, the masked message, the stack, the route pattern (`/san-pham/[slug]`), the method. Do not send the IP, cookies, headers, query, body or the real path. If the DSN is empty, nothing is sent.
- Browser errors: send them to a same-origin route (`POST /api/loi`) instead of calling the monitoring service directly, so the DSN is not exposed and the CSP keeps `connect-src 'self'`. That route accepts only same-origin requests, has a rate limit binding, limits the body size (by Content-Length, and stops reading when exceeded), and masks data the same way as server errors.
- Events that need an alert are logged as one-line JSON without personal data (for example `{"event":"rate_limited","reason":"burst"}`); then set up an alert on Workers Logs.
- Enable Workers Logs / Observability for every Worker when deploying.

## 8. Dependencies and CI

- `pnpm install --frozen-lockfile` in CI; the lockfile is always committed and reviewed.
- `pnpm-workspace.yaml`: `allowBuilds` only for packages that need to run install scripts (for example `workerd`, `esbuild`). Set `minimumReleaseAge` explicitly; exclusions must have their reason recorded in the PR.
- For indirect dependencies that need a patch or need a single version, use `overrides` in `pnpm-workspace.yaml`.
- GitHub Actions: official actions, pinned by commit SHA with a version comment (`@<sha> # v4.4.0`), workflows declare `permissions: contents: read`.
- Scan for secrets in CI (for example gitleaks) on every PR and every push.
- Local Postgres (Docker) listens only on `127.0.0.1`.

## 9. Checklist for every PR (stack-specific part)

- [ ] Do new pages, server actions and routes call the permission check function on the first line, or check ownership in SQL?
- [ ] Does a new `POST` route handler check `Origin` or have bot protection?
- [ ] Does every input go through Zod, do strings have `.max`, do unexpected URL parameters not cause a 500?
- [ ] Is there no sensitive data in HTML, JSON-LD, props, the RSC payload, logs?
- [ ] Does a new public endpoint have a rate limit; do sensitive responses have `no-store`?
- [ ] No `dangerouslySetInnerHTML` (except `JsonLd`), no links from user-entered URLs that have not been normalized?
- [ ] Have new external services been added to the CSP?
- [ ] Are new secrets declared with `bindings.secret()` and present in `.dev.vars.example` with a fake value?
- [ ] Are errors logged without the whole DB error object?
